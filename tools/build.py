#!/usr/bin/env python3
"""Bundle the project into one self-contained HTML file.
Usage (from the project folder):  python3 tools/build.py      Output: dist/quiz-generator.html"""
import pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
read = lambda rel: (ROOT / rel).read_text(encoding="utf-8")
def inline(code, label):
    return f"<script>/* ---- {label} ---- */\n{code.replace('</script', '<\\/script')}\n</script>"
def unit_files():
    m = re.search(r"UNIT_FILES\s*=\s*\[(.*?)\]", read("units/units.js"), re.S)
    if not m: sys.exit("Could not find UNIT_FILES in units/units.js")
    return re.findall(r'"([^"]+\.js)"', m.group(1))
def main():
    sys.path.insert(0, str(ROOT / "tools"))
    import standards  # regenerate standards/standards.js from the CSV master list
    standards.main()
    html = read("index.html").replace('<link rel="stylesheet" href="styles.css">', "<style>\n" + read("styles.css") + "</style>")
    def repl(m):
        src = m.group(1)
        if src == "units/units.js":
            return "\n".join(inline(read(f"units/{f}"), f"units/{f}") for f in unit_files())
        return inline(read(src), src)
    html = re.sub(r'<script src="([^"]+)"></script>', repl, html)
    out = ROOT / "dist" / "quiz-generator.html"; out.parent.mkdir(exist_ok=True); out.write_text(html, encoding="utf-8")
    print(f"Built {out.relative_to(ROOT)} ({out.stat().st_size // 1024} KB) with units: {', '.join(unit_files())}")
if __name__ == "__main__":
    main()
