"""Build the standalone browser entry point using the shared report renderer."""
import base64
import json
from pathlib import Path
import sys

SITE = Path(__file__).resolve().parent
ROOT = SITE.parent
SKILL = ROOT / "skills/threads-analysis"
sys.path.insert(0, str(SKILL / "scripts"))
import render_dashboard as dashboard

demo = json.loads((ROOT / "examples/demo.json").read_text(encoding="utf-8"))
dashboard.validate(demo)
report = dashboard.render_html(demo).replace('aria-label="실험 계획 닫기" autofocus', 'aria-label="실험 계획 닫기"')
rules = [
    line.partition("|")[2].rsplit("|", 1)[0].strip().replace(" | ", " — ")
    for line in (ROOT / "docs/writing-principles.md").read_text(encoding="utf-8").splitlines()
    if line.startswith("| ") and line.count("|") == 3 and not line.startswith(("| ---", "| 항목"))
]
prompt = (SITE / "prompt.txt").read_text(encoding="utf-8").replace("{{RULES}}", "\n".join(rules))
portal_data = json.dumps({"report": report, "demo": demo, "prompt": prompt}, ensure_ascii=False).replace("<", "\\u003c")
icon = base64.b64encode((SKILL / "assets/threads-icon.svg").read_bytes()).decode("ascii")
poster = base64.b64encode((SITE / "logo-preview.png").read_bytes()).decode("ascii")
page = (SITE / "index.template.html").read_text(encoding="utf-8")
values = {
    "__PORTAL_STYLE__": (SITE / "style.css").read_text(encoding="utf-8"),
    "__PORTAL_ART__": (SITE / "intro.js").read_text(encoding="utf-8"),
    "__PORTAL_JS__": (SITE / "app.js").read_text(encoding="utf-8"),
    "__PORTAL_DATA__": portal_data,
    "__PORTAL_ICON__": "data:image/svg+xml;base64," + icon,
    "__PORTAL_POSTER__": "data:image/png;base64," + poster,
}
for key, value in values.items():
    page = page.replace(key, value)
(ROOT / "index.html").write_text(page, encoding="utf-8")
print(ROOT / "index.html")
