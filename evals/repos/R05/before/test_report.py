import unittest

from report.cli import main
from report.export import export_csv


class ReportTest(unittest.TestCase):
    def test_nightly_uses_semicolons(self):
        self.assertEqual(main([[1, 2], [3, 4]]), "1;2\n3;4")

    def test_default_separator(self):
        self.assertEqual(export_csv([[1, 2]]), "1,2")


if __name__ == "__main__":
    unittest.main()
