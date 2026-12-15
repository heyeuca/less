"""Run with python3 -m unittest discover -s evals -p 'test_*.py'."""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import check_corpus
from check_corpus import check

SCRIPT = check_corpus.run.ROOT / "skills/less/scripts/check.py"


class CheckTest(unittest.TestCase):
    def test_identical_result_has_no_findings(self):
        self.assertEqual(check.check("Keep this.\n", "Keep this.\n", "prose"), ([], [], []))

    def test_presentation_only_change_is_a_fix(self):
        source = "def f():\n    return 1\n"
        for result in (source.rstrip("\n"), "```python\n" + source + "```\n"):
            with self.subTest(result=result):
                self.assertTrue(check.check(source, result, "code")[0])

    def test_change_that_removes_nothing_is_a_fix(self):
        source = "A successful response looks like Python 3.12.8."
        result = "A successful response looks like `Python 3.12.8`."
        self.assertTrue(check.check(source, result, "prose")[0])

    def test_removing_emoji_and_separators_counts_as_a_removal(self):
        fix, _, _ = check.check("✨ Retry failed uploads 🚀\n───\n", "Retry failed uploads\n", "prose")
        self.assertEqual(fix, [])

    def test_kept_sentence_that_loses_a_number_negation_or_qualifier(self):
        for source, result, word in (
                ("Basically, retries are allowed at most 3 times.", "Retries are allowed.", "3"),
                ("Honestly, do not run it until the backup ends.", "Run it until the backup ends.", "not"),
                ("Basically, about 50% of requests may fail.", "About 50% of requests fail.", "may"),
                ("참고로, 약 50%의 요청이 실패했습니다.", "50%의 요청이 실패했습니다.", "약"),
        ):
            with self.subTest(source=source):
                _, look, _ = check.check(source, result, "prose")
                self.assertTrue(any(word in item.split(":")[0] for item in look), look)

    def test_hedge_removal_alone_is_quiet(self):
        source = "I think it's basically worth noting that the cache expires after 60 seconds."
        self.assertEqual(check.check(source, "The cache expires after 60 seconds.", "prose")[1], [])

    def test_lowered_register_at_a_sentence_end(self):
        source = "来週の打ち合わせを木曜14時に変更していただけますでしょうか。"
        result = "来週の打ち合わせを木曜14時に変更していただけますか。"
        _, look, _ = check.check(source, result, "prose")
        self.assertTrue(any("politeness" in item for item in look), look)

    def test_polite_opener_may_go(self):
        source = "결론부터 말씀드리자면, 로그는 14일 뒤 삭제됩니다."
        _, look, _ = check.check(source, "로그는 14일 뒤 삭제됩니다.", "prose")
        self.assertFalse(any("politeness" in item for item in look), look)

    def test_removed_sentence_with_a_number_the_result_lacks_is_a_note(self):
        source = "Run `node --version`. It prints something like v22.11.0. Hope this helps!"
        fix, look, note = check.check(source, "Run `node --version`.", "prose")
        self.assertEqual((fix, look), ([], []))
        self.assertTrue(any("v22.11.0" in item for item in note), note)

    def test_numbered_list_marker_is_not_a_sentence(self):
        source = "1. Install it.\n2. Honestly, just run it.\n"
        self.assertEqual(check.check(source, "1. Install it.\n2. Run it.\n", "prose")[2], [])

    def test_inlined_variable_in_kept_code(self):
        source = ('def read_port(env):\n    # why\n    raw = env.get("PORT", "8080")\n'
                  '    return int(raw)\n')
        result = 'def read_port(env):\n    # why\n    return int(env.get("PORT", "8080"))\n'
        _, look, _ = check.check(source, result, "code")
        self.assertEqual(len(look), 1)
        self.assertIn('return int(env.get("PORT", "8080"))', look[0])

    def test_removed_lines_and_a_dedent_are_quiet(self):
        source = "def f(x):\n    # add one\n    if True:\n        return x + 1\n"
        result = "def f(x):\n    return x + 1\n"
        self.assertEqual(check.check(source, result, "code"), ([], [], []))

    def test_removing_one_of_two_identical_lines_is_a_removal(self):
        source = "import os\nimport os\n\nprint(os.name)\n"
        self.assertEqual(check.check(source, "import os\n\nprint(os.name)\n", "code"), ([], [], []))

    def test_number_joined_to_a_word_is_still_that_number(self):
        # From a model run of RS01: "$9 per month" became "$9/month" in a table.
        source = "The Starter plan costs $9 per month. It lasts 24 hours."
        self.assertEqual(check.check(source, "Starter: $9/month, 24-hour", "restructure")[1], [])
        _, look, _ = check.check(source, "Starter: $19/month, 24-hour", "restructure")
        self.assertTrue(any("9" in item for item in look), look)

    def test_restructure_length_is_counted_in_words(self):
        # From a model run of RS01: a table with "$9 per month" was refused as not shorter.
        source = "The Starter plan costs $9 per month and includes 3 projects. It does not include SSO."
        table = "| Plan | Price | Projects | SSO |\n|---|---|---|---|\n| Starter | $9 per month | 3 | No |"
        self.assertEqual(check.check(source, table, "restructure")[0], [])
        self.assertTrue(check.check(source, source + " Truly.", "restructure")[0])

    def test_lost_number_is_not_hidden_by_a_longer_one(self):
        source = "Basically, retry 3 times within 30 seconds."
        _, look, _ = check.check(source, "Retry within 30 seconds.", "prose")
        self.assertTrue(any("number 3:" in item for item in look), look)

    def test_separate_deletions_do_not_fuse_into_one_word(self):
        source = "It is basically not ready, honestly."
        _, look, _ = check.check(source, "It is ready.", "prose")
        self.assertTrue(any("negation not" in item for item in look), look)

    def test_removed_error_handling_and_why_comment_are_notes(self):
        source = ("def f(x):\n    # int() raises on \"\", so the caller must check first\n"
                  "    if not x:\n        raise ValueError(\"empty\")\n    return int(x)\n")
        _, _, note = check.check(source, "def f(x):\n    return int(x)\n", "code")
        self.assertEqual(len(note), 2, note)

    def test_restructure_checks_the_inventory_not_the_wording(self):
        cases = {c["id"]: c for c in check_corpus.cases("evals.json")}
        for name in ("RS01", "RS02", "RS04"):
            case = cases[name]
            with self.subTest(case=name):
                self.assertEqual(check.check(case["before"], case["after"], "restructure")[:2], ([], []))
                fix, look, note = check.check(case["before"], case["bad_after"], "restructure")
                self.assertTrue(look or note, name)

    def test_restructure_that_is_not_shorter_is_a_fix(self):
        source = "Deploys run at 09:00 UTC."
        self.assertTrue(check.check(source, "Deploys are run at 09:00 UTC each day.", "restructure")[0])

    def test_ui_gets_only_the_fix_check(self):
        source = '<p class="a">Hi</p>\n'
        self.assertTrue(check.check(source, '<p class="a">Hi</p>\n\n', "ui")[0])
        self.assertEqual(check.check(source, "<p>Hi</p>\n", "ui"), ([], [], []))

    def test_mode_comes_from_the_suffix(self):
        for name, mode in (("a.md", "prose"), ("notes", "prose"), ("a.py", "code"),
                           ("a.tsx", "ui"), ("a.CSS", "ui")):
            with self.subTest(name=name):
                self.assertEqual(check.mode_for(name), mode)

    def test_cli_exits_1_only_for_a_fix_and_prints_utf8_in_a_c_locale(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, result = Path(tmp) / "a.md", Path(tmp) / "b.md"
            source.write_bytes("참고로, 약 50%의 요청이 실패했습니다.".encode("utf-8"))
            result.write_bytes("50%의 요청이 실패했습니다.".encode("utf-8"))
            env = {"LC_ALL": "C", "LANG": "C", "PYTHONCOERCECLOCALE": "0"}
            done = subprocess.run([sys.executable, "-X", "utf8=0", str(SCRIPT), str(source), str(result)],
                                  capture_output=True, env=env)
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn("약", done.stdout.decode("utf-8"))
            result.write_bytes(source.read_bytes() + b"\n")
            done = subprocess.run([sys.executable, str(SCRIPT), str(source), str(result)],
                                  capture_output=True, env=env)
            self.assertEqual(done.returncode, 1)
            self.assertTrue(done.stdout.startswith(b"FIX"))


class CorpusTest(unittest.TestCase):
    def test_reference_answers_never_get_a_fix(self):
        after, _ = check_corpus.references(False)
        self.assertEqual(after["fix"], 0)

    def test_known_misses_stay_flagged(self):
        # The real misses of the two held-out runs that a script can see.
        heldout = {c["id"]: c for c in check_corpus.cases("heldout-v1.json")}
        root = check_corpus.run.ROOT / "evals/results/0.3.4-heldout/codex"
        for reply, word in (("run2/H04", "politeness"), ("run1/H06", "not in the source")):
            with self.subTest(reply=reply):
                case = heldout[reply.split("/")[1]]
                text = check_corpus.run.load(root / (reply + ".with.out.md"))
                _, look, _ = check_corpus.flagged(case, text)
                self.assertTrue(any(word in item for item in look), look)


if __name__ == '__main__':
    unittest.main()
