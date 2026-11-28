from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("portfolios", views.PortfolioViewSet, basename="portfolio")
router.register("products", views.ProductViewSet, basename="product")
router.register("workstreams", views.WorkstreamViewSet, basename="workstream")
router.register("activities", views.ActivityViewSet, basename="activity")
router.register("links", views.LinkViewSet, basename="link")
router.register("profiles", views.ProfileViewSet, basename="profile")
router.register("feedback", views.FeedbackViewSet, basename="feedback")

urlpatterns = [
    path("csrf/", views.csrf),
    path("login/", views.sign_in),
    path("logout/", views.sign_out),
    path("me/", views.me),
    path("users/", views.users),
    path("settings/", views.app_settings),
    path("programme/", views.programme),
    path("export/", views.export_preview),
    path("export.csv", views.export_csv),
    path("export.xml", views.export_xml),
    *router.urls,
]
