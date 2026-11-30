"""Settings for the portable copy: the normal settings, pointed at a local data folder.

The launcher (baseline_portable.py) sets BASELINE_DATA, BASELINE_PORT and BASELINE_SECRET
before Django starts, and BASELINE_SCREENS / BASELINE_STATIC when run from a git clone.
"""

import os
from pathlib import Path

from config.settings import *  # noqa: F401,F403

APP_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ["BASELINE_DATA"])
PORT = os.environ["BASELINE_PORT"]

DEBUG = False
SECRET_KEY = os.environ["BASELINE_SECRET"]
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]
CSRF_TRUSTED_ORIGINS = [f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"]

# In a GitHub Codespace the browser reaches the app through GitHub's private forwarded address.
if os.environ.get("CODESPACE_NAME"):
    host = f"{os.environ['CODESPACE_NAME']}-{PORT}.{os.environ['GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN']}"
    ALLOWED_HOSTS.append(host)
    CSRF_TRUSTED_ORIGINS.append(f"https://{host}")
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": DATA_DIR / "baseline.sqlite3"}}
CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}
ROOT_URLCONF = "portable_urls"
STATIC_ROOT = Path(os.environ.get("BASELINE_STATIC", APP_DIR / "static"))
FRONTEND_DIR = Path(os.environ.get("BASELINE_SCREENS", APP_DIR / "frontend"))
