#!/usr/bin/env bash
# Starts Baseline in the background (if it isn't running) on port 8765.
# The log is in ~/baseline-run/baseline.log.
set -euo pipefail
REPO=$(cd "$(dirname "$0")/.." && pwd)
RUN=${BASELINE_RUN:-$HOME/baseline-run}
[ -f "$RUN/app/baseline_portable.py" ] || bash "$REPO/portable/codespace_setup.sh"
if pgrep -f baseline_portable.py >/dev/null; then
  echo "Baseline is already running on port 8765."
else
  BROWSER=true setsid nohup python -u "$RUN/app/baseline_portable.py" > "$RUN/baseline.log" 2>&1 < /dev/null &
  for _ in $(seq 60); do grep -q "Sign in" "$RUN/baseline.log" 2>/dev/null && break; sleep 1; done
  cat "$RUN/baseline.log"
fi
echo "Open the Ports tab and click the globe next to 8765 (Baseline). Sign in with demo / demo."
