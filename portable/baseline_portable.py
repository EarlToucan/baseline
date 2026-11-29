"""Start Baseline on this computer only (127.0.0.1) and open it in the browser.

First run: creates the database in ../data, loads the made-up demo data and a
demo sign-in. Later runs keep whatever you changed.
"""

import os
import secrets
import socket
import sys
import threading
import time
import webbrowser
from pathlib import Path

APP = Path(__file__).resolve().parent
DATA = APP.parent / "data"
sys.path[:0] = [str(APP), str(APP / "backend")]


def free_port(start=8765):
    for port in range(start, start + 50):
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    raise SystemExit("No free port found between %d and %d." % (start, start + 49))


def open_browser_when_ready(url, port):
    for _ in range(100):
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                webbrowser.open(url)
                return
        time.sleep(0.2)


def main():
    DATA.mkdir(exist_ok=True)
    secret = DATA / "secret.txt"
    if not secret.exists():
        secret.write_text(secrets.token_urlsafe(40))
    port = free_port()
    os.environ.update(BASELINE_DATA=str(DATA), BASELINE_PORT=str(port),
                      BASELINE_SECRET=secret.read_text().strip(),
                      DJANGO_SETTINGS_MODULE="portable_settings")

    import django
    django.setup()
    from django.core.management import call_command
    from programme.models import Portfolio, User

    print("Getting the database ready...")
    call_command("migrate", verbosity=0)
    if not Portfolio.objects.exists():
        call_command("load_demo")
    if not User.objects.filter(username="demo").exists():
        User.objects.create_superuser("demo", password="demo")

    url = "http://127.0.0.1:%d/" % port
    print()
    print("  Baseline is running at %s" % url)
    print("  Sign in with  demo / demo")
    print("  Keep this window open while you use it. Close it to stop Baseline.")
    print()
    threading.Thread(target=open_browser_when_ready, args=(url, port), daemon=True).start()

    from daphne.cli import CommandLineInterface
    CommandLineInterface().run(["-b", "127.0.0.1", "-p", str(port), "-v", "0", "config.asgi:application"])


if __name__ == "__main__":
    main()
