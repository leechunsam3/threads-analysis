#!/usr/bin/env python3
"""Render a standalone Threads analysis report from a local JSON file."""

import argparse
import base64
from datetime import date
import json
from pathlib import Path
import tempfile
from urllib.parse import urlsplit

ASSETS = Path(__file__).resolve().parents[1] / "assets"
PUBLIC_METRICS = {"views", "likes", "replies", "shares", "reposts", "quotes"}
DASHBOARD_METRICS = PUBLIC_METRICS | {"visits", "follows"}
NOTE_FIELDS = {"hook", "reader", "observation", "brand"}
ACCOUNT_TYPES = {
    "guide": "정보형",
    "field": "현장형",
    "story": "경험형",
    "conversation": "대화형",
}
POST_ROLES = {"info", "empathy", "invite", "identity", "humor"}
CHECK_STATUSES = {"excellent", "fair", "weak", "unverified", "met", "improve"}


def threads_link(value, expected_handle, *, post=False, demo=False):
    url = urlsplit(value)
    domains = {"example.com"} if demo and expected_handle == "@weeknight.demo" else {
        "threads.com", "www.threads.com", "threads.net", "www.threads.net"
    }
    if url.scheme != "https" or url.netloc.lower() not in domains:
        raise ValueError(f"Threads HTTPS 주소가 필요합니다. {value}")
    parts = url.path.strip("/").split("/")
    required = 3 if post else 1
    if (len(parts) != required or parts[0].lower() != expected_handle.lower()
            or (post and (parts[1] != "post" or not parts[2]))):
        raise ValueError(f"계정 또는 원글 주소를 확인하세요. {value}")
    return url._replace(query="", fragment="").geturl()


def strings(record, fields):
    for field in fields:
        if not isinstance(record.get(field), str) or not record[field].strip():
            raise ValueError(f"'{field}'에 표시할 문구가 필요합니다.")


def check_metrics(values, names):
    if not isinstance(values, dict) or any(
        key not in names or type(value) is not int or value < 0
        for key, value in values.items()
    ):
        raise ValueError("반응 수치는 지원되는 지표 이름과 0 이상의 정수로 입력해 주세요.")


def post_code(url):
    return urlsplit(url).path.rstrip("/").split("/")[-1]


def validate_growth(review, post_ids, handle, checklist, demo=False):
    if not isinstance(review, dict):
        raise ValueError("growthReview에는 운영 방향과 실험을 담은 객체가 필요합니다.")
    for field in ("decisions", "sources"):
        if not isinstance(review.get(field, []), list):
            raise ValueError(f"growthReview.{field}는 배열이어야 합니다.")
    for decision in review.get("decisions", []):
        strings(decision, ("kind", "title", "observation", "action", "metric"))
        if decision["kind"] not in {"keep", "change", "test"}:
            raise ValueError("운영 방향은 keep, change, test 중 하나여야 합니다.")
        evidence = decision.get("evidence")
        if not isinstance(evidence, list) or not evidence:
            raise ValueError("계정 운영 방향에는 분석 대상 원글 근거가 필요합니다.")
        for item in evidence:
            strings(item, ("title", "url"))
            item["url"] = threads_link(item["url"], handle, post=True, demo=demo)
            # Threads permalinks have both .net and .com forms.
            if post_code(item["url"]) not in post_ids:
                raise ValueError(f"분석 대상에 없는 근거 글입니다. {item['url']}")
    if "summary" in review:
        strings(review["summary"], ("headline", "evidence", "priority"))
    if "experiment" in review:
        strings(review["experiment"], ("question", "hold", "change", "measure", "decision"))
    indexed = {}
    for source in review.get("sources", []):
        strings(source, ("title", "principle", "url"))
        source["url"] = threads_link(source["url"], "@billy___ssam", post=True)
        indexed[post_code(source["url"])] = source["url"]
    for item in [*checklist, *review.get("decisions", [])]:
        if "sourceUrls" not in item:
            continue
        urls = item["sourceUrls"]
        if not isinstance(urls, list):
            raise ValueError("sourceUrls에는 연결할 빌리쌤 원글 주소 배열이 필요합니다.")
        codes = [post_code(threads_link(url, "@billy___ssam", post=True)) for url in urls]
        if any(code not in indexed for code in codes):
            raise ValueError("체크리스트와 운영 방향의 원칙 출처를 growthReview.sources에 포함해 주세요.")
        item["sourceUrls"] = [indexed[code] for code in dict.fromkeys(codes)]


def case_grade(a, b):
    """Compatibility for reports with two case grades and no post counts."""
    aliases = {"met": "excellent", "improve": "fair"}
    grades = {aliases.get(s, s) for s in (a, b)}
    high, low = "excellent" in grades, "weak" in grades
    if high != low:
        return "excellent" if high else "weak"
    return "fair" if high or "fair" in grades else "unverified"


def grade_check(item, post_count):
    if "tally" not in item:
        a, b = (item.get(side, {}).get("status") for side in ("keep", "gap"))
        if a and b:
            item["status"] = case_grade(a, b)
        return
    counts = item["tally"] if isinstance(item["tally"], dict) else {}
    keys = ("clear", "partial", "blocked")
    values = [counts.get(key) for key in keys]
    if any(type(v) is not int or v < 0 for v in values) or sum(values) > post_count:
        item.update(tally=None, status="unverified")
        return
    item["tally"] = dict(zip(keys, values))
    clear, partial, blocked = values
    n = clear + partial + blocked
    if n == 0:
        item["status"] = "unverified"
    elif 5 * (2 * clear + partial) >= 6 * n and 4 * blocked <= n:
        item["status"] = "excellent"
    elif 10 * blocked >= 4 * n:
        item["status"] = "weak"
    else:
        item["status"] = "fair"


def merge_check_pairs(items):
    """Some AI responses put a rule's strength and improvement in separate rows."""
    groups = {}
    for item in items:
        groups.setdefault(item["rule"], []).append(item)

    result = []
    for item in items:
        rule = item["rule"]
        group = groups[rule]
        if (len(group) != 2 or {row.get("kind") for row in group} != {"keep", "gap"}
                or any("keep" in row or "gap" in row for row in group)):
            result.append(item)
            continue
        if item is not group[0]:
            continue
        sides = {row["kind"]: row for row in group}
        keep, gap = sides["keep"], sides["gap"]
        merged = {
            "rule": rule,
            "status": case_grade(keep["status"], gap["status"]),
            "advice": " ".join(dict.fromkeys([keep["advice"], gap["advice"]])),
        }
        tallies = [row["tally"] for row in group if "tally" in row]
        if tallies:
            merged["tally"] = tallies[0] if tallies[0] == tallies[-1] else None
        for kind, row in sides.items():
            merged[kind] = {
                key: row[key] for key in ("evidence", "example", "status", "advice") if key in row
            }
        sources = [url for row in group for url in row.get("sourceUrls", [])]
        if sources:
            merged["sourceUrls"] = list(dict.fromkeys(sources))
        result.append(merged)
    return result


def validate(data):
    account = data["account"]
    strings(account, ("handle", "profile", "period", "observed", "headline"))
    handle = account["handle"]
    demo = account.get("demo", False)
    if type(demo) is not bool or (demo and handle != "@weeknight.demo"):
        raise ValueError("demo는 동봉한 가상 계정에만 사용할 수 있습니다.")
    account["profile"] = threads_link(account["profile"], handle, demo=demo)
    if type(account.get("privateReport", False)) is not bool:
        raise ValueError("privateReport는 true 또는 false로 표시해 주세요.")
    method = account.get("method")
    if (not isinstance(method, list) or not 1 <= len(method) <= 100
            or not all(isinstance(line, str) and line.strip() for line in method)):
        raise ValueError("계정 분석 범위와 수치의 확인 시점을 1~100줄로 적어 주세요.")

    posts = data["posts"]
    if not posts:
        raise ValueError("확인한 원글이 한 편 이상 필요합니다.")
    post_ids = set()
    for post in posts:
        strings(post, ("title", "date", "category"))
        post["date"] = date.fromisoformat(post["date"]).isoformat()
        if "url" in post:
            post["url"] = threads_link(post["url"], handle, post=True, demo=demo)
            post_id = post_code(post["url"])
            if post_id in post_ids:
                raise ValueError(f"같은 원글이 두 번 들어 있습니다. {post['url']}")
            post_ids.add(post_id)
        if "role" in post and post["role"] not in POST_ROLES:
            raise ValueError("글의 역할은 info, empathy, invite, identity, humor 중 하나입니다.")
        check_metrics(post.get("metrics", {}), DASHBOARD_METRICS)
        check_metrics(post.get("publicMetrics", {}), PUBLIC_METRICS)
        if not account.get("privateReport", False):
            if {"visits", "follows"} & post.get("metrics", {}).keys():
                raise ValueError("프로필 방문과 직접 팔로우는 내부용 리포트에만 넣어 주세요.")
            if not post.get("metrics"):
                post["metrics"] = dict(post.get("publicMetrics", {}))
        notes = post.get("analysis", {})
        if any(key not in NOTE_FIELDS or not isinstance(value, str) for key, value in notes.items()):
            raise ValueError(f"글별 분석 항목을 확인해 주세요. {post['title']}")

    def validate_example(example):
        strings(example, ("label",))
        if "url" in example:
            example["url"] = threads_link(example["url"], handle, post=True, demo=demo)

    if not isinstance(account["branding"], list) or not 1 <= len(account["branding"]) <= 100:
        raise ValueError("브랜딩 근거는 1~100개를 적어 주세요.")
    for item in account["branding"]:
        strings(item, ("label", "insight"))
        for example in item.get("examples", []):
            validate_example(example)
    if "perception" in account:
        perception = account["perception"]
        strings(perception, ("headline", "insight", "feedback"))
        if "example" in perception:
            validate_example(perception["example"])
    if "direction" in account:
        direction = account["direction"]
        strings(direction, ("verdict", "assessment", "measure"))
        if not 1 <= len(direction["plan"]) <= 4:
            raise ValueError("다음 발행 계획은 유형을 1~4개 적어 주세요.")
        for group in direction["plan"]:
            strings(group, ("label",))
            if type(group["count"]) is not int or group["count"] < 1:
                raise ValueError("발행 계획의 글 수는 양의 정수여야 합니다.")
    if "billyReview" in account:
        if "principles" in account:
            raise ValueError("원칙은 principles 한 곳에 담아 주세요.")
        account["principles"] = account.pop("billyReview")
    if "principles" in account:
        review = account["principles"]
        strings(review, ("scope",))
        if not isinstance(review["items"], list) or not 1 <= len(review["items"]) <= 100:
            raise ValueError("글쓰기 원칙 체크리스트는 원칙을 1~100개 적어 주세요.")
        for item in review["items"]:
            if "tally" in item and item.get("kind") not in ("keep", "gap"):
                # The final grade comes from the counts after pairing.
                item["status"] = "unverified"
            strings(item, ("rule", "status", "advice"))
            if item["status"] not in CHECK_STATUSES:
                raise ValueError("평가는 excellent, fair, weak, unverified 중 하나를 선택해 주세요.")
            if "keep" in item or "gap" in item:
                sides = (item["keep"], item["gap"])
                for side in sides:
                    strings(side, ("evidence",))
            else:
                strings(item, ("evidence",))
                sides = (item,)
            for side in sides:
                if "status" in side and side["status"] not in CHECK_STATUSES:
                    raise ValueError("사례의 평가 값을 확인해 주세요.")
                if "example" in side:
                    example = side["example"]
                    validate_example(example)
                    strings(example, tuple(key for key in ("context", "quote") if key in example))
    if "recent" in account:
        recent = account["recent"]
        strings(recent, ("observed",))
        if not 1 <= len(recent["posts"]) <= 10:
            raise ValueError("최신 원글은 1~10편을 적어 주세요.")
        seen = set()
        for post in recent["posts"]:
            strings(post, ("title", "date", "category", "url"))
            post["date"] = date.fromisoformat(post["date"]).isoformat()
            post["url"] = threads_link(post["url"], handle, post=True, demo=demo)
            post_id = post_code(post["url"])
            if post_id in seen:
                raise ValueError(f"최신 원글 목록에 중복된 글이 있습니다. {post['url']}")
            seen.add(post_id)
            named_metrics = DASHBOARD_METRICS if account.get("privateReport") else PUBLIC_METRICS
            if any(
                key not in named_metrics or not isinstance(value, str) or not value.strip()
                for key, value in post.get("observedMetrics", {}).items()
            ):
                raise ValueError("최신 글 관찰값은 확인한 화면 표시를 문자열로 적어 주세요.")
    if "growthReview" in account:
        validate_growth(account["growthReview"], post_ids, handle, account.get("principles", {}).get("items", []), demo=demo)
    if "principles" in account:
        review = account["principles"]
        review["items"] = merge_check_pairs(review["items"])
        for item in review["items"]:
            grade_check(item, len(posts))
    categories = {post["category"] for post in posts}
    type_map = account.get("typeMap", {})
    if not isinstance(type_map, dict) or any(
        category not in categories or identifier not in ACCOUNT_TYPES
        for category, identifier in type_map.items()
    ):
        raise ValueError("계정 유형은 존재하는 글 분류와 guide, field, story, conversation을 연결해 주세요.")
    for source in account.get("references", []):
        strings(source, ("label", "url"))
        url = urlsplit(source["url"])
        if url.scheme != "https" or not url.hostname or url.username:
            raise ValueError("분석 참고 자료에는 HTTPS URL을 넣어 주세요.")

def render_html(data):
    account = {key: value for key, value in data["account"].items() if key not in {"recent", "typeMap"}}
    library = json.loads((ASSETS.parent / "references" / "field-guide.json").read_text(encoding="utf-8"))
    dashboard_data = {"account": account, "posts": data["posts"], "fieldGuide": library}
    encoded = json.dumps(dashboard_data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    template = (ASSETS / "dashboard.html").read_text(encoding="utf-8")
    icon = base64.b64encode((ASSETS / "threads-icon.svg").read_bytes()).decode("ascii")
    def asset(name):
        return (ASSETS / name).read_text(encoding="utf-8")
    return (template.replace("__DASHBOARD_STYLE__", asset("dashboard.css"))
            .replace("__SCULPTURE_JS__", asset("sculpture.js"))
            .replace("__DASHBOARD_JS__", asset("dashboard.js"))
            .replace("__THREADS_ICON__", "data:image/svg+xml;base64," + icon)
            .replace("__REPEAT_EVIDENCE_JS__", (ASSETS / "repeat-evidence.js").read_text(encoding="utf-8"))
            .replace("__DASHBOARD_DATA__", encoded))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="UTF-8 JSON 입력")
    parser.add_argument("output", type=Path, help="생성할 HTML 파일 경로")
    args = parser.parse_args()
    try:
        if args.output.suffix.lower() != ".html":
            raise ValueError("출력 경로는 .html로 끝나야 합니다.")
        data = json.loads(args.input.read_text(encoding="utf-8"))
        validate(data)
        document = render_html(data)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=".threads-analysis-", dir=args.output.parent) as directory:
            staged = Path(directory) / "report.html"
            staged.write_text(document, encoding="utf-8")
            staged.replace(args.output)
        print(args.output.resolve())
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
