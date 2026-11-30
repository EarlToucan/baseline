BASELINE - portable demo copy
=============================

Before you start: check with your IT team that you're allowed to run this.
It is a small local program (Python plus the Baseline app). It does not install
anything, needs no admin rights, and only listens on this computer (127.0.0.1),
so nobody else on the network can reach it. It holds made-up demo data only.

How to run it (Windows 10 or 11, 64-bit)
1. Right-click the zip and choose "Extract All". Put the folder somewhere you
   can write to, such as Documents or the Desktop.
2. In VS Code choose File > Open Folder and pick the extracted Baseline folder.
3. Follow COPILOT-PROMPT.md: paste its prompt into Copilot Chat (Agent mode).
   Or open Terminal > New Terminal and run:
     & ".\app\python\python.exe" -I -u ".\app\baseline_portable.py"
4. Open the address it prints (usually http://127.0.0.1:8765/) and sign in
   with   demo  /  demo
5. Keep the terminal open while you use Baseline. Ctrl+C stops it.

The first start takes about half a minute while it sets up the demo data
(3 portfolios, 12 products). Your changes are saved in the "data" folder and
are still there next time. To start again from fresh demo data, stop Baseline
and delete the "data" folder.
