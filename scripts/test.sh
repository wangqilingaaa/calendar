#!/usr/bin/env bash
# 纯逻辑单元测试（Node 内置 test runner，不依赖 package.json / node_modules）
# 用法: scripts/test.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

exec node \
	--experimental-default-type=module \
	--import ./tests/alias-loader.mjs \
	--test tests/*.test.js
