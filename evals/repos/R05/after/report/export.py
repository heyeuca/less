def export_csv(rows, sep=","):
    lines = [sep.join(str(cell) for cell in row) for row in rows]
    return "\n".join(lines)
