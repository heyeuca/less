def export_csv(rows, sep=",", legacy=False):
    lines = [sep.join(str(cell) for cell in row) for row in rows]
    if legacy:
        lines.insert(0, "# export v1")
    return "\n".join(lines)
