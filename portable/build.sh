#!/usr/bin/env bash
# Builds Baseline-portable.zip: a folder that runs on Windows 10/11 (64-bit) with no
# install and no admin rights. It holds no .bat files (work laptops block them); it's
# started from VS Code with the Copilot prompt. Run from the repo root:
#   portable/build.sh [git-ref]   (default: the current checkout)
# Needs: git, node/npm, python3 + pip, curl, zip. Downloads Python from nuget.org and
# Windows wheels from PyPI.
set -euo pipefail
REF=${1:-HEAD}

# Leave out what Baseline never loads, so the zip stays under 25 MB (email and upload limits).
trim_packages() {
  local SP=$1
  # Translations: English only.
  find "$SP" -type d -name locale | while read -r L; do
    find "$L" -mindepth 1 -maxdepth 1 -type d ! -name en ! -name en_GB -exec rm -rf {} +
  done
  # Test suites and parts of Twisted and Django that a local web server doesn't use.
  find "$SP/twisted" "$SP/zope" "$SP/autobahn" -type d \( -name test -o -name tests \) -prune -exec rm -rf {} +
  rm -rf "$SP"/twisted/{conch,mail,names,words,pair} "$SP"/django/contrib/gis
}
PY=3.12.10
ROOT=$(git rev-parse --show-toplevel)
WORK=$(mktemp -d)
OUT=$WORK/Baseline
APP=$OUT/app
mkdir -p "$APP"

echo "Source: $(git -C "$ROOT" log -1 --format='%h %s' "$REF")"
git -C "$ROOT" worktree add --detach "$WORK/src" "$REF" >/dev/null

echo "Building the screens..."
(cd "$WORK/src/frontend" && npm ci --no-audit --no-fund >/dev/null && npm run build >/dev/null)
cp -r "$WORK/src/frontend/dist" "$APP/frontend"

echo "Copying the backend (no tests, no spreadsheet)..."
cp -r "$WORK/src/backend" "$APP/backend"
rm -rf "$APP/backend/programme/tests" "$APP/backend/pytest.ini" "$APP/backend/db.sqlite3"
find "$APP/backend" -name __pycache__ -prune -exec rm -rf {} +
cp "$ROOT/portable/portable_settings.py" "$ROOT/portable/portable_urls.py" "$ROOT/portable/baseline_portable.py" "$APP/"
cp "$ROOT/portable/README.txt" "$OUT/"

echo "Fetching Windows Python $PY..."
curl -sSL -o "$WORK/python.nupkg" "https://api.nuget.org/v3-flatcontainer/python/$PY/python.$PY.nupkg"
unzip -q "$WORK/python.nupkg" 'tools/*' -d "$WORK/nupkg"
mv "$WORK/nupkg/tools" "$APP/python"
rm -rf "$APP/python/Lib/test" "$APP/python/Lib/idlelib" "$APP/python/Lib/tkinter" "$APP/python/Lib/turtledemo" \
       "$APP/python/Lib/ensurepip" "$APP/python/include" "$APP/python/libs" "$APP/python/DLLs/_tkinter.pyd" \
       "$APP/python/DLLs/tcl86t.dll" "$APP/python/DLLs/tk86t.dll" "$APP/python/tcl" "$APP/python/Lib/venv" "$APP/python/Lib/lib2to3" "$APP/python/Lib/pydoc_data"
find "$APP/python" -name __pycache__ -prune -exec rm -rf {} +
# Python ships one helper .bat file Baseline never uses; leave it out so the zip has none.
find "$APP/python" -iname "*.bat" -delete

echo "Fetching Windows packages..."
pip download -q --only-binary=:all: --platform win_amd64 --python-version 3.12 --implementation cp --abi cp312 \
  -d "$WORK/wheels" -r "$ROOT/portable/requirements.txt"
SP="$APP/python/Lib/site-packages"
rm -rf "$SP"/pip "$SP"/pip-*
for w in "$WORK"/wheels/*.whl; do unzip -qo "$w" -d "$SP"; done
# A wheel's .data/platlib and .data/purelib files belong in site-packages itself.
for d in "$SP"/*.data; do for k in platlib purelib; do [ -d "$d/$k" ] && cp -r "$d/$k/." "$SP/"; done; rm -rf "$d"; done
trim_packages "$SP"

echo "Collecting admin styles..."
python3 -m venv "$WORK/venv" && "$WORK/venv/bin/pip" install -q -r "$ROOT/portable/requirements.txt"
(cd "$APP" && BASELINE_DATA="$WORK" BASELINE_PORT=1 BASELINE_SECRET=x DJANGO_SETTINGS_MODULE=portable_settings \
  PYTHONPATH="$APP:$APP/backend" "$WORK/venv/bin/python" -m django collectstatic --noinput -v 0)

find "$APP" -name __pycache__ -prune -exec rm -rf {} +
(cd "$WORK" && rm -f "$ROOT/Baseline-portable.zip" && zip -qr "$ROOT/Baseline-portable.zip" Baseline)
git -C "$ROOT" worktree remove --force "$WORK/src"
echo "Done: $ROOT/Baseline-portable.zip ($(du -h "$ROOT/Baseline-portable.zip" | cut -f1))"
