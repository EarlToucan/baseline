# Start Baseline with GitHub Copilot (VS Code)

This starts Baseline on your own laptop from a clone of this repo, with made-up demo
data only (3 portfolios, 12 products). It listens on 127.0.0.1, so nobody else on the
network can reach it, and it needs no admin rights. Check with IT that you may run it.

## How to use this prompt

1. In VS Code: **View > Command Palette > Git: Clone**, paste
   `https://github.com/EarlToucan/baseline` and pick a folder such as Documents.
   Sign in to GitHub if asked, then open the cloned folder. If VS Code asks whether you
   trust the authors, choose **Yes**.
2. Open Copilot Chat (Ctrl+Alt+I) and switch the mode to **Agent**.
3. Paste everything between the two lines below and press Enter. Allow the terminal
   commands when Copilot asks.

------------------------------------------------------------------------------
Please start the Baseline demo app from this repo and open it in a web browser.
Don't change any code, and don't install anything that needs admin rights.
Use a PowerShell terminal at the root of the repo (the folder with "backend",
"frontend" and "portable" in it). If "npm" is blocked by the script policy,
use "npm.cmd" instead.

1. Check the tools:  py --version  (or python --version)  and  node --version
   Baseline needs Python 3.10 or newer and Node.js 20.19 or newer.
   If either is missing or too old, stop and tell me plainly which one. Don't try
   to install it.

2. Install the Python packages into a virtual environment in my user folder:
     py -m venv "$env:USERPROFILE\baseline-venv"
     & "$env:USERPROFILE\baseline-venv\Scripts\python.exe" -m pip install -r ".\portable\requirements.txt"
   (Use "python" instead of "py" if only that works.)

3. Build the screens:
     cd frontend
     npm ci
     npm run build
     cd ..
   If pip or npm can't reach the internet, tell me: it may need the company proxy.

4. Start Baseline. It's a server, so run it in its own terminal and leave it running:
     & "$env:USERPROFILE\baseline-venv\Scripts\python.exe" -u ".\portable\baseline_portable.py"
   The first start takes about 30 seconds while it creates the database and loads
   the demo data. When it prints "Baseline is running at http://127.0.0.1:XXXX/",
   open that address in the browser (or VS Code's Simple Browser if none opens).

5. Tell me the address and that the sign-in is  demo / demo.
   If anything fails, show me the error and explain it in plain English.

Next time, only step 4 is needed. After pulling new changes, run step 3 again
(and step 2 if portable\requirements.txt changed).
------------------------------------------------------------------------------

## Good to know

- Stop it: press Ctrl+C in the terminal it's running in.
- Your changes are saved in the `data` folder at the repo root (git ignores it).
  To go back to fresh demo data, stop Baseline and delete that folder.
- If the laptop has no Python or Node.js and you can't get them, open the repo on
  github.com and choose **Code > Codespaces > Create codespace**. It runs Baseline in
  the browser on GitHub's machines with nothing installed locally (see the README).
