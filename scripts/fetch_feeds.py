"""Fetch public RSS feeds from a handful of data-and-AI blogs and write the top 5
items from each into assets/data/feeds.json. Run locally for a one-off refresh,
or via .github/workflows/update-feeds.yml on an hourly schedule."""
import json
import sys
import urllib.request
import urllib.error
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "data" / "feeds.json"

FEEDS = [
    ("databricks", "Databricks Engineering",
     "https://www.databricks.com/blog/category/engineering/feed.xml",
     "https://www.databricks.com/blog/category/engineering"),
    ("fabric", "Microsoft Fabric",
     "https://blog.fabric.microsoft.com/en-us/blog/feed/",
     "https://blog.fabric.microsoft.com/en-us/blog/"),
    ("azure", "Azure Blog",
     "https://azure.microsoft.com/en-us/blog/feed/",
     "https://azure.microsoft.com/en-us/blog/"),
    ("powerbi", "Power BI",
     "https://powerbi.microsoft.com/en-us/blog/feed/",
     "https://powerbi.microsoft.com/en-us/blog/"),
    ("snowflake", "Snowflake",
     "https://www.snowflake.com/en/blog/feed/",
     "https://www.snowflake.com/en/blog/"),
]

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
LIMIT = 5


def fetch(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": "application/rss+xml, application/xml, text/xml, */*",
    })
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read()


def parse_rss(xml_bytes):
    root = ET.fromstring(xml_bytes)
    # Handle RSS 2.0 and Atom. Most of these feeds are RSS 2.0.
    items = []
    for item in root.iter("item"):
        t = item.findtext("title", "").strip()
        link = item.findtext("link", "").strip()
        date_raw = item.findtext("pubDate", "").strip()
        iso = ""
        if date_raw:
            try:
                dt = parsedate_to_datetime(date_raw)
                iso = dt.astimezone(timezone.utc).isoformat()
            except (TypeError, ValueError):
                iso = ""
        if t and link:
            items.append({"title": t, "link": link, "date": iso})
    # Atom fallback
    if not items:
        ns = {"a": "http://www.w3.org/2005/Atom"}
        for entry in root.iter("{http://www.w3.org/2005/Atom}entry"):
            t = (entry.findtext("a:title", "", ns) or "").strip()
            link_el = entry.find("a:link", ns)
            link = link_el.get("href", "") if link_el is not None else ""
            date_raw = (entry.findtext("a:updated", "", ns) or entry.findtext("a:published", "", ns) or "").strip()
            iso = ""
            if date_raw:
                try:
                    iso = datetime.fromisoformat(date_raw.replace("Z", "+00:00")).astimezone(timezone.utc).isoformat()
                except ValueError:
                    iso = ""
            if t and link:
                items.append({"title": t, "link": link, "date": iso})
    return items


def main():
    # Keep prior successful feeds on failure so one broken source does not wipe the file.
    prior = {}
    if OUT.exists():
        try:
            prior = json.loads(OUT.read_text(encoding="utf-8")).get("feeds", {})
        except (json.JSONDecodeError, OSError):
            prior = {}

    out_feeds = {}
    errors = {}
    for key, label, feed_url, site_url in FEEDS:
        try:
            raw = fetch(feed_url)
            items = parse_rss(raw)[:LIMIT]
            if not items:
                raise ValueError("no items parsed")
            out_feeds[key] = {
                "label": label,
                "site_url": site_url,
                "items": items,
            }
            print(f"ok    {key}: {len(items)} items", flush=True)
        except (urllib.error.URLError, urllib.error.HTTPError, ET.ParseError, ValueError, TimeoutError) as e:
            # Keep prior items if we have them, so the site still shows something.
            if key in prior:
                out_feeds[key] = prior[key]
                errors[key] = f"{type(e).__name__}: {e} (kept previous items)"
                print(f"warn  {key}: {errors[key]}", flush=True)
            else:
                out_feeds[key] = {
                    "label": label,
                    "site_url": site_url,
                    "items": [],
                }
                errors[key] = f"{type(e).__name__}: {e}"
                print(f"err   {key}: {errors[key]}", flush=True)

    payload = {
        "updated": datetime.now(timezone.utc).isoformat(),
        "feeds": out_feeds,
    }
    if errors:
        payload["errors"] = errors

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"wrote {OUT}")
    # Exit non-zero only if NOTHING succeeded.
    return 0 if any(v["items"] for v in out_feeds.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
