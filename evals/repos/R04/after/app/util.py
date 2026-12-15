import re


def slug(name):
    return re.sub(r"\s+", "-", name.strip().lower())
