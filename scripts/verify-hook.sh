#!/bin/sh
# Claude Code Stop 훅: 작업을 끝내기 전에 pnpm verify를 돌린다.
# 실패하면 exit 2로 결과를 Claude에게 돌려줘 고치게 한다. 이미 한 번 되돌려 받은 뒤(stop_hook_active)면 막지 않는다.
input=$(cat)
printf '%s' "$input" | grep -q '"stop_hook_active": *true' && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
git status --porcelain | grep -q . || exit 0 # 바뀐 파일이 없으면 검사하지 않는다
out=$(pnpm -s verify 2>&1) && exit 0
printf '%s\n' "$out" | tail -40 >&2
echo "pnpm verify 실패 — 위 내용을 고친 뒤 끝내세요." >&2
exit 2
