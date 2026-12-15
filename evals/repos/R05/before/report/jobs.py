from .export import export_csv


def nightly(rows):
    return export_csv(rows, sep=";")


def old_nightly(rows):
    return export_csv(rows, legacy=True)
