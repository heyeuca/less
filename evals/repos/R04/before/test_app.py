import unittest

from app.cli import main


class CliTest(unittest.TestCase):
    def test_start(self):
        self.assertEqual(main(["start", "My  Job"]), "started my-job")

    def test_unknown_action(self):
        with self.assertRaises(ValueError):
            main(["pause", "job"])


if __name__ == "__main__":
    unittest.main()
