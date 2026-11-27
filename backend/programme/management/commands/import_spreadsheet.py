from django.core.management.base import BaseCommand, CommandError

from programme.spreadsheet import compare_with_workbook, import_workbook


class Command(BaseCommand):
    help = "Load Programme Template.xlsx into an empty database, then check it against the file."

    def add_arguments(self, parser):
        parser.add_argument("path", help="Path to the .xlsx file")

    def handle(self, path, **options):
        try:
            import_workbook(path)
        except ValueError as e:
            raise CommandError(str(e))
        diffs = compare_with_workbook(path)
        if diffs:
            self.stdout.write(self.style.WARNING(f"Imported, but {len(diffs)} values differ from Excel:"))
            for d in diffs:
                self.stdout.write(f"  {d}")
        else:
            self.stdout.write(self.style.SUCCESS("Imported. Every flag, variance, Programme row and "
                                                 "Figma Export row matches the spreadsheet."))
