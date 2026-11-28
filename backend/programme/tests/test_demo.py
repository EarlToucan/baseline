"""The made-up demo data."""

from datetime import date

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from programme import demo, rules
from programme.models import Activity, Portfolio, Product, User

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize("today", [date(2026, 11, 28), date(2027, 3, 3)])
def test_demo_has_three_portfolios_of_3_to_5_products_and_every_flag(today):
    User.objects.create_user("james", is_staff=True)
    demo.load(today)
    assert Portfolio.objects.count() == 3
    assert all(3 <= p.products.count() <= 5 for p in Portfolio.objects.all())
    assert {a.flag(today) for a in Activity.objects.all()} == set(rules.FLAGS)
    assert Activity.objects.filter(type=rules.MILESTONE).exists()
    assert all(a.start <= a.end for a in Activity.objects.all())


def test_demo_will_not_overwrite_data_unless_asked():
    demo.load(date(2026, 11, 28))
    with pytest.raises(CommandError):
        call_command("load_demo")
    call_command("load_demo", "--replace")
    assert Product.objects.count() == sum(len(p[2]) for p in demo.PORTFOLIOS)
