"""Build the standalone browser entry point using the shared report renderer."""
import base64
import json
from pathlib import Path
import re
import sys

SITE = Path(__file__).resolve().parent
ROOT = SITE.parent
SKILL = ROOT / "skills/threads-analysis"
sys.path.insert(0, str(SKILL / "scripts"))
import render_dashboard as dashboard

demo = json.loads((ROOT / "examples/demo.json").read_text(encoding="utf-8"))
dashboard.validate(demo)
example = json.loads((ROOT / "examples/chunsam.json").read_text(encoding="utf-8"))
dashboard.validate(example)
assert not example["account"].get("privateReport")
assert not example["account"].get("demo")
assert all(not {"follows","visits"} & post.get("metrics", {}).keys() for post in example["posts"])

report = dashboard.render_html(demo)
report, print_buttons = re.subn(r'<button[^>]*id="print"[^>]*>.*?</button>', '', report)
assert print_buttons == 1
back_button = """<button type="button" id="portal-back">
  <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
  시작 화면
 </button>"""
report = report.replace('<nav aria-label="리포트 목차"', back_button + '\n <nav aria-label="리포트 목차"', 1)
assert report.count('id="portal-back"') == 1
report, print_handlers = re.subn(r'^\s*\$\("#print"\)\.onclick=\(\)=>window\.print\(\);', '', report, flags=re.M)
assert print_handlers == 1
report = report.replace('aria-label="실험 계획 닫기" autofocus', 'aria-label="실험 계획 닫기"')
report_css = (SITE / "report.css").read_text(encoding="utf-8")
report_js = (SITE / "report.js").read_text(encoding="utf-8")
report = report.replace("</head>", f"<style>{report_css}</style>\n</head>")
report = report.replace("</body>", f"<script>{report_js}</script>\n</body>")
rules = [
    line.partition("|")[2].rsplit("|", 1)[0].strip().replace(" | ", " — ")
    for line in (ROOT / "docs/writing-principles.md").read_text(encoding="utf-8").splitlines()
    if line.startswith("| ") and line.count("|") == 3 and not line.startswith(("| ---", "| 항목"))
]
prompt = (SITE / "prompt.txt").read_text(encoding="utf-8").replace("{{RULES}}", "\n".join(f"{i}. {rule}" for i, rule in enumerate(rules, 1)))
portal_data = json.dumps({"report": report, "demo": demo, "example": example, "prompt": prompt, "rules": [rule.split(" — ")[0] for rule in rules]}, ensure_ascii=False).replace("<", "\\u003c")
icon = base64.b64encode((SKILL / "assets/threads-icon.svg").read_bytes()).decode("ascii")
poster = base64.b64encode((SITE / "logo-preview.png").read_bytes()).decode("ascii")
page = (SITE / "index.template.html").read_text(encoding="utf-8")
values = {
    "__PORTAL_STYLE__": (SITE / "style.css").read_text(encoding="utf-8"),
    "__PORTAL_ART__": (SITE / "intro.js").read_text(encoding="utf-8"),
    "__PORTAL_BRIEF__": (SITE / "brief.js").read_text(encoding="utf-8"),
    "__PORTAL_JS__": (SITE / "app.js").read_text(encoding="utf-8"),
    "__PORTAL_DATA__": portal_data,
    "__PORTAL_ICON__": "data:image/svg+xml;base64," + icon,
    "__PORTAL_POSTER__": "data:image/png;base64," + poster,
}
for key, value in values.items():
    page = page.replace(key, value)
(ROOT / "index.html").write_text(page, encoding="utf-8")
print(ROOT / "index.html")
