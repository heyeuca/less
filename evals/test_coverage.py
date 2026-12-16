"""Run with python3 -m unittest discover -s evals -p 'test_*.py'."""
import re
import unittest

import repos
import run

SKILL_IDS = set(re.findall(r"^- ([WSM]\d+)\.", run.SKILL, re.M))
DESIGN_IDS = set(re.findall(r"^\| (C\d+) \|", run.DESIGN, re.M)) | set(
    re.findall(r"^- \*\*(K\d+) ", run.DESIGN, re.M))

# Mode rules: V in review.md, X in restructure.md, A in repo.md.
MODE_IDS = {rule for text in run.MODES.values() for rule in re.findall(r"^- ([VXA]\d+)\.", text, re.M)}
ALL_IDS = SKILL_IDS | DESIGN_IDS | MODE_IDS

# Rules no case exercises yet. Closing a gap means adding a case and removing
# its ID here; a new rule without a case fails until it gets one. V6 needs a
# session that ran a script. A1, A5, and A6 are about what the agent does and
# says, which repos.py can't grade from the files it leaves.
KNOWN_GAPS = {"V6", "A1", "A5", "A6"}


def noop(case):
    # "unchanged", "unchanged." and "unchanged (reason)" all describe a no-op;
    # "unchanged, or <cut>" allows a removal, so it is not one.
    return case["after"] == case["before"] or re.fullmatch(
        r"unchanged\.?( \(.*\))?", case["after"]) is not None


class CoverageTest(unittest.TestCase):
    def test_rule_ids_are_parsed(self):
        self.assertEqual(len([i for i in SKILL_IDS if i[0] == "W"]), 7)
        self.assertEqual(len([i for i in SKILL_IDS if i[0] == "S"]), 4)
        self.assertEqual(len([i for i in DESIGN_IDS if i[0] == "C"]), 15)
        self.assertEqual(sorted(MODE_IDS), ["A1", "A2", "A3", "A4", "A5", "A6", "V1", "V2", "V3",
                                            "V4", "V5", "V6", "X1", "X2", "X3", "X4", "X5"])

    def test_cases_cite_known_rules(self):
        for case in run.CASES:
            with self.subTest(case=case["id"]):
                self.assertIn("rules", case)
                self.assertLessEqual(set(case["rules"]), ALL_IDS)
        for case in repos.CASES:
            with self.subTest(case=case["id"]):
                self.assertLessEqual(set(case["rules"]), ALL_IDS)

    def test_mode_cases_name_a_mode_with_a_file(self):
        for case in run.CASES:
            if "mode" in case:
                with self.subTest(case=case["id"]):
                    self.assertIn(case["mode"], run.MODES)
                    self.assertTrue(case.get("request"))
                    self.assertIn(f'references/{case["mode"]}.md', run.task(case, True))
                    self.assertNotIn("references/", run.task(case, False))

    def test_uncovered_rules_match_known_gaps(self):
        cited = {rule for case in run.CASES + repos.CASES for rule in case["rules"]}
        self.assertEqual(ALL_IDS - cited, KNOWN_GAPS)

    def test_removal_rules_have_removal_and_protection_cases(self):
        # A deletion rule needs a case where it removes something and a case
        # where a legitimate use must survive (a known bad output or a no-op).
        for rule in sorted(i for i in SKILL_IDS if i[0] in "WS"):
            cases = [c for c in run.CASES if rule in c["rules"]]
            with self.subTest(rule=rule):
                self.assertTrue(any(not noop(c) for c in cases), "no removal case")
                self.assertTrue(any(noop(c) or "bad_after" in c for c in cases), "no protection case")


if __name__ == '__main__':
    unittest.main()
