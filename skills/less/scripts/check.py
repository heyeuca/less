#!/usr/bin/env python3
"""Compare a less result with its source (Python 3 stdlib only).

  python3 check.py SOURCE RESULT [--code | --prose | --ui | --restructure]

Prints what to look at again and exits 1 only for FIX items:

  FIX     the result differs from the source but removed nothing
  CHECK   a kept sentence lost a number, negation, or qualifier;
          a kept Korean or Japanese sentence lost a politeness form;
          a kept code line changed; words were added
  NOTE    a removed sentence had a number the result lacks or a safety
          word; a removed line was a "why" comment or error handling

Nothing printed means nothing found. It can't see meaning: a clean report is
not proof the result is right. The mode comes from the file suffix unless a
flag is given; UI files get the FIX check only. --restructure is for a
rewrite the user asked for: added words and changed lines are expected there,
so it only checks that the result is shorter and still has every number,
negation, and qualifier the source had.
"""
import collections
import difflib
import re
import sys
from pathlib import Path

PROSE = {"", ".md", ".mdx", ".markdown", ".txt", ".rst", ".adoc", ".org"}
UI = {".html", ".htm", ".css", ".scss", ".jsx", ".tsx", ".vue", ".svelte"}

# A Latin word or number is one token; every other character is its own, so
# a change inside Korean or Japanese text is seen at the character.
TOKEN = re.compile(r"[A-Za-z0-9_]+(?:[.,:'’/-][A-Za-z0-9_]+)*|\s+|.", re.S)
BREAK = re.compile(r"(?<=[.!?])[ \t]+|(?<=[。！？])|\n")
MARKER = re.compile(r"[\s>#*|-]*\[?\d+(?:\.\d+)*\.")  # "3." opening a list item or heading
CJK = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]")
WORDLIKE = re.compile(r"\w", re.U)

NEGATION = re.compile(
    r"\b(?:not|no|never|none|nor|neither|without|cannot|\w+n['’]t)\b"
    r"|않|없|못|아니|지 ?마|ない|ません|なし|せず|禁止|不可", re.I)
# Hedges that W3 removes ("I think", "basically") are left out on purpose.
QUALIFIER = re.compile(
    r"\b(?:(?:about|around|nearly|almost)(?= \d)|approximately|roughly|some"
    r"|at most|at least|up to|may|might|must|usually|often|sometimes"
    r"|typically|probably|likely|unless|except|only|until)\b"
    r"|약 |대략|일부|대부분|최대|최소|아마|수 있|해야|반드시"
    r"|約|ほぼ|一部|最大|最小|かもしれ|必ず|べき", re.I)
SAFETY = re.compile(
    r"undone|irreversibl|permanent|data loss|\blos(?:e|es|ing|t)\b|overwrit|delet"
    r"|destroy|wipe|corrupt|secur|password|secret|credential|refund|charge"
    r"|billing|legal|warning|caution|danger"
    r"|삭제|복구|되돌릴|손실|보안|비밀번호|환불|결제|주의|경고|금지"
    r"|削除|復元|取り消|元に戻|損失|セキュリティ|パスワード|返金|請求|注意|警告|禁止", re.I)
# Politeness forms (M9). Only the end of a sentence is checked: that is where
# the register is set, and openers such as 말씀드리면 are fair to remove.
REGISTER = re.compile(r"でしょう|ございま|いただ|くださ|申し上げ|存じ|습니다|세요|십시오|드리|주시")
TAIL = 12
# A number is compared by its digits, so "$9/month" still has the 9 of "$9 per month".
NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
WHY = re.compile(r"\b(?:because|since|otherwise|so that|must|never|don['’]t|do not"
                 r"|workaround|hack|bug|issue|warning|careful|security|note)\b|#\d+", re.I)
HANDLING = re.compile(r"\b(?:raise|except|catch|throw|finally|assert|rescue|panic)\b")
COMMENT = re.compile(r"^\s*(?:#|//|/\*|\*|--|<!--)")


def load(path):
    return Path(path).read_bytes().decode("utf-8")


def presentation(source, text):
    """What protocol.py ignores for a no-op: one final LF, one outer fence."""
    if not source.startswith("```"):
        match = re.fullmatch(r"```[^\n`]*\n([\s\S]*?)\n```\n?", text)
        if match:
            text = match.group(1)
    return text[:-1] if text.endswith("\n") else text


def tokens(text):
    return TOKEN.findall(text)


def words(text):
    return [t for t in tokens(text) if any(c.isalnum() for c in t)]


def quote(text, limit=90):
    text = " ".join(text.split())
    return '"' + (text if len(text) <= limit else text[:limit - 1] + "…") + '"'


def diff(source, result):
    """Source tokens with a deleted flag, and the runs of tokens the result added."""
    a, b = tokens(source), tokens(result)
    key = [t.casefold() if not t.isspace() else " " for t in a]
    other = [t.casefold() if not t.isspace() else " " for t in b]
    deleted, added = [False] * len(a), []
    matcher = difflib.SequenceMatcher(None, key, other, autojunk=False)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag in ("delete", "replace"):
            deleted[i1:i2] = [True] * (i2 - i1)
        if tag in ("insert", "replace"):
            added.append("".join(b[j1:j2]))
    return a, deleted, added


def sentences(source_tokens, deleted):
    """(text, deleted runs, fully removed?, deleted end) per source sentence."""
    text = "".join(source_tokens)
    starts, pos = [], 0
    for tok in source_tokens:
        starts.append(pos)
        pos += len(tok)
    spans, begin = [], 0
    for match in BREAK.finditer(text):
        if MARKER.fullmatch(text[begin:match.start()]):
            continue
        spans.append((begin, match.start()))
        begin = match.end()
    spans.append((begin, len(text)))
    out, index = [], 0
    for begin, end in spans:
        gone, kept_word, first = [], False, index
        while index < len(source_tokens) and starts[index] < end:
            if starts[index] >= begin:
                tok = source_tokens[index]
                if deleted[index]:
                    # A new run starts wherever a kept token sat in between.
                    if gone and index > first and deleted[index - 1]:
                        gone[-1] += tok
                    else:
                        gone.append(tok)
                elif WORDLIKE.search(tok):
                    kept_word = True
            index += 1
        tail = "".join(t if d else " " for t, d in
                       list(zip(source_tokens, deleted))[max(first, index - TAIL):index])
        if text[begin:end].strip():
            out.append((text[begin:end].strip(), gone, not kept_word, tail))
    return out


def carried(sentence, kept):
    """What a removed sentence held that the result no longer has anywhere."""
    found = sorted(set(NUMBER.findall(sentence)) - kept)
    found += sorted({m.group() for m in SAFETY.finditer(sentence)})
    return found


def additions(added):
    """Words the result added. A lone Korean or Japanese character is left
    out: it is nearly always a particle repaired after a removal."""
    words = []
    for run in added:
        run = run.strip()
        if WORDLIKE.search(run) and not (len(run) == 1 and CJK.match(run)) and run not in words:
            words.append(run)
    return words


def check_prose(source, result):
    fix, check, note = [], [], []
    src, deleted, added = diff(source, result)
    if not any(d and not t.isspace() for t, d in zip(src, deleted)):
        fix.append("Nothing was removed, but the result differs from the source. "
                   "Return the source unchanged, byte for byte.")
        return fix, check, note
    kept = set(NUMBER.findall(result))
    for sentence, gone, removed, tail in sentences(src, deleted):
        if not gone:
            continue
        if removed:
            what = carried(sentence, kept)
            if what:
                note.append(f"Removed sentence had {', '.join(what)}: {quote(sentence)}")
            continue
        for tok in sorted(set(NUMBER.findall(" ".join(gone))) - kept):
            check.append(f"Kept sentence lost the number {tok}: {quote(sentence)}")
        lost = " … ".join(gone)
        for label, pattern, where in (("negation", NEGATION, lost), ("qualifier", QUALIFIER, lost),
                                      ("politeness form", REGISTER, tail)):
            hits = sorted({m.group().strip() for m in pattern.finditer(where)})
            if hits:
                check.append(f"Kept sentence lost the {label} {', '.join(hits)}: {quote(sentence)}")
    words = additions(added)
    if words:
        check.append("Added words (only a repair next to a removal should add any): "
                     + ", ".join(quote(w, 30) for w in words[:12])
                     + (f" and {len(words) - 12} more" if len(words) > 12 else ""))
    return fix, check, note


def check_code(source, result):
    fix, check, note = [], [], []
    # Indentation is ignored: removing a wrapper dedents what it held.
    before = [line.strip() for line in source.splitlines() if line.strip()]
    after = [line.strip() for line in result.splitlines() if line.strip()]
    # Counted, so removing one of two identical lines is still a removal.
    gone = list((collections.Counter(before) - collections.Counter(after)).elements())
    changed = [line for line in after if line not in set(before)]
    if not gone:
        fix.append("No line was removed, but the result differs from the source. "
                   "Return the source unchanged, byte for byte.")
        return fix, check, note
    for line in changed:
        check.append("Line is not in the source (kept code stays as written, "
                     f"unless a removal forced the change): {quote(line)}")
    for line in gone:
        if COMMENT.match(line) and WHY.search(line):
            note.append(f"Removed comment may say why: {quote(line)}")
        elif not COMMENT.match(line) and HANDLING.search(line):
            note.append(f"Removed line handles an error: {quote(line)}")
    return fix, check, note


def check_restructure(source, result):
    fix, check, note = [], [], []
    # Counted in words: a table's pipes and rules are not length a reader reads.
    if len(words(result)) >= len(words(source)):
        fix.append("The result has no fewer words than the source. Keep the original.")
    missing = sorted(set(NUMBER.findall(source)) - set(NUMBER.findall(result)))
    if missing:
        check.append("Numbers the result no longer has: " + ", ".join(missing))
    # A negation may be reworded ("does not include" becomes "No"), so those are counted together.
    before, after = len(NEGATION.findall(source)), len(NEGATION.findall(result))
    if after < before:
        check.append(f"The source has {before} negations and the result has {after}")
    for label, pattern, out in (("Qualifiers", QUALIFIER, check),
                                ("Safety words", SAFETY, note), ("Error handling", HANDLING, note)):
        count = lambda text: collections.Counter(m.group().strip().lower() for m in pattern.finditer(text))
        lost = count(source) - count(result)
        if lost:
            out.append(f"{label} the result has fewer of: "
                       + ", ".join(f"{word} (-{n})" for word, n in sorted(lost.items())))
    return fix, check, note


def check_ui(source, result):
    src, deleted, _ = diff(source, result)
    if any(d and not t.isspace() for t, d in zip(src, deleted)):
        return [], [], []
    return ["Nothing was removed, but the result differs from the source. "
            "Return the source unchanged, byte for byte."], [], []


def check(source, result, mode):
    """(fix, check, note) lists of findings; all empty when nothing was found."""
    if result == source:
        return [], [], []
    if presentation(source, result) == presentation(source, source):
        return (["Only a final newline or a wrapping code fence differs. "
                 "Return the source unchanged, byte for byte."], [], [])
    result = presentation(source, result)
    return {"prose": check_prose, "code": check_code, "ui": check_ui,
            "restructure": check_restructure}[mode](source, result)


def mode_for(path):
    suffix = Path(path).suffix.lower()
    return "prose" if suffix in PROSE else "ui" if suffix in UI else "code"


def main(argv):
    flags = [a for a in argv if a in ("--code", "--prose", "--ui", "--restructure")]
    paths = [a for a in argv if a not in flags]
    if len(paths) != 2 or len(flags) > 1:
        raise SystemExit(__doc__)
    # The source is often a temporary copy; the result has the real name.
    mode = flags[0][2:] if flags else mode_for(paths[1])
    fix, look, note = check(load(paths[0]), load(paths[1]), mode)
    lines = [f"{label:<6}{item}" for label, items in (("FIX", fix), ("CHECK", look), ("NOTE", note))
             for item in items]
    # Bytes, so a C locale can't fail on Korean or Japanese findings.
    sys.stdout.buffer.write("".join(line + "\n" for line in lines).encode("utf-8"))
    return 1 if fix else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
