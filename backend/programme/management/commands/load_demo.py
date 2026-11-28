from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from programme import demo


class Command(BaseCommand):
    help = "Fill the database with made-up demo portfolios (digital and nuclear themed)."

    def add_arguments(self, parser):
        parser.add_argument("--replace", action="store_true",
                            help="Delete every portfolio, product and activity first. Users and profiles stay.")

    def handle(self, *args, **opts):
        try:
            n = demo.load(timezone.localdate(), replace=opts["replace"])
        except ValueError as e:
            raise CommandError(str(e))
        self.stdout.write(self.style.SUCCESS("Loaded %d portfolios, %d products and %d activities." % n))
