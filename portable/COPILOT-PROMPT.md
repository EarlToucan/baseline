# Prompt for GitHub Copilot (VS Code)

How to use it:
1. Extract the zip (right-click > Extract All) into Documents or the Desktop.
2. In VS Code: File > Open Folder... and pick the extracted **Baseline** folder.
   If VS Code asks whether you trust the authors, choose Yes.
3. Open Copilot Chat (Ctrl+Alt+I), switch the mode to **Agent**, paste everything
   between the two lines below and press Enter. Allow the terminal commands when it asks.

------------------------------------------------------------------------------
Please start the Baseline demo app from this folder and open it in a web browser.
It's a small Django app. The screens are already built and Python is bundled, so
nothing needs installing and admin rights aren't needed. Don't change any code.

Read START-HERE.md first. Then, in a PowerShell terminal at the root of this
folder (the one that holds "app" and "source"):

1. Run:  & ".\app\python\python.exe" -I -u ".\app\baseline_portable.py"
   It's a server, so leave it running in its own terminal. The first start takes
   about 30 seconds while it creates the database and loads the made-up demo data.
   When it prints "Baseline is running at http://127.0.0.1:XXXX/", open that
   address in the browser (or in VS Code's Simple Browser if no browser opens).

2. Only if step 1 is blocked (for example "This program is blocked by group
   policy" or an access-denied error), use a Python that's already on this laptop:
   - Check with:  py --version   or   python --version
   - If it's Python 3.12, run with the bundled packages:
       $env:PYTHONPATH = "$PWD\app\python\Lib\site-packages"
       py -3.12 -u ".\app\baseline_portable.py"
   - Otherwise (Python 3.10 or newer), make a virtual environment in the user's
     folder and install the packages, then run it:
       py -m venv "$env:USERPROFILE\baseline-venv"
       & "$env:USERPROFILE\baseline-venv\Scripts\python.exe" -m pip install -r ".\app\requirements.txt"
       & "$env:USERPROFILE\baseline-venv\Scripts\python.exe" -u ".\app\baseline_portable.py"
     (If pip can't reach the internet, tell me. It may need the company proxy.)
   - If no Python is available at all, stop and tell me plainly. Don't try to
     install anything that needs admin rights.

3. Once it's running, tell me the address and that the sign-in is  demo / demo.
   If anything fails, show me the error and explain it in plain English.

To stop it later: press Ctrl+C in that terminal.
------------------------------------------------------------------------------
