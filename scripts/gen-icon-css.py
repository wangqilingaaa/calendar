#!/usr/bin/env python3
"""
生成 styles/icons.css：从官方 Remix Icon 样式里抽取「项目用到的字形」的码点。

为什么要有这个脚本：
    CDN 上只有全量图标字体（3000+ 字形 / 176KB）和全量样式（130KB）。
    全量样式里 99% 的规则我们永远用不到，直接引会让首屏多下 130KB。
    所以只保留 utils/icons.js 里声明过的那些类，其余丢掉——样式只剩 2KB，
    字体仍走 CDN，浏览器只在真正用到时才下载。

用法：
    python3 scripts/gen-icon-css.py                 # 联网取官方样式
    python3 scripts/gen-icon-css.py --css /tmp/ri.css   # 用本地已下载的样式

图标名/码点对不上时会直接报错退出，避免生成一份「图标全是空白」的样式。
改了 utils/icons.js 之后必须重跑本脚本。
"""

import argparse
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ICONS_JS = ROOT / "utils" / "icons.js"
ICON_FONT_JS = ROOT / "utils" / "icon-font.js"
OUT_CSS = ROOT / "styles" / "icons.css"

CDN_CSS = "https://cdn.bootcdn.net/ajax/libs/remixicon/{version}/remixicon.min.css"


def read_version():
    """版本号只有 utils/icon-font.js 一处，避免字体和码点版本漂移。"""
    text = ICON_FONT_JS.read_text(encoding="utf-8")
    m = re.search(r'ICON_FONT_VERSION\s*=\s*"([0-9.]+)"', text)
    if not m:
        sys.exit("找不到 ICON_FONT_VERSION（utils/icon-font.js）")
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


def fetch_css(path):
    if path:
        return Path(path).read_text(encoding="utf-8")
    version = read_version()
    url = CDN_CSS.format(version=version)
    print(f"下载官方样式：{url}")
    with urllib.request.urlopen(url, timeout=30) as resp:
        return resp.read().decode("utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--css", help="本地已下载的 remixicon.min.css 路径")
    args = ap.parse_args()

    version = read_version()
    mapping = read_mapping()
    css = fetch_css(args.css)

    codepoints = dict(
        re.findall(r'\.ri-([a-z0-9-]+):before\{content:"\\([0-9a-f]{4,5})"\}', css)
    )

    missing = sorted({g for g in mapping.values() if g not in codepoints})
    if missing:
        sys.exit(
            "以下图标名在 Remix Icon %s 里不存在（检查拼写，或换个版本）：\n  %s"
            % (version, "\n  ".join(missing))
        )

    glyphs = sorted(set(mapping.values()))
    classes = [f".ri-{g}" for g in glyphs]

    out = []
    out.append("/**")
    out.append(f" * Remix Icon {version} 子集样式 —— 由 scripts/gen-icon-css.py 生成，不要手改")
    out.append(" *")
    out.append(" * 只包含 utils/icons.js 里用到的字形，码点与字体版本绑定；")
    out.append(" * 字体本体从 CDN 加载（见 utils/icon-font.js），这里只负责「类名 → 码点」。")
    out.append(" *")
    out.append(" * 新增图标：改 utils/icons.js → 重跑脚本 → 页面用语义名，别直接写 ri-* 类。")
    out.append(" */")
    out.append("")
    out.append(",\n".join(classes) + " {")
    out.append('\tfont-family: "remixicon";')
    out.append("\tfont-style: normal;")
    out.append("\tfont-weight: normal;")
    out.append("}")
    out.append("")
    for g in glyphs:
        out.append(f'.ri-{g}:before {{ content: "\\{codepoints[g]}"; }}')
    out.append("")

    OUT_CSS.parent.mkdir(parents=True, exist_ok=True)
    OUT_CSS.write_text("\n".join(out), encoding="utf-8")
    print(f"已生成 {OUT_CSS.relative_to(ROOT)}：{len(glyphs)} 个字形，"
          f"{OUT_CSS.stat().st_size} 字节")


if __name__ == "__main__":
    main()
