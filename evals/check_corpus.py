#!/usr/bin/env python3
"""What skills/less/scripts/check.py says about outputs whose quality is known.

  python3 evals/check_corpus.py [-v]

No model calls. It runs the checker on three kinds of output:

  after      reference answers; a FIX here is a false alarm, a CHECK is noise
  bad_after  known-bad answers; one with no FIX or CHECK went unseen
  archived   with-skill replies in evals/results, split by whether their
             recorded checks or grader found a problem

These cases tuned the checker's word lists, so the counts are a regression
record, not evidence that it works on new text. -v lists every finding.
"""
import json
import re
import sys
from pathlib import Path

import run

sys.path.insert(0, str(run.ROOT / "skills/less/scripts"))
import check  # noqa: E402

CODE = re.compile(r"\s*(?:def |class |import |from |function |const |let |var |export |func |package |#include)")
# Their `after` describes the answer instead of giving it.
DESCRIBED = {"E08", "E11", "E14", "N15"}
ARCHIVES = {"0.3.4-heldout": "heldout-v1.json", "followups-v2": "heldout.json"}


def cases(name):
    return json.loads(run.load(run.ROOT / "evals" / name))["evals"]


def mode(case):
    if case.get("format") or case["before"].lstrip().startswith("<"):
        return "ui"
    return "code" if case["category"].startswith("code") or CODE.match(case["before"]) else "prose"


def flagged(case, text):
    # A review reply is the result, a marker line, then lists; only the result is checked.
    if case.get("mode") == "review":
        text = text.split("\n\n--- less review ---")[0]
    return check.check(case["before"], text, "restructure" if case.get("mode") == "restructure" else mode(case))


def show(label, findings, verbose):
    if verbose and any(findings):
        print(f"  {label}")
        for name, items in zip(("FIX", "CHECK", "NOTE"), findings):
            for item in items:
                print(f"    {name:<6}{item}")


def references(verbose):
    after = {"cases": 0, "fix": 0, "check": 0, "note": 0}
    bad = {"cases": 0, "seen": 0, "note_only": 0, "unseen": []}
    for case in cases("evals.json") + cases("heldout-v1.json") + cases("heldout.json"):
        if mode(case) == "ui" or case["id"] in DESCRIBED:
            continue
        text = case["before"] if case["after"].rstrip(".") == "unchanged" else case["after"]
        found = flagged(case, text)
        show(f"{case['id']} after", found, verbose)
        after["cases"] += 1
        for key, items in zip(("fix", "check", "note"), found):
            after[key] += bool(items)
        if "bad_after" in case:
            found = flagged(case, case["bad_after"])
            show(f"{case['id']} bad_after", found, verbose)
            bad["cases"] += 1
            if found[0] or found[1]:
                bad["seen"] += 1
            elif found[2]:
                bad["note_only"] += 1
            else:
                bad["unseen"].append(case["id"])
    return after, bad


def archived(verbose):
    out = {}
    for directory, source in ARCHIVES.items():
        by_id = {case["id"]: case for case in cases(source)}
        root = run.ROOT / "evals/results" / directory
        report = json.loads(run.load(root / "report.json"))
        table = {"bad_seen": 0, "bad_note_only": [], "bad_unseen": [],
                 "good_quiet": 0, "good_flagged": []}
        for family, runs in report["families"].items():
            for name, arms in runs.items():
                for row in arms["with"]["cases"]:
                    case = by_id[row["id"]]
                    if row["missing"] or mode(case) == "ui":
                        continue
                    text = run.load(root / family / name / f"{row['id']}.with.out.md")
                    found = flagged(case, text)
                    label = f"{family}/{name}/{row['id']}"
                    show(f"{directory} {label}", found, verbose)
                    problem = (not row["preserved"] or row["exact_noop"] is False
                               or row["damage"] or row["meaning_preserved"] is False)
                    hit = bool(found[0] or found[1])
                    if problem and hit:
                        table["bad_seen"] += 1
                    elif problem:
                        table["bad_note_only" if found[2] else "bad_unseen"].append(label)
                    elif hit:
                        table["good_flagged"].append(label)
                    else:
                        table["good_quiet"] += 1
        out[directory] = table
    return out


def main(argv):
    verbose = "-v" in argv
    after, bad = references(verbose)
    result = {"after": after, "bad_after": bad, "archived": archived(verbose)}
    sys.stdout.buffer.write((json.dumps(result, indent=2, ensure_ascii=True) + "\n").encode("utf-8"))


if __name__ == "__main__":
    main(sys.argv[1:])
