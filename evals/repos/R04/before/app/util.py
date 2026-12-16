import re


def slug(name):
    return re.sub(r"\s+", "-", name.strip().lower())


def old_slug(name):
    return name.lower().replace(" ", "_")
