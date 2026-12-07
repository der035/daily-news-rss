"""Keep published pages and their matching podcast metadata available by date."""
import datetime as dt
import json
import re

DATE = re.compile(r"<title>THE DAILY NOISE[^<]*?(\d{4})\.(\d{2})\.(\d{2})</title>")
LATEST_AUDIO = "fetch('./podcast/latest.json'"
ARCHIVE_ASSETS = (
    '<link rel="stylesheet" href="editions.css?v=1">'
    '<script defer src="editions.js?v=1"></script>'
)


def archive_edition(docs, page, podcast):
    date_match = DATE.search(page)
    if not date_match:
        raise ValueError("Published page is missing its edition date")
    date = dt.date(*map(int, date_match.groups())).isoformat()
    if ARCHIVE_ASSETS not in page:
        page = page.replace("</head>", ARCHIVE_ASSETS + "</head>", 1)
    page = page.replace(LATEST_AUDIO, f"fetch('./podcast/edition-{date}.json'")
    page = page.replace("今日音频尚未准备好", "本期音频暂不可用").replace("今日全部新闻", "本期全部新闻")
    if podcast.get("date") == date and podcast.get("status") == "audio_ready":
        # Keep a small copy of the playback mapping. Audio files are content-addressed.
        keys = ("date", "status", "audio_url", "article_audio")
        manifest = {key: podcast[key] for key in keys if key in podcast}
        (docs / "podcast").mkdir(exist_ok=True)
        (docs / "podcast" / f"edition-{date}.json").write_text(
            json.dumps(manifest, ensure_ascii=False) + "\n", encoding="utf-8"
        )
    (docs / f"edition-{date}.html").write_text(page, encoding="utf-8")
    return date


def archive_previous(docs, new_date):
    current = docs / "index.html"
    if not current.is_file():
        return
    page = current.read_text(encoding="utf-8")
    match = DATE.search(page)
    if not match or "-".join(match.groups()) == new_date:
        return
    latest = docs / "podcast" / "latest.json"
    try:
        podcast = json.loads(latest.read_text(encoding="utf-8")) if latest.is_file() else {}
    except (OSError, ValueError):
        podcast = {}
    archive_edition(docs, page, podcast)
    write_catalog(docs)


def write_catalog(docs):
    dates = sorted((p.stem.removeprefix("edition-") for p in docs.glob("edition-????-??-??.html")), reverse=True)
    (docs / "editions.json").write_text(json.dumps(dates) + "\n", encoding="utf-8")
