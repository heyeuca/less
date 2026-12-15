from .export import export_csv


def nightly(rows):
    return export_csv(rows, sep=";")
