"""Settings for the portable copy: the normal settings, pointed at a local data folder.

The launcher sets BASELINE_DATA, BASELINE_PORT and BASELINE_SECRET before Django starts.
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
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": DATA_DIR / "baseline.sqlite3"}}
CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}
ROOT_URLCONF = "portable_urls"
STATIC_ROOT = APP_DIR / "static"
FRONTEND_DIR = APP_DIR / "frontend"
