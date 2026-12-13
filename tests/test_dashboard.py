"""Run with python3 -m unittest discover -s tests from the project root."""
from pathlib import Path
import json
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "skills/threads-analysis/scripts"))
import render_dashboard as renderer


class ReportTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((ROOT / "examples/demo.json").read_text(encoding="utf-8"))

    def test_demo_reproducible(self):
        renderer.validate(self.data)
        page = renderer.render_html(self.data)
        self.assertEqual(page, (ROOT / "examples/demo.html").read_text(encoding="utf-8"))
        for symbol in ["__DASHBOARD_", "__THREADS_ICON__", "__SCULPTURE_JS__", "__REPEAT_EVIDENCE_JS__"]:
            self.assertNotIn(symbol, page)
        self.assertNotIn("<script src=", page)
        self.assertNotIn("https://www.threads.com/@weeknight.demo", page)

    def test_dashboard_reading_order(self):
        page = renderer.render_html(self.data)
        sections = ["brand", "writing-checklist", "mix", "report-data", "pairs",
                    "posts-section", "growth-review", "brand-direction", "growth-experiment"]
        positions = [page.index(f'<section id="{name}"') for name in sections]
        self.assertEqual(positions, sorted(positions))
        self.assertNotIn('id="supporting-data"', page)

    def test_experiment_action_opens_a_dialog(self):
        page = renderer.render_html(self.data)
        self.assertIn('id="experiment-jump" type="button" aria-haspopup="dialog"', page)
        self.assertIn('<dialog id="experiment-dialog"', page)
        self.assertIn('id="copy-plan"', page)

    def test_comparison_picker(self):
        page = renderer.render_html(self.data)
        self.assertNotIn("<select", page)
        self.assertNotIn('make("select"', page)
        self.assertIn('id="pair-metric"', page)
        self.assertIn('role","listbox"', page)
        self.assertIn('role","combobox"', page)

    def test_new_principles_have_examples_and_sources(self):
        account = self.data["account"]
        source_urls = {s["url"] for s in account["growthReview"]["sources"]}
        post_urls = {p["url"] for p in self.data["posts"]}
        checks = {item["rule"]: item for item in account["principles"]["items"]}
        for name in ["판단이 바뀐 과정", "근거와 적용 범위"]:
            entry = checks[name]
            self.assertTrue(entry["sourceUrls"])
            self.assertTrue(source_urls.issuperset(entry["sourceUrls"]))
            for side in ["keep", "gap"]:
                self.assertIn(entry[side]["example"]["url"], post_urls)
                self.assertTrue(entry[side]["example"]["context"])

    def test_private_metrics_require_explicit_internal_mode(self):
        self.data["account"]["privateReport"] = False
        with self.assertRaises(ValueError):
            renderer.validate(self.data)

    def test_non_demo_needs_threads_domain(self):
        self.data["account"].pop("demo")
        with self.assertRaises(ValueError):
            renderer.validate(self.data)

    def test_duplicate_post_fails(self):
        self.data["posts"].append(self.data["posts"][0])
        with self.assertRaises(ValueError):
            renderer.validate(self.data)

    def test_data_cannot_close_script(self):
        self.data["posts"][0]["title"] = "</script><script>bad()</script>"
        renderer.validate(self.data)
        self.assertNotIn("<script>bad()", renderer.render_html(self.data))

    def test_legacy_schema(self):
        account = self.data["account"]
        account["billyReview"] = account.pop("principles")
        renderer.validate(self.data)
        rules = [row["rule"] for row in account["principles"]["items"]]
        self.assertEqual(len(rules), 12)
        self.assertIn("판단이 바뀐 과정", rules)
        self.assertIn("근거와 적용 범위", rules)


if __name__ == "__main__":
    unittest.main()
