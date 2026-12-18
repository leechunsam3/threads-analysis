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

    def test_portal_prompt_has_complete_text_layout(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        data = html.split('<script type="application/json" id="portal-data">', 1)[1].split("</script>", 1)[0]
        prompt = json.loads(data)["prompt"]
        self.assertTrue(prompt.rstrip().endswith("[요청문 끝]"))
        self.assertIn("media_url", prompt)
        self.assertIn("{{COMMENTS}}", prompt)
        self.assertNotIn("```", prompt)
        self.assertIn("계정|@실제아이디", prompt)
        self.assertIn("평가|원칙번호|충족,일부,어려움", prompt)
        self.assertIn("총평|핵심 판단", prompt)
        self.assertNotIn("사례|글번호", prompt)
        self.assertNotIn("25자", prompt)
        self.assertIn("\n끝\n", prompt)
        rules = json.loads(data)["rules"]
        self.assertEqual(len(set(rules)), 12)
        for i, rule in enumerate(rules, 1):
            self.assertIn(f"{i}. {rule} — ", prompt)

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
        sections = ["brand", "writing-checklist", "mix", "report-data", "growth-review"]
        positions = [page.index(f'<section id="{name}"') for name in sections]
        self.assertEqual(positions, sorted(positions))
        self.assertNotIn('id="supporting-data"', page)

    def test_unified_review_without_pairs_and_ranked_posts(self):
        page = renderer.render_html(self.data)
        section = page.split('<section id="growth-review"', 1)[1].split('</section>', 1)[0]
        self.assertIn("AI 총평", section)
        for name in ["review-story", "growth-decisions", "review-next", "copy-experiment"]:
            self.assertIn(f'id="{name}"', section)
        for name in ["pairs", "posts-section", "experiment-dialog", "growth-experiment", "pair-metric"]:
            self.assertNotIn(f'id="{name}"', page)

    def test_ai_review_requires_all_paragraphs(self):
        self.data["account"]["growthReview"]["summary"] = {"headline": "총평"}
        with self.assertRaises(ValueError):
            renderer.validate(self.data)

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

    def test_report_without_post_links(self):
        self.data["account"].pop("growthReview", None)
        self.data["account"].pop("principles", None)
        self.data["account"]["perception"]["example"] = {"label": "캡처에서 확인한 글"}
        for post in self.data["posts"]:
            post.pop("url")
        renderer.validate(self.data)
        self.assertIn("캡처에서 확인한 글", renderer.render_html(self.data))

    def test_duplicate_post_fails(self):
        self.data["posts"].append(self.data["posts"][0])
        with self.assertRaises(ValueError):
            renderer.validate(self.data)

    def test_split_checklist_retains_evidence_and_advice(self):
        account = self.data["account"]
        account["method"] = [f"집계 기준 {i}" for i in range(13)]
        account["branding"] = [{"label": f"근거 {i}", "insight": "관찰 내용"} for i in range(4)]
        rows = []
        for i in range(11):
            for kind, status in [("gap", "fair"), ("keep", "excellent")]:
                rows.append({"rule": f"원칙 {i}", "kind": kind, "status": status,
                             "evidence": f"근거 {kind}", "advice": f"제안 {kind}",
                             "example": {"label": "첫 글", "url": self.data["posts"][0]["url"]}})
        rows.append({"rule": "다른 원칙", "status": "weak", "evidence": "관찰", "advice": "수정"})
        account["principles"]["items"] = rows
        renderer.validate(self.data)
        checks = account["principles"]["items"]
        self.assertEqual((len(account["method"]), len(account["branding"]), len(checks)), (13, 4, 12))
        self.assertEqual(checks[-1], rows[-1])
        self.assertEqual(checks[0]["advice"], "제안 keep 제안 gap")
        self.assertEqual(checks[0]["status"], "excellent")
        for row in rows[:2]:
            side = checks[0][row["kind"]]
            for field in ("example", "evidence", "advice", "status"):
                self.assertEqual(side[field], row[field])
        renderer.validate(self.data)
        self.assertEqual(account["principles"]["items"], checks)

    def test_tally_uses_applicable_posts_and_survives_reload(self):
        cases = [(7, 2, 1, "excellent"), (8, 1, 1, "excellent"), (7, 1, 2, "excellent"),
                 (6, 4, 0, "excellent"), (6, 0, 4, "weak"), (0, 3, 0, "fair"),
                 (0, 0, 3, "weak"), (3, 0, 0, "excellent"), (0, 0, 2, "weak"),
                 (2, 0, 0, "excellent"), (1, 1, 0, "excellent"), (0, 1, 0, "fair"),
                 (1, 0, 0, "excellent"), (2, 2, 1, "excellent"), (3, 0, 1, "excellent"),
                 (7, 0, 3, "fair"), (1, 3, 1, "fair"), (0, 0, 0, "unverified")]
        review = self.data["account"]["principles"]
        review["items"] = [
            {"rule": str(i), "status": "fair", "advice": "제안", "evidence": "내용",
             "tally": {"clear": a, "partial": b, "blocked": c}}
            for i, (a, b, c, _) in enumerate(cases)]
        for _ in range(2):
            renderer.validate(self.data)
            self.assertEqual([row["status"] for row in review["items"]], [case[-1] for case in cases])

    def test_bad_count_only_defers_affected_rule(self):
        review = self.data["account"]["principles"]
        review["items"] = [
            {"rule": str(i), "advice": "제안", "evidence": "내용", "tally": tally}
            for i, tally in enumerate([{}, None, "3", *[
                {"clear": n, "partial": 0, "blocked": 0}
                for n in (True, -1, 1.5, "3", len(self.data["posts"])+1, 3)]])]
        for _ in range(2):
            renderer.validate(self.data)
            self.assertTrue(all(row["status"] == "unverified" and row["tally"] is None
                                for row in review["items"][:-1]))
            self.assertEqual(review["items"][-1]["status"], "excellent")

    def test_saved_case_grades_and_explicit_totals(self):
        review = self.data["account"]["principles"]
        row = {"rule": "원칙", "status": "fair", "advice": "제안",
               "keep": {"status": "fair", "evidence": "강점"},
               "gap": {"status": "weak", "evidence": "보완"}}
        review["items"] = [row, dict(row, rule="집계", tally=dict(clear=3, partial=0, blocked=0)),
                           dict(row, rule="기존", keep={"evidence":"사례"}, gap={"evidence":"보완"})]
        renderer.validate(self.data)
        self.assertEqual([c["status"] for c in review["items"]], ["weak", "excellent", "fair"])

    def test_unverified_and_ambiguous_check_pairs(self):
        keep = {"rule": "원칙", "kind": "keep", "status": "excellent", "evidence": "내용", "advice": "제안"}
        gap = dict(keep, kind="gap", status="unverified")
        for pair, status in [([keep, gap], "excellent"), ([keep, dict(gap, status="excellent")], "excellent"),
                             ([keep, dict(gap, status="weak")], "fair"),
                             ([dict(keep, status="improve"), dict(gap, status="weak")], "weak"),
                             ([dict(keep, status="unverified"), gap], "unverified")]:
            merged, = renderer.merge_check_pairs(pair)
            self.assertEqual(merged["status"], status)
            self.assertEqual(merged["advice"], "제안")
        for rows in [[keep, keep], [keep, gap, gap], [gap], [gap, dict(keep, rule="다른 원칙")]]:
            self.assertEqual(renderer.merge_check_pairs(rows), rows)

    def test_split_checklist_still_validates_example_urls(self):
        row = {"rule": "원칙", "status": "fair", "evidence": "근거", "advice": "제안"}
        bad_url = {"label": "다른 계정", "url": "https://www.threads.com/@another/post/abc"}
        self.data["account"]["principles"]["items"] = [dict(row, kind="keep"), dict(row, kind="gap", example=bad_url)]
        with self.assertRaises(ValueError):
            renderer.validate(self.data)

    def test_account_array_limits(self):
        for name in ("method", "branding", "principles"):
            for length in (0, 100, 101):
                with self.subTest(name=name, length=length):
                    data = json.loads(json.dumps(self.data))
                    group, key = (data["account"]["principles"], "items") if name == "principles" else (data["account"], name)
                    group[key] = [group[key][0]] * length
                    if length == 100:
                        renderer.validate(data)
                    else:
                        with self.assertRaises(ValueError):
                            renderer.validate(data)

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
