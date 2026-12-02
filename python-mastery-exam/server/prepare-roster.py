from pathlib import Path
root = Path(__file__).resolve().parent
roster = (root.parent / "roster-hashes.js").read_text().split("=", 1)[1].strip().rstrip(";")
(root / "roster.ts").write_text("export const roster: Record<string, [string,string,string,number[]]> = " + roster + ";\n")
