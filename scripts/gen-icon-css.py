#!/usr/bin/env python3
"""
生成 styles/icons.css：把用到的字形从官方 Remix Icon 字体里裁出来，连样式一起内联。

为什么内联而不是运行时从 CDN 加载：
    - App（app-vue）的页面逻辑跑在**独立 JS 运行时（service 层）**，没有 document，
      任何「运行时注入 @font-face」的写法在 App 里都执行不到；只有 CSS 才进 view 层
    - 微信小程序的 WXSS 不支持网络字体（只能 base64 内联）
    所以字体必须出现在 CSS 里。全量字体 176KB / 全量样式 130KB 太大，
    这里只裁出 utils/icons.js 声明过的字形——27 个约 5KB，代价可以忽略。
    CDN 仍是字体的**来源**（脚本从这里下载官方字体再裁剪），只是不再由客户端运行时拉取。

用法：
    python3 scripts/gen-icon-css.py                                          # 联网取官方样式与字体
    python3 scripts/gen-icon-css.py --css /tmp/ri.css --woff2 /tmp/ri.woff2  # 用本地文件

图标名/码点对不上会直接报错退出，避免生成一份「图标全是空白」的样式。
改了 utils/icons.js 之后必须重跑本脚本。
"""

import argparse
import base64
import re
import sys
import tempfile
import urllib.request
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
ICONS_JS = ROOT / "utils" / "icons.js"
OUT_CSS = ROOT / "styles" / "icons.css"

CDN_BASE = "https://cdn.bootcdn.net/ajax/libs/remixicon/{version}/"


def read_version():
    """版本号只在 utils/icons.js 里维护一处，避免码点和字体版本漂移。"""
    text = ICONS_JS.read_text(encoding="utf-8")
    m = re.search(r'ICON_FONT_VERSION\s*=\s*"([0-9.]+)"', text)
    if not m:
        sys.exit("找不到 ICON_FONT_VERSION（utils/icons.js）")
    return m.group(1)


def read_mapping():
    """从 utils/icons.js 的 ICON_MAP 里取出 {语义名: 图标名}。"""
    text = ICONS_JS.read_text(encoding="utf-8")
    block = re.search(r"export const ICON_MAP\s*=\s*\{(.*?)\n\};", text, re.S)
    if not block:
        sys.exit("utils/icons.js 里找不到 ICON_MAP")
    pairs = re.findall(r'^\s*"?([A-Za-z0-9_-]+)"?\s*:\s*"([a-z0-9-]+)"\s*,',
                       block.group(1), re.M)
    if not pairs:
        sys.exit("ICON_MAP 解析结果为空，检查格式是否被改坏")
    return dict(pairs)


def fetch(url, dest):
    print(f"下载：{url}")
    with urllib.request.urlopen(url, timeout=60) as resp:
        dest.write_bytes(resp.read())
    return dest


def subset_font(woff2_path, codepoints):
    """裁出指定码点的字形，返回 woff2 字节。"""
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.desubroutinize = True
    opts.no_hinting = True
    opts.drop_tables += ["GSUB", "GPOS", "GDEF", "DSIG"]
    opts.name_IDs = ["*"]
    opts.name_legacy = True
    opts.notdef_outline = True

    font = subset.load_font(str(woff2_path), opts)
    subsetter = subset.Subsetter(options=opts)
    subsetter.populate(unicodes=[int(cp, 16) for cp in codepoints])
    subsetter.subset(font)

    with tempfile.NamedTemporaryFile(suffix=".woff2", delete=False) as tmp:
        out = Path(tmp.name)
    subset.save_font(font, str(out), opts)
    data = out.read_bytes()
    out.unlink()
    return data


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--css", help="本地已下载的 remixicon.min.css")
    ap.add_argument("--woff2", help="本地已下载的 remixicon.woff2")
    args = ap.parse_args()

    version = read_version()
    mapping = read_mapping()

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        if args.css:
            css_text = Path(args.css).read_text(encoding="utf-8")
        else:
            css_text = fetch(CDN_BASE.format(version=version) + "remixicon.min.css",
                             tmp / "ri.css").read_text(encoding="utf-8")
        woff2_path = (Path(args.woff2) if args.woff2
                      else fetch(CDN_BASE.format(version=version) + "remixicon.woff2",
                                 tmp / "ri.woff2"))

        codepoints = dict(
            re.findall(r'\.ri-([a-z0-9-]+):before\{content:"\\([0-9a-f]{4,5})"\}', css_text)
        )

        missing = sorted({g for g in mapping.values() if g not in codepoints})
        if missing:
            sys.exit(
                "以下图标名在 Remix Icon %s 里不存在（检查拼写，或换个版本）：\n  %s"
                % (version, "\n  ".join(missing))
            )

        glyphs = sorted(set(mapping.values()))
        font_bytes = subset_font(woff2_path, [codepoints[g] for g in glyphs])
        b64 = base64.b64encode(font_bytes).decode("ascii")

    classes = [f".ri-{g}" for g in glyphs]
    out = [
        "/**",
        f" * Remix Icon {version} 子集（{len(glyphs)} 个字形）—— 由 scripts/gen-icon-css.py 生成，不要手改",
        " *",
        " * 字体以 Base64 内联，而不是运行时从 CDN 拉，原因有二：",
        " *   - App（app-vue）的页面逻辑在独立 JS 运行时里，没有 document，运行时注入 @font-face 不生效",
        " *   - 小程序 WXSS 不支持网络字体，只能 Base64",
        " * 子集后约 5KB，代价可忽略；CDN 只是生成时的字体来源。",
        " *",
        " * 新增图标：改 utils/icons.js → 重跑脚本 → 页面用语义名，别直接写 ri-* 类。",
        " */",
        "@font-face {",
        '\tfont-family: "remixicon";',
        f'\tsrc: url("data:font/woff2;base64,{b64}") format("woff2");',
        "\tfont-display: block;",
        "\tfont-weight: normal;",
        "\tfont-style: normal;",
        "}",
        "",
        ",\n".join(classes) + " {",
        '\tfont-family: "remixicon";',
        "\tfont-style: normal;",
        "\tfont-weight: normal;",
        "}",
        "",
    ]
    for g in glyphs:
        out.append(f'.ri-{g}:before {{ content: "\\{codepoints[g]}"; }}')
    out.append("")

    OUT_CSS.parent.mkdir(parents=True, exist_ok=True)
    OUT_CSS.write_text("\n".join(out), encoding="utf-8")
    print(f"已生成 {OUT_CSS.relative_to(ROOT)}：{len(glyphs)} 个字形，"
          f"字体 {len(font_bytes)} 字节 → CSS {OUT_CSS.stat().st_size} 字节")


if __name__ == "__main__":
    main()
