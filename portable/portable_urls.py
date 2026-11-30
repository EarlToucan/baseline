"""The normal API and admin, plus the built screens, all from one local server."""

from django.conf import settings
from django.urls import re_path
from django.views.static import serve

from config.urls import urlpatterns as app_urls


def screens(request, path=""):
    """Serve a built file if it exists, otherwise the app's index page (it does its own routing)."""
    if path and (settings.FRONTEND_DIR / path).is_file():
        return serve(request, path, document_root=settings.FRONTEND_DIR)
    return serve(request, "index.html", document_root=settings.FRONTEND_DIR)


urlpatterns = app_urls + [
    re_path(r"^static/(?P<path>.*)$", serve, {"document_root": settings.STATIC_ROOT}),
    re_path(r"^(?P<path>.*)$", screens),
]
