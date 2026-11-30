# Baseline: demo copy for a work laptop

Before you start: check with your IT team that you're allowed to run this. It's a
small local program (Python plus the Baseline app). It installs nothing, needs no
admin rights and only listens on this computer (127.0.0.1), so nobody else on the
network can reach it. It holds made-up demo data only (3 portfolios, 12 products).

## Easiest way: let GitHub Copilot start it
Open this folder in VS Code and paste the prompt from **COPILOT-PROMPT.md** into
Copilot Chat (Agent mode). Copilot runs the start command in VS Code's terminal,
so you don't need to double-click the .bat file.

## Doing it yourself
In VS Code: Terminal > New Terminal, then run
    & ".\app\python\python.exe" -I -u ".\app\baseline_portable.py"
and open the address it prints. Sign in with demo / demo. Ctrl+C stops it.
(Or double-click "Start Baseline.bat" if your laptop allows it.)

## What's in the folder
- app/          everything needed to run it: Python, the server code, the built screens
- source/       the full codebase (React + TypeScript frontend, Django backend), to read or build from
- data/         created on first start; your changes are saved here. Delete it to go back to fresh demo data.

## Building from the source (optional, needs Node.js and Python 3.12)
In source/backend:  pip install -r requirements.txt, python manage.py migrate,
python manage.py load_demo, daphne config.asgi:application
In source/frontend: npm install, npm run dev, then open http://localhost:5173
