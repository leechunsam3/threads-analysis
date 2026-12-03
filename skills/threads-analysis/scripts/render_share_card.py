#!/usr/bin/env python3
"""Render an offline PNG card from explicitly shareable Threads report fields."""

import argparse
import base64
from html import escape
import json
import os
from pathlib import Path
import re
import shutil
from string import Template
import struct
import subprocess
import tempfile
from urllib.parse import urlsplit

from render_dashboard import ASSETS, threads_link

SIZE = (1080, 1200)
PNG_HEADER = b"\x89PNG\r\n\x1a\n"
MAX_CHARACTER_BYTES = 16 * 1024 * 1024
HANDLE = re.compile(r"@[A-Za-z0-9._]{1,30}")


def text_field(record, key, max_length, *, optional=False):
    if optional and key not in record:
        return ""
    value = record.get(key)
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > max_length:
        raise ValueError(f"'{key}'는 1~{max_length}자 문구를 넣어 주세요.")
    if any(ord(char) < 32 for char in value):
        raise ValueError(f"'{key}'는 줄바꿈 없이 적어 주세요.")
    return value.strip()


def validate_share(data):
    if not isinstance(data, dict) or not isinstance(data.get("share"), dict):
        raise ValueError("공개할 문구를 share 객체에 넣어 주세요.")
    public = data["share"]
    title = text_field(public, "title", 18)
    tagline = text_field(public, "tagline", 42)
    promise = text_field(public, "promise", 68, optional=True)
    scope = text_field(public, "scope", 38, optional=True)
    handle = text_field(public, "handle", 31, optional=True)
    if handle and not HANDLE.fullmatch(handle):
        raise ValueError("'handle'에는 공개 Threads 사용자 이름을 @와 함께 적어 주세요.")

    points = public.get("points", [])
    if not isinstance(points, list) or len(points) > 2:
        raise ValueError("'points'에는 공개 원글 사례를 최대 2개 넣을 수 있습니다.")
    checked = []
    for point in points:
        if not isinstance(point, dict):
            raise ValueError("각 공개 사례에는 label, value, url이 필요합니다.")
        label = text_field(point, "label", 32)
        value = text_field(point, "value", 18)
        url = text_field(point, "url", 512)
        post_handle = urlsplit(url).path.strip("/").split("/")[0]
        if not HANDLE.fullmatch(post_handle):
            raise ValueError("'url'에는 공개 Threads 원글 주소를 넣어 주세요.")
        threads_link(url, handle or post_handle, post=True)
        checked.append((label, value))
    return {
        "type": title, "tagline": tagline, "promise": promise, "scope": scope,
        "handle": handle, "points": checked,
    }


def png_dimensions(header):
    if header[:8] != PNG_HEADER or header[8:16] != b"\x00\x00\x00\x0dIHDR" or len(header) < 24:
        raise ValueError("올바른 PNG 파일이 필요합니다.")
    return struct.unpack(">II", header[16:24])


def read_character(path):
    if path.stat().st_size > MAX_CHARACTER_BYTES:
        raise ValueError("캐릭터 PNG는 16MB 이하여야 합니다.")
    content = path.read_bytes()
    width, height = png_dimensions(content[:24])
    if not (1 <= width <= 4096 and 1 <= height <= 4096):
        raise ValueError("캐릭터 PNG의 가로·세로는 4096px 이하여야 합니다.")
    return base64.b64encode(content).decode("ascii")


def render_card(data, character):
    subtitle = data["tagline"]
    font_size = "46px" if len(subtitle) <= 19 else "36px" if len(subtitle) <= 28 else "28px"
    handle = f'<span class="card-handle">{escape(data["handle"])}</span>' if data["handle"] else ""
    promise = f'<p class="card-promise">{escape(data["promise"])}</p>' if data["promise"] else ""
    scope = f'<footer class="card-scope">{escape(data["scope"])}</footer>' if data["scope"] else ""
    evidence = ""
    if data["points"]:
        rows = "".join(
            f'<div class="card-point"><dt>{escape(label)}</dt><dd class="num">{escape(value)}</dd></div>'
            for label, value in data["points"]
        )
        evidence = (
            '<section class="card-evidence" aria-labelledby="evidence-title">'
            '<h2 id="evidence-title">공개 반응</h2>'
            f'<dl class="card-points">{rows}</dl></section>'
        )
    styles = "\n".join((ASSETS / name).read_text(encoding="utf-8") for name in (
        "spotify-design.css", "report-base.css",
    ))
    template = Template((ASSETS / "share-card.html").read_text(encoding="utf-8"))
    return template.substitute(
        style=styles, title_size=font_size, point_count=max(1, len(data["points"])),
        type=escape(data["type"]), tagline=escape(subtitle), promise=promise, handle=handle,
        character=character, evidence=evidence, scope=scope,
    )


def find_browser(explicit):
    if explicit:
        browser = shutil.which(explicit) or (explicit if Path(explicit).is_file() else None)
        if browser:
            return str(Path(browser).resolve())
        raise ValueError(f"브라우저 실행 파일을 찾을 수 없습니다. {explicit}")
    for command in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"):
        browser = shutil.which(command)
        if browser:
            return browser
    candidates = [
        Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
    ]
    for directory in (os.environ.get(name) for name in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")):
        if directory:
            candidates.extend(Path(directory) / suffix for suffix in (
                "Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe",
            ))
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    raise ValueError("PNG를 만들려면 Chrome, Chromium 또는 Edge의 실행 파일이 필요합니다.")


def capture_card(document, destination, browser):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".threads-share-card-", dir=destination.parent) as folder:
        directory = Path(folder).resolve()
        source = directory / "card.html"
        screenshot = directory / "card.png"
        source.write_text(document, encoding="utf-8")
        result = subprocess.run(
            [
                browser, "--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
                "--disable-background-networking", "--force-device-scale-factor=1", "--hide-scrollbars",
                f"--user-data-dir={directory / 'profile'}", f"--window-size={SIZE[0]},{SIZE[1]}",
                f"--screenshot={screenshot}", source.as_uri(),
            ],
            cwd=directory, capture_output=True, timeout=45, check=False,
        )
        if result.returncode or not screenshot.is_file():
            raise ValueError(f"브라우저에서 PNG를 만들지 못했습니다. (종료 코드 {result.returncode})")
        with screenshot.open("rb") as file:
            if png_dimensions(file.read(24)) != SIZE:
                raise ValueError("PNG가 1080×1200px로 저장되지 않았습니다.")
        screenshot.replace(destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="share 객체가 있는 UTF-8 JSON")
    parser.add_argument("output", type=Path, help="생성할 PNG 파일 경로")
    parser.add_argument("--character", type=Path, default=ASSETS / "share-character.png", help="사용할 캐릭터 PNG")
    parser.add_argument("--browser", help="Chrome, Chromium 또는 Edge 실행 파일")
    args = parser.parse_args()
    try:
        if args.output.suffix.lower() != ".png":
            raise ValueError("출력 경로는 .png로 끝나야 합니다.")
        if args.output.resolve() == args.character.resolve():
            raise ValueError("캐릭터 이미지와 카드 출력 경로를 다르게 지정해 주세요.")
        content = validate_share(json.loads(args.input.read_text(encoding="utf-8")))
        character = read_character(args.character)
        capture_card(render_card(content, character), args.output, find_browser(args.browser))
        print(args.output.resolve())
    except (OSError, ValueError, subprocess.TimeoutExpired) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
