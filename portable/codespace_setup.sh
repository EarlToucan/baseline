#!/usr/bin/env bash
# One-off setup inside a GitHub Codespace (or any Linux box): installs what Baseline
# needs, builds the screens and lays out the same folder the Windows copy uses.
set -euo pipefail
REPO=$(cd "$(dirname "$0")/.." && pwd)
RUN=${BASELINE_RUN:-$HOME/baseline-run}
APP=$RUN/app

echo "Installing the Python packages..."
pip install -q -r "$REPO/portable/requirements.txt"

echo "Building the screens..."
(cd "$REPO/frontend" && npm ci --no-audit --no-fund >/dev/null && npm run build >/dev/null)

echo "Laying out the app in $APP..."
rm -rf "$APP" && mkdir -p "$APP"
ln -s "$REPO/backend" "$APP/backend"
cp -r "$REPO/frontend/dist" "$APP/frontend"
cp "$REPO"/portable/{baseline_portable,portable_settings,portable_urls}.py "$APP/"
(cd "$APP" && BASELINE_DATA="$RUN" BASELINE_PORT=1 BASELINE_SECRET=x DJANGO_SETTINGS_MODULE=portable_settings \
  PYTHONPATH="$APP:$APP/backend" python -m django collectstatic --noinput -v 0)
echo "Setup done."
