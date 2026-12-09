#!/usr/bin/env bash
set -euo pipefail

# 日历 App 热更新发布：自增版本 → 提示打 wgt 包 → 上传登记
#
# 用法:
#   scripts/release-app.sh                    自增版本号，等你在 HBuilderX 打完包后上传 wgt
#   scripts/release-app.sh --wgt <file.wgt>   跳过自增，直接上传指定 wgt（版本号取 version.json）
#   scripts/release-app.sh --native <a.apk>   上传整包，用于原生能力变更后的强制升级
#   scripts/release-app.sh --list             查看已登记的发布记录
#
# 可选参数:
#   -n, --note <text>   更新说明，显示在更新弹窗里
#   -f, --force         标记为强制更新（用户不能跳过）
#   -r, --rollout <n>   灰度百分比 0-100，默认 100
#   --no-bump           不自增版本号（配合 --wgt 使用）
#   -h, --help          显示帮助
#
# 环境变量:
#   API_BASE          后端地址，默认 http://112.124.7.78:8085
#   RELEASE_TOKEN     管理接口 JWT；不提供时尝试用下面的账号密码登录换取
#   RELEASE_USERNAME  登录用户名
#   RELEASE_PASSWORD  登录密码

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION_FILE="$ROOT_DIR/version.json"
MANIFEST_FILE="$ROOT_DIR/manifest.json"
RELEASE_DIR="$ROOT_DIR/unpackage/release"
API_BASE="${API_BASE:-http://112.124.7.78:8085}"
API_BASE="${API_BASE%/}"

WGT_FILE=""
NATIVE_FILE=""
RELEASE_NOTE=""
FORCE="false"
ROLLOUT="100"
NO_BUMP="false"
LIST_ONLY="false"

log() {
	printf '\033[1;34m[app-release]\033[0m %s\n' "$*"
}

fail() {
	printf '\033[1;31m[app-release] %s\033[0m\n' "$*" >&2
	exit 1
}

usage() {
	sed -n '4,24p' "$0"
	exit 0
}

while [ $# -gt 0 ]; do
	case "$1" in
		--wgt)
			[ $# -ge 2 ] || fail "--wgt 需要文件路径"
			WGT_FILE="$2"
			shift 2
			;;
		--native)
			[ $# -ge 2 ] || fail "--native 需要文件路径"
			NATIVE_FILE="$2"
			shift 2
			;;
		-n | --note)
			[ $# -ge 2 ] || fail "--note 需要内容"
			RELEASE_NOTE="$2"
			shift 2
			;;
		-f | --force)
			FORCE="true"
			shift
			;;
		-r | --rollout)
			[ $# -ge 2 ] || fail "--rollout 需要百分比"
			ROLLOUT="$2"
			shift 2
			;;
		--no-bump)
			NO_BUMP="true"
			shift
			;;
		--list)
			LIST_ONLY="true"
			shift
			;;
		-h | --help)
			usage
			;;
		*)
			fail "未知参数: $1（用 --help 查看用法）"
			;;
	esac
done

command -v python3 >/dev/null 2>&1 || fail "需要 python3 来安全修改 JSON 版本文件"
command -v curl >/dev/null 2>&1 || fail "未找到 curl"

[ -f "$VERSION_FILE" ] || fail "未找到 version.json: $VERSION_FILE"
[ -f "$MANIFEST_FILE" ] || fail "未找到 manifest.json: $MANIFEST_FILE"

# 读取 version.json 字段，输出 "code name appid"
read_version() {
	python3 - "$VERSION_FILE" <<'PY'
import json, sys
with open(sys.argv[1], encoding="utf-8") as fp:
    data = json.load(fp)
print(int(data.get("versionCode") or 0), data.get("versionName") or "0.0.0", data.get("appId") or "")
PY
}

# 自增版本号并同步 manifest.json
# manifest.json 带注释不是合法 JSON，只能按字段做文本替换
bump_version() {
	python3 - "$VERSION_FILE" "$MANIFEST_FILE" <<'PY'
import datetime, json, re, sys

version_path, manifest_path = sys.argv[1], sys.argv[2]

with open(version_path, encoding="utf-8") as fp:
    data = json.load(fp)

old_code = int(data.get("versionCode") or 0)
old_name = data.get("versionName") or "0.0.0"
try:
    prefix, patch = old_name.rsplit(".", 1)
    new_name = f"{prefix}.{int(patch) + 1}"
except (ValueError, TypeError):
    raise SystemExit(f"versionName 格式不支持: {old_name}（需要 x.y.z）")
new_code = old_code + 1

data["versionCode"] = new_code
data["versionName"] = new_name
data["buildTime"] = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
with open(version_path, "w", encoding="utf-8") as fp:
    json.dump(data, fp, ensure_ascii=False, indent=2)
    fp.write("\n")

# manifest.json 里的 versionCode 是字符串、versionName 是字符串，逐个替换
with open(manifest_path, encoding="utf-8") as fp:
    manifest = fp.read()

manifest, count_name = re.subn(
    r'("versionName"\s*:\s*")[^"]*(")', lambda m: m.group(1) + new_name + m.group(2), manifest, count=1
)
manifest, count_code = re.subn(
    r'("versionCode"\s*:\s*"?)[0-9]+("?)', lambda m: m.group(1) + str(new_code) + m.group(2), manifest, count=1
)
if count_name != 1 or count_code != 1:
    raise SystemExit("manifest.json 缺少 versionName/versionCode，无法同步")

with open(manifest_path, "w", encoding="utf-8") as fp:
    fp.write(manifest)

print(f"{old_name} {old_code} {new_name} {new_code}")
PY
}

# 获取管理接口 token
resolve_token() {
	if [ -n "${RELEASE_TOKEN:-}" ]; then
		printf '%s' "$RELEASE_TOKEN"
		return 0
	fi
	local cache="$HOME/.calendar_release_token"
	if [ -f "$cache" ]; then
		local cached
		cached="$(cat "$cache")"
		if [ -n "$cached" ]; then
			printf '%s' "$cached"
			return 0
		fi
	fi
	[ -n "${RELEASE_USERNAME:-}" ] && [ -n "${RELEASE_PASSWORD:-}" ] || return 1

	local payload response token
	payload="$(python3 -c 'import json,sys; print(json.dumps({"username": sys.argv[1], "password": sys.argv[2]}))' "$RELEASE_USERNAME" "$RELEASE_PASSWORD")"
	response="$(curl -sS -X POST "$API_BASE/user/login" -H "Content-Type: application/json" -d "$payload")"
	token="$(printf '%s' "$response" | python3 -c 'import json,sys; print((json.load(sys.stdin).get("data") or {}).get("token") or "")')"
	[ -n "$token" ] || return 1
	printf '%s' "$token" >"$cache"
	chmod 600 "$cache"
	printf '%s' "$token"
}

TOKEN="$(resolve_token || true)"

if [ "$LIST_ONLY" = "true" ]; then
	[ -n "$TOKEN" ] || fail "需要登录态：请设置 RELEASE_TOKEN 或 RELEASE_USERNAME/RELEASE_PASSWORD"
	curl -sS "$API_BASE/app/releases" -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
	exit 0
fi

# ---- 1. 版本号 ----
# 只有「没指定安装包」的交互模式才自增版本：
# 指定 --wgt/--native 时包已经打好，包内的 version.json 就是当前值，
# 这时候再自增会让登记的版本号和包里的版本对不上。
if [ -z "$WGT_FILE" ] && [ -z "$NATIVE_FILE" ] && [ "$NO_BUMP" != "true" ]; then
	read -r OLD_NAME OLD_CODE NEW_NAME NEW_CODE <<EOF
$(bump_version)
EOF
	CUR_CODE="$NEW_CODE"
	CUR_NAME="$NEW_NAME"
	CUR_APPID="$(read_version | awk '{print $3}')"
	log "版本号: ${OLD_NAME}(${OLD_CODE}) → ${NEW_NAME}(${NEW_CODE})"
	log "已同步 version.json 与 manifest.json，发布后记得一起提交"
else
	read -r CUR_CODE CUR_NAME CUR_APPID <<EOF
$(read_version)
EOF
	log "使用当前版本号: ${CUR_NAME}(${CUR_CODE})"
fi

[ -n "$CUR_APPID" ] || fail "version.json 缺少 appId"

# ---- 2. 选择安装包 ----
if [ -z "$WGT_FILE" ] && [ -z "$NATIVE_FILE" ]; then
	cat <<'TIP'

请在 HBuilderX 中执行：发行 → 原生App-制作应用 wgt 包
（打 wgt 前不要改 manifest.json，版本号上面已经自动加好了）
TIP
	printf '打包完成后按回车继续（Ctrl+C 取消）...'
	read -r _
	WGT_FILE="$(ls -t "$RELEASE_DIR"/*.wgt 2>/dev/null | head -1 || true)"
	[ -n "$WGT_FILE" ] || fail "在 ${RELEASE_DIR} 下没有找到 .wgt 文件"
	log "使用最新包: $(basename "$WGT_FILE")"
fi

if [ -n "$NATIVE_FILE" ]; then
	PKG_FILE="$NATIVE_FILE"
	PKG_TYPE="native"
	PKG_PLATFORM="android"
	[ -f "$PKG_FILE" ] || fail "文件不存在: $PKG_FILE"
else
	PKG_FILE="$WGT_FILE"
	PKG_TYPE="wgt"
	# wgt 是前端资源包，Android 与 iOS 通用
	PKG_PLATFORM="all"
	[ -f "$PKG_FILE" ] || fail "文件不存在: $PKG_FILE"
fi

SIZE_BYTES="$(wc -c <"$PKG_FILE" | tr -d '[:space:]')"
log "安装包: $(basename "$PKG_FILE") / ${SIZE_BYTES} 字节 / 类型 ${PKG_TYPE}"

# ---- 3. 上传登记 ----
[ -n "$TOKEN" ] || fail "需要登录态：请设置 RELEASE_TOKEN 或 RELEASE_USERNAME/RELEASE_PASSWORD"
[ -n "$RELEASE_NOTE" ] || RELEASE_NOTE="版本 ${CUR_NAME}"

log "上传到 ${API_BASE}/app/releases ..."
RESPONSE="$(curl -sS -X POST "$API_BASE/app/releases" \
	-H "Authorization: Bearer $TOKEN" \
	-F "file=@${PKG_FILE}" \
	-F "app_id=${CUR_APPID}" \
	-F "platform=${PKG_PLATFORM}" \
	-F "type=${PKG_TYPE}" \
	-F "version_code=${CUR_CODE}" \
	-F "version_name=${CUR_NAME}" \
	-F "min_version_code=0" \
	-F "release_note=${RELEASE_NOTE}" \
	-F "force=${FORCE}" \
	-F "enabled=true" \
	-F "rollout_percent=${ROLLOUT}")"

printf '%s' "$RESPONSE" | python3 -c '
import json, sys
body = json.load(sys.stdin)
if body.get("code") != 0:
    print("上传失败: " + str(body.get("message")), file=sys.stderr)
    sys.exit(1)
data = body.get("data") or {}
print("发布成功: v%s (%s) type=%s rollout=%s%% force=%s" % (
    data.get("version_name"), data.get("version_code"), data.get("type"),
    data.get("rollout_percent"), data.get("force")))
print("下载地址: " + str(data.get("download_url")))
'
