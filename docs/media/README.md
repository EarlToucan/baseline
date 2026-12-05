# Screenshots and demo video

The pictures and the walkthrough in the main README come from the real app running the made-up demo data (`load_demo`). Nothing here is real programme data.

| File | What it is |
| --- | --- |
| `screenshots/*.png` | Each page at 1280 × 800, taken at 2× so text stays sharp |
| `baseline-demo.mp4` | The full walkthrough, 1920 × 1080, about a minute |
| `baseline-demo.gif` | The same walkthrough, sped up and smaller, so it plays inside the README |
| `capture/` | The Playwright scripts that took them |

## Taking them again

Retake them whenever the screens change, so the README never shows an old look.

1. Build the screens and start the demo server from the repo root (it loads the demo data and a `demo` / `demo` sign-in on first start):
   ```bash
   cd frontend && npm install && npm run build && cd ..
   python portable/baseline_portable.py      # serves on http://127.0.0.1:8765
   ```
2. In another terminal, from `docs/media/capture/` (needs Playwright with Chromium):
   ```bash
   node shots.js 1280 2      # screenshots into shots-1280x2/
   node video.js             # a .webm into video/
   ```
   `video.js` adds a small lime dot that follows the pointer, because Playwright's recordings don't show the mouse.
3. Turn the recording into the two video files with ffmpeg:
   ```bash
   ffmpeg -i video/*.webm -c:v libx264 -crf 26 -pix_fmt yuv420p -movflags +faststart -an ../baseline-demo.mp4
   ffmpeg -i ../baseline-demo.mp4 -vf "setpts=0.6*PTS,fps=7,scale=800:-1,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" ../baseline-demo.gif
   ```
4. Copy the new screenshots into `screenshots/`. They are reduced to 256 colours to keep the repo small; any PNG optimiser will do.

The browser runs in UK English (`--lang=en-GB`) so the date boxes in Settings read day/month/year.
