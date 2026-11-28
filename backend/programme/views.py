from django.contrib.auth import authenticate, login, logout
from django.db.models import Q
from django.http import HttpResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import SAFE_METHODS, AllowAny, BasePermission
from rest_framework.response import Response

from . import access, live, schedule_xml, services
from .models import (Activity, ActivityLink, AppSettings, Feedback, Portfolio, PortfolioShare, Product, Profile,
                     ProfileShare, User, Workstream)
from .serializers import (ActivityHistorySerializer, ActivitySerializer, AppSettingsSerializer, LinkSerializer,
                          FeedbackSerializer, PortfolioSerializer, PortfolioShareSerializer, ProductSerializer,
                          ProfileSerializer, ProfileShareSerializer, UserSerializer, WorkstreamSerializer)


def need_edit(user, portfolio):
    """Stop the request unless this person can change things in this portfolio."""
    a = access.access(user, portfolio)
    if a is None:
        raise PermissionDenied("That portfolio isn't shared with you.")
    if a == "view":
        raise PermissionDenied(f"{portfolio.name} is shared with you to view, not to change.")


class AdminCanChange(BasePermission):
    """Everyone can read; only admins change shared settings."""

    def has_permission(self, request, view):
        return request.method in SAFE_METHODS or request.user.is_staff


@ensure_csrf_cookie
@api_view(["GET"])
@permission_classes([AllowAny])
def csrf(request):
    """Gives the browser its CSRF cookie, which every change must send back."""
    return Response({"ok": True})


@api_view(["POST"])
@permission_classes([AllowAny])
def sign_in(request):
    """Local sign-in for the POC. On Azure, Entra ID sign-in replaces this."""
    user = authenticate(request, username=request.data.get("username"), password=request.data.get("password"))
    if user is None:
        return Response({"detail": "That username and password don't match."}, status=status.HTTP_400_BAD_REQUEST)
    login(request, user)
    return Response({"user": UserSerializer(user).data})


@api_view(["POST"])
def sign_out(request):
    logout(request)
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["GET"])
@permission_classes([AllowAny])
def me(request):
    """Who is signed in ({"user": null} if nobody). Makes a first profile on the first visit."""
    if not request.user.is_authenticated:
        return Response({"user": None})
    if not request.user.profiles.exists():
        Profile.objects.create(owner=request.user, name="My view", is_default=True)
    return Response({"user": UserSerializer(request.user).data})


@api_view(["GET"])
def users(request):
    """Everyone who can sign in, so a profile can be shared with them. Names only."""
    return Response([{"id": u.pk, "username": u.username, "name": u.get_full_name() or u.username}
                     for u in User.objects.filter(is_active=True).order_by("first_name", "username")])


@api_view(["GET", "PATCH"])
def app_settings(request):
    s = AppSettings.get()
    if request.method == "PATCH":
        if not request.user.is_staff:
            raise PermissionDenied("Only admins can change app settings.")
        ser = AppSettingsSerializer(s, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        if "colours" in request.data:
            s.colours = request.data["colours"]
            s.save(update_fields=["colours"])
        live.send(live.PROGRAMME, {"event": "settings.updated"})
    return Response(AppSettingsSerializer(s).data)


class PortfolioViewSet(viewsets.ModelViewSet):
    """The portfolios I own or that are shared with me (admins see them all)."""

    serializer_class = PortfolioSerializer
    pagination_class = None

    def get_queryset(self):
        return access.portfolios(self.request.user).select_related("owner").prefetch_related("shares")

    def perform_create(self, serializer):
        p = serializer.save(owner=self.request.user)
        live.send(live.PROGRAMME, {"event": "portfolio.created", "portfolio": p.pk})

    def perform_update(self, serializer):
        need_edit(self.request.user, serializer.instance)
        p = serializer.save()
        live.send(live.PROGRAMME, {"event": "portfolio.updated", "portfolio": p.pk})

    def destroy(self, request, *args, **kwargs):
        p = self.get_object()
        if access.access(request.user, p) != "owner":
            raise PermissionDenied("Only the owner can remove a portfolio.")
        if p.products.filter(archived=False).exists():
            return Response({"detail": "Move or remove its products first."}, status=status.HTTP_400_BAD_REQUEST)
        pk = p.pk
        p.products.update(portfolio=None)  # only archived ones are left; they stay archived
        p.delete()
        live.send(live.PROGRAMME, {"event": "portfolio.deleted", "portfolio": pk})
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post", "delete"])
    def share(self, request, pk=None):
        """POST {"user": id, "can_edit": bool} shares (view, or view and edit); DELETE {"user": id} stops."""
        p = self.get_object()
        if access.access(request.user, p) != "owner":
            raise PermissionDenied("Only the owner can share this portfolio.")
        if request.method == "DELETE":
            p.shares.filter(user_id=request.data.get("user")).delete()
        else:
            ser = PortfolioShareSerializer(data=request.data)
            ser.is_valid(raise_exception=True)
            PortfolioShare.objects.update_or_create(
                portfolio=p, user=ser.validated_data["user"],
                defaults={"can_edit": ser.validated_data.get("can_edit", False), "shared_by": request.user})
        live.send(live.PROGRAMME, {"event": "portfolio.shared", "portfolio": p.pk})
        return Response(self.get_serializer(p).data)


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer

    def get_queryset(self):
        return Product.objects.filter(access.products_filter(self.request.user)).select_related("portfolio")

    def perform_create(self, serializer):
        portfolio = serializer.validated_data.get("portfolio")
        if portfolio is None and not self.request.user.is_staff:
            raise ValidationError({"portfolio": "Pick the portfolio it belongs to."})
        need_edit(self.request.user, portfolio)
        live.product_changed(serializer.save(), "created")

    def perform_update(self, serializer):
        need_edit(self.request.user, serializer.instance.portfolio)
        if "portfolio" in serializer.validated_data:
            need_edit(self.request.user, serializer.validated_data["portfolio"])
        live.product_changed(serializer.save(), "updated")

    def destroy(self, request, *args, **kwargs):
        """Products are archived, never deleted."""
        p = self.get_object()
        need_edit(request.user, p.portfolio)
        p.archived = True
        p.save(update_fields=["archived"])
        live.product_changed(p, "archived")
        return Response(status=status.HTTP_204_NO_CONTENT)


class WorkstreamViewSet(viewsets.ModelViewSet):
    serializer_class = WorkstreamSerializer
    queryset = Workstream.objects.all()


class LinkViewSet(viewsets.ModelViewSet):
    """Links between activities. ?product=1 gives every link touching that product."""

    serializer_class = LinkSerializer

    def get_queryset(self):
        f = access.products_filter(self.request.user, "predecessor__product__")
        qs = (ActivityLink.objects.select_related("predecessor", "successor")
              .filter(f).filter(access.products_filter(self.request.user, "successor__product__")))
        if p := self.request.query_params.get("product"):
            qs = qs.filter(Q(predecessor__product_id=p) | Q(successor__product_id=p))
        if a := self.request.query_params.get("activity"):
            qs = qs.filter(Q(predecessor_id=a) | Q(successor_id=a))
        return qs.order_by("successor__code", "predecessor__code")

    def _save(self, serializer, link):
        serializer.is_valid(raise_exception=True)
        successor = serializer.validated_data.get("successor") or link.successor
        predecessor = serializer.validated_data.get("predecessor") or link.predecessor
        need_edit(self.request.user, successor.product.portfolio)
        if access.access(self.request.user, predecessor.product.portfolio) is None:
            raise PermissionDenied("That activity isn't shared with you.")
        try:
            link = services.save_link(link, serializer.validated_data, self.request.user)
        except services.LinkProblem as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(LinkSerializer(link).data)

    def create(self, request, *args, **kwargs):
        r = self._save(self.get_serializer(data=request.data), ActivityLink())
        if r.status_code == 200:
            r.status_code = 201
        return r

    def update(self, request, *args, **kwargs):
        link = self.get_object()
        return self._save(self.get_serializer(link, data=request.data, partial=kwargs.get("partial", False)), link)

    def destroy(self, request, *args, **kwargs):
        link = self.get_object()
        need_edit(request.user, link.successor.product.portfolio)
        services.delete_link(link, request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ActivityViewSet(viewsets.ModelViewSet):
    serializer_class = ActivitySerializer

    def get_queryset(self):
        qs = (Activity.objects.filter(access.products_filter(self.request.user, "product__"))
              .select_related("workstream", "product__portfolio").prefetch_related("predecessor_links__predecessor"))
        if p := self.request.query_params.get("product"):
            qs = qs.filter(product_id=p)
        return qs

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "today": AppSettings.get().today()}

    def perform_create(self, serializer):
        """Send "insert_after": <id> to add the activity straight after that one (codes below move down)."""
        data = serializer.validated_data
        need_edit(self.request.user, data["product"].portfolio)
        if after := self.request.data.get("insert_after"):
            after = Activity.objects.filter(pk=after, product=data["product"]).first()
            if after is None:
                raise ValidationError({"insert_after": "That activity isn't in this product."})
            data = {k: v for k, v in data.items() if k != "product"}
            serializer.instance = services.insert_activity(after, data, self.request.user)
        else:
            serializer.instance = services.save_activity(Activity(), data, self.request.user)

    def update(self, request, *args, **kwargs):
        """Send the version you loaded. If someone saved in between you get 409 and their version."""
        activity = self.get_object()
        need_edit(request.user, activity.product.portfolio)
        ser = self.get_serializer(activity, data=request.data, partial=kwargs.get("partial", False))
        ser.is_valid(raise_exception=True)
        if "product" in ser.validated_data:
            need_edit(request.user, ser.validated_data["product"].portfolio)
        expected = request.data.get("version")
        try:
            services.save_activity(activity, ser.validated_data, request.user,
                                   expected_version=int(expected) if expected is not None else None)
        except services.VersionClash as clash:
            return Response({"detail": "Someone else saved this activity first.",
                             "current": self.get_serializer(clash.current).data},
                            status=status.HTTP_409_CONFLICT)
        return Response(self.get_serializer(activity).data)

    def destroy(self, request, *args, **kwargs):
        a = self.get_object()
        need_edit(request.user, a.product.portfolio)
        a.delete()
        live.activity_changed(a, "deleted")
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True)
    def history(self, request, pk=None):
        return Response(ActivityHistorySerializer(self.get_object().history.all(), many=True).data)


class ProfileViewSet(viewsets.ModelViewSet):
    """My profiles, ones shared with me, and ones shared with everyone."""

    serializer_class = ProfileSerializer
    pagination_class = None

    def get_queryset(self):
        u = self.request.user
        return (Profile.objects.filter(Q(owner=u) | Q(shares__user=u) | Q(shared_with_everyone=True))
                .distinct().select_related("owner").prefetch_related("shares"))

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        p, u = serializer.instance, self.request.user
        if p.owner_id != u.pk and not p.shares.filter(user=u, can_edit=True).exists():
            raise PermissionDenied("You can use this profile but not edit it. Save a copy instead.")
        serializer.save()

    def perform_destroy(self, instance):
        if instance.owner_id != self.request.user.pk:
            raise PermissionDenied("Only the owner can delete a profile.")
        instance.delete()

    @action(detail=True, methods=["post"])
    def copy(self, request, pk=None):
        p = self.get_object()
        new = Profile.objects.create(
            owner=request.user, name=request.data.get("name") or f"{p.name} (copy)",
            colours=p.colours, moving_glass=p.moving_glass, filters=p.filters,
            gantt_from=p.gantt_from, gantt_to=p.gantt_to)
        return Response(self.get_serializer(new).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post", "delete"])
    def share(self, request, pk=None):
        """POST {"user": id, "can_edit": bool} shares; DELETE {"user": id} stops sharing."""
        p = self.get_object()
        if p.owner_id != request.user.pk:
            raise PermissionDenied("Only the owner can share this profile.")
        if request.method == "DELETE":
            p.shares.filter(user_id=request.data.get("user")).delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        ser = ProfileShareSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ProfileShare.objects.update_or_create(
            profile=p, user=ser.validated_data["user"],
            defaults={"can_edit": ser.validated_data.get("can_edit", False), "shared_by": request.user})
        return Response(self.get_serializer(p).data)


class FeedbackViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = FeedbackSerializer

    def get_queryset(self):
        qs = Feedback.objects.all()
        return qs if self.request.user.is_staff else qs.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@api_view(["GET"])
def programme(request):
    return Response(services.programme(request.query_params.get("include", "Roadmap items only"), request.user))


def _filters(request):
    keys = services.DEFAULT_FILTERS.keys()
    return {k: request.query_params[k] for k in keys if request.query_params.get(k)}


@api_view(["GET"])
def export_preview(request):
    return Response(services.export_rows(_filters(request), request.user))


@api_view(["GET"])
def export_csv(request):
    resp = HttpResponse(services.export_csv(_filters(request), request.user), content_type="text/csv; charset=utf-8")
    resp["Content-Disposition"] = 'attachment; filename="baseline-figma-export.csv"'
    return resp


XML_FORMATS = {"msp": ("ms_project", "baseline-ms-project.xml"), "p6": ("primavera", "baseline-p6.xml")}


@api_view(["GET"])
def export_xml(request):
    """?kind=msp (MS Project XML) or p6 (Primavera P6 XML), with the same filters as the CSV.
    Add preview=1 to show it in the page instead of downloading."""
    fn, name = XML_FORMATS.get(request.query_params.get("kind", ""), (None, None))
    if not fn:
        return Response({"detail": "Kind is msp or p6."}, status=status.HTTP_400_BAD_REQUEST)
    acts = services.export_activities(_filters(request), request.user)
    resp = HttpResponse(getattr(schedule_xml, fn)(acts), content_type="application/xml; charset=utf-8")
    if request.query_params.get("preview") != "1":
        resp["Content-Disposition"] = f'attachment; filename="{name}"'
    return resp
