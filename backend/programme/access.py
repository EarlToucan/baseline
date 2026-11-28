"""Who can see and change what. Sharing is by portfolio.

- Admins see and change everything.
- Everyone else sees the portfolios they own or that are shared with them,
  and every product in those portfolios. "Can edit" on a share lets them change it.
- A product with no portfolio (made before portfolios existed) is open to everyone.
"""

from django.db.models import Q

from .models import Portfolio


def portfolios(user):
    qs = Portfolio.objects.all()
    if user.is_staff:
        return qs
    return qs.filter(Q(owner=user) | Q(shares__user=user)).distinct()


def products_filter(user, prefix=""):
    """A filter for anything that hangs off a product: Q(product__portfolio__in=...)."""
    if user is None or user.is_staff:
        return Q()
    return Q(**{f"{prefix}portfolio__isnull": True}) | Q(**{f"{prefix}portfolio__in": portfolios(user)})


def access(user, portfolio):
    """"owner", "edit" or "view" (or None) for this person on this portfolio."""
    if portfolio is None or user.is_staff:
        return "owner"
    if portfolio.owner_id == user.pk:
        return "owner"
    share = portfolio.shares.filter(user=user).first()
    if share is None:
        return None
    return "edit" if share.can_edit else "view"


def can_edit(user, portfolio):
    return access(user, portfolio) in ("owner", "edit")
