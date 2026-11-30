#!/usr/bin/env bash
# Builds Baseline-for-Copilot.zip: the portable copy plus the full source code and a
# ready-to-paste GitHub Copilot prompt, for laptops that block .bat files (there are none in it).
#   portable/build_copilot.sh [git-ref]
set -euo pipefail
REF=${1:-HEAD}
ROOT=$(git rev-parse --show-toplevel)
WORK=$(mktemp -d)
bash "$ROOT/portable/build.sh" "$REF"
unzip -q "$ROOT/Baseline-portable.zip" -d "$WORK"
B=$WORK/Baseline
cp "$ROOT/portable/requirements.txt" "$B/app/"
cp "$ROOT/portable/COPILOT-PROMPT.md" "$ROOT/portable/START-HERE.md" "$B/"
mkdir "$B/source"
# Source without project notes or the original spreadsheet (demo data only).
git -C "$ROOT" archive "$REF" | tar -x -C "$B/source" \
  --exclude=CLAUDE.md --exclude='*.xlsx' --exclude=dump.rdb --exclude=Baseline-portable.zip
(cd "$WORK" && rm -f "$ROOT/Baseline-for-Copilot.zip" && zip -qr "$ROOT/Baseline-for-Copilot.zip" Baseline)
echo "Done: $ROOT/Baseline-for-Copilot.zip ($(du -h "$ROOT/Baseline-for-Copilot.zip" | cut -f1))"
