#!/usr/bin/env python3
"""Verify authorized TV and movie embeds using the tracker catalog and source URLs."""
import argparse
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "assets/js/data/embeds.js"
REPORT = ROOT / "embed-import-report.json"
PREFIX = "export const EMBEDS = "
MP4 = re.compile(r"^https://(?:www\.)?mp4upload\.com/embed-([A-Za-z0-9]+)\.html$")
DRIVE = re.compile(r"^https://(?:drive|docs)\.google\.com/file/d/([A-Za-z0-9_-]+)/preview/?(?:\?resourcekey=[A-Za-z0-9_-]+)?$")

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_title = False
        self.title = ""
        self.frames = []
    def handle_starttag(self, tag, attrs):
        if tag == "title":
            self.in_title = True
        elif tag == "iframe":
            for name, value in attrs:
                if name in ("src", "data-src", "data-lazy-src", "data-litespeed-src", "data-original") and value:
                    self.frames.append(value)
    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
    def handle_data(self, data):
        if self.in_title:
            self.title += data

def encode_url(url):
    """Encode raw Hebrew paths without double-encoding existing percent escapes."""
    parts = urllib.parse.urlsplit(url)
    path = urllib.parse.quote(parts.path, safe="/%:@!$&'()*+,;=-._~")
    query = urllib.parse.quote(parts.query, safe="=&%:+/?-._~")
    return urllib.parse.urlunsplit((parts.scheme, parts.netloc, path, query, parts.fragment))

def read_page(url, delay):
    url = encode_url(url)
    for attempt in range(3):
        time.sleep(delay)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "ShinobiLog authorized embed importer"})
            with urllib.request.urlopen(req, timeout=25) as res:
                if res.status != 200:
                    raise ValueError(f"HTTP {res.status}")
                page = Page()
                page.feed(res.read(4_000_000).decode(res.headers.get_content_charset() or "utf-8", errors="replace"))
                return res.geturl(), page
        except (urllib.error.URLError, TimeoutError) as exc:
            if isinstance(exc, urllib.error.HTTPError) and exc.code not in (429, 500, 502, 503, 504):
                raise
            if attempt == 2:
                raise
            retry = exc.headers.get("Retry-After", "") if isinstance(exc, urllib.error.HTTPError) else ""
            time.sleep(max(5 * (attempt + 1), int(retry) if retry.isdigit() else 0))

def provider_id(url):
    for name, pattern in (("mp4upload", MP4), ("drive", DRIVE)):
        m = pattern.fullmatch(url) if isinstance(url, str) else None
        if m:
            return (name, m.group(1))
    return None

def normalize_source(url):
    parsed = urllib.parse.urlparse(url)
    return parsed.hostname.removeprefix("www.") if parsed.hostname else "", urllib.parse.unquote(parsed.path).rstrip("/")

def movie_number(ep_id):
    return int(ep_id.split("-")[-1])

def clean_title(title):
    title = unicodedata.normalize("NFKC", html.unescape(title)).strip()
    title = re.sub(r"\s*[-–—]\s*Google Drive\s*$", "", title, flags=re.I)
    title = re.sub(r"^(?:(?:עותק של|Copy of)\s+)+", "", title, flags=re.I)
    return re.sub(r"^(?:\[[^\]]+\]\s*)+", "", title).strip()

def movie_matches(number, title):
    title = clean_title(title)
    if number == 11:
        return bool(re.search(r"\bBoruto\b|בורוטו", title, re.I))
    if number == 10 and re.search(r"\bThe[\s_.-]+Last\b|נארוטו[\s_.-]+האחרון", title, re.I):
        return True
    aliases = {
        1:r"Ninja[\s_.-]+Clash[\s_.-]+in[\s_.-]+the[\s_.-]+Land[\s_.-]+of[\s_.-]+Snow|נסיכת\s+השלג",
        2:r"Legend[\s_.-]+of[\s_.-]+the[\s_.-]+Stone[\s_.-]+of[\s_.-]+Gelel|אשליית\s+הרס",
        3:r"Guardians[\s_.-]+of[\s_.-]+the[\s_.-]+Crescent[\s_.-]+Moon[\s_.-]+Kingdom|מהומת\s+חיות\s+אי\s+הירח",
        5:r"\bBonds\b|קשרים", 6:r"Will[\s_.-]+of[\s_.-]+Fire|יורשי\s+רצון\s+האש",
        7:r"Lost[\s_.-]+Tower|המגדל\s+האבוד", 8:r"Blood[\s_.-]+Prison|כלא\s+הדם",
        9:r"Road[\s_.-]+to[\s_.-]+Ninja|הדרך\s+אל\s+הנינג",
    }
    p = r"[\s_.:\-–—]+"
    expected = number if number <= 3 else number - 3
    english = r"Naruto" if number <= 3 else rf"Naruto{p}Ship{{1,2}}u{{1,2}}den"
    hebrew = r"נארוטו" if number <= 3 else r"(?:נארוטו\s+)?שיפודן"
    if re.search(rf"(?:\b{english}{p}(?:The{p})?(?:Movie|Film)|{hebrew}{p}סרט){p}0*{expected}(?!\d)", title, re.I):
        return True
    # A specific movie subtitle is useful only if there is no conflicting explicit ordinal.
    if re.search(r"(?:\bMovie\b|\bFilm\b|סרט)[\s_.:\-–—]+\d", title, re.I):
        return False
    return bool(number in aliases and re.search(aliases[number], title, re.I))

def source_title_matches(ids, title):
    title = title.split("|", 1)[0].strip()
    series = ids[0].split("-")[0]
    nums = sorted(int(k.split("-")[-1]) for k in ids)
    if series == "movie":
        n = nums[0]
        if n == 11:
            return "בורוטו" in title
        expected = n if n <= 3 else n-3
        return bool(re.search(rf"סרט\s+0*{expected}(?!\d)", title)) and (("שיפודן" in title or n==10) if n>3 else ("נארוטו" in title and "שיפודן" not in title))
    prefix = "נארוטו" if series == "naruto" else "נארוטו שיפודן"
    suffix = rf"פרק\s+0*{nums[0]}(?![\d-])" if len(nums)==1 else rf"פרקים\s+0*{nums[0]}\s*[-–]\s*0*{nums[-1]}(?!\d)"
    return bool(re.search(rf"{prefix}\s+{suffix}", title))

def video_title_matches(ids, title):
    series = ids[0].split("-")[0]
    nums = sorted(int(k.split("-")[-1]) for k in ids)
    if series == "movie":
        return movie_matches(nums[0], title)
    title = clean_title(title)
    english = r"Naruto" if series == "naruto" else r"Naruto[\s_.-]+Ship{1,2}u{1,2}den"
    hebrew = r"נארוטו" if series == "naruto" else r"נארוטו[\s_.-]+שיפודן"
    sep = r"\s*[-–]\s*"
    end = r"(?=$|[.\s_-])"
    if len(nums) == 1:
        number = rf"0*{nums[0]}(?!\d)"
        # A single episode must not match the start of a combined file.
        suffix = rf"{number}(?!\s*[-–_]\s*\d){end}"
        # A bare episode-number filename is corroborated by the exact source-page title.
        if re.fullmatch(rf"{number}\.(?:mp4|mkv|avi|webm)", title, re.I):
            return True
        # The source uses numbered Drive files with a site-name prefix or quality annotation.
        # Require the entire filename to match; generic unnumbered titles stay unresolved.
        if series == "shippuden":
            if re.fullmatch(rf"shippuden\.co\.il\s*\({number}\)\.(?:mp4|mkv|avi|webm)", title, re.I):
                return True
            if re.fullmatch(rf"{number}\s+(?:HD|FHD|\[(?:720|1080|480)p\])\.(?:mp4|mkv|avi|webm)", title, re.I):
                return True
    else:
        full = sep.join(rf"0*{n}" for n in nums)
        bounds = rf"0*{nums[0]}{sep}0*{nums[-1]}"
        suffix = rf"(?:{full}|{bounds})(?!\d|\s*[-–_]\s*\d){end}"
    label = r"[\s_.-]+(?:(?:episode|ep|פרקים|פרק)[\s_.-]+)?"
    return bool(re.match(rf"^(?:{english}|{hebrew}){label}{suffix}", title, re.I))

def verify(group, delay):
    url, ids = group["source"], group["ids"]
    final, source = read_page(url, delay)
    if normalize_source(final) != normalize_source(url):
        raise ValueError("Source redirected to a different page")
    if not source_title_matches(ids, source.title):
        raise ValueError(f"Wrong source title: {source.title}")
    candidates = {}
    for frame in source.frames:
        value = urllib.parse.urljoin(url, html.unescape(frame).strip())
        identity = provider_id(value)
        if identity:
            candidates[identity] = value
    if not candidates:
        raise ValueError("No supported video iframe (MP4Upload or Drive preview)")
    matches = []
    diagnostics = []
    for identity, embed in candidates.items():
        dest, video = read_page(embed, delay)
        diagnostics.append(f'{identity[0]}: {video.title.strip() or "(no title)"}')
        if provider_id(dest) == identity and video_title_matches(ids, video.title):
            matches.append(embed)
    if len(matches) != 1:
        raise ValueError(f"Expected one matching video, found {len(matches)}; candidates: {'; '.join(diagnostics)}")
    return matches[0]

def load_manifest():
    raw = MANIFEST.read_text(encoding="utf-8")
    return json.loads(raw.rsplit(PREFIX, 1)[1].strip().removesuffix(";"))

def save(data, errors, groups, user_supplied):
    user_supplied = {k: v for k, v in user_supplied.items() if data.get(k) == v and provider_id(v)}
    missing = [k for k,v in data.items() if not v]
    counts = {s: {"total": sum(k.startswith(s+"-") for k in data), "available": sum(k.startswith(s+"-") and bool(v) for k,v in data.items()), "verified": sum(k.startswith(s+"-") and bool(v) and k not in user_supplied for k,v in data.items())} for s in ("naruto","shippuden","movie")}
    tmp = MANIFEST.with_suffix(".tmp")
    tmp.write_text("// Title-verified or explicitly user-supplied source embeds; null means unavailable. Shared verified source ranges may share a player URL.\n" + PREFIX + json.dumps(data, indent=2) + ";\n", encoding="utf-8")
    tmp.replace(MANIFEST)
    shared = [g["ids"] for g in groups if len(g["ids"])>1 and all(data[k] for k in g["ids"])]
    REPORT.write_text(json.dumps({"total":len(data),"available":len(data)-len(missing),"verified":len(data)-len(missing)-len(user_supplied),"user_supplied":user_supplied,"by_series":counts,"unresolved":missing,"combined_verified_groups":shared,"errors":errors,"note":"Verified means source and video title metadata matched; user_supplied links are manually labeled by the repository owner and not independently title-verified. Actual in-site playback has not been independently verified."}, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--delay", type=float, default=1.0)
    parser.add_argument("--limit", type=int, help="Maximum source-page groups to attempt")
    parser.add_argument("--recheck", action="store_true")
    parser.add_argument("--skip-index-gap", action="store_true", help="Do not re-request original Naruto 171–219, absent from source index")
    args = parser.parse_args()
    groups = json.loads(subprocess.check_output(["node", str(ROOT/"scripts/embed_sources.mjs")], text=True, encoding="utf-8"))
    keys = [k for g in groups for k in g["ids"]]
    data = load_manifest()
    if set(keys)!=set(data) or len(keys)!=731:
        raise ValueError("Manifest must cover exactly 731 catalog IDs")
    group_for = {k:g["source"] for g in groups for k in g["ids"]}
    previous = json.loads(REPORT.read_text(encoding="utf-8")) if REPORT.exists() else {}
    errors = previous.get("errors", {})
    user_supplied = {k: v for k,v in previous.get("user_supplied", {}).items() if data.get(k) == v}
    owners = {}
    for k,v in data.items():
        if v:
            identity = provider_id(v)
            if not identity or (identity in owners and owners[identity]!=group_for[k]):
                raise ValueError(f"Invalid or cross-source duplicate embed: {k}")
            owners[identity] = group_for[k]
    todo = [g for g in groups if (args.recheck and not all(k in user_supplied for k in g["ids"])) or any(not data[k] for k in g["ids"])]
    if args.skip_index_gap:
        absent = {f"naruto-{n}" for n in range(171, 220)}
        for key in absent:
            if not data[key]:
                errors[key] = "Source index omits episode 171–219; alternate authorized source required"
        todo = [g for g in todo if not all(k in absent for k in g["ids"])]
    # Attempt movies first; prefer groups with no previous errors on future runs.
    todo.sort(key=lambda g: (not g["ids"][0].startswith("movie-"), all(k in errors for k in g["ids"])))
    if args.limit is not None:
        todo = todo[:max(0,args.limit)]
    try:
        for i,g in enumerate(todo,1):
            try:
                url = verify(g,max(1,args.delay))
                identity = provider_id(url)
                if identity in owners and owners[identity]!=g["source"]:
                    raise ValueError("Duplicate embed owned by a different source group")
                owners[identity]=g["source"]
                for k in g["ids"]:
                    data[k]=url
                    errors.pop(k,None)
                print(f"{i}/{len(todo)} {','.join(g['ids'])}: verified",flush=True)
            except (ValueError, urllib.error.URLError, TimeoutError) as exc:
                for k in g["ids"]:
                    if args.recheck:
                        data[k]=None
                    errors[k]=str(exc)
                print(f"{i}/{len(todo)} {','.join(g['ids'])}: {exc}",flush=True)
            save(data,errors,groups,user_supplied)
    finally:
        save(data,errors,groups,user_supplied)
    missing = [k for k,v in data.items() if not v]
    print(f"Available {len(data)-len(missing)}/{len(data)}; title-verified {len(data)-len(missing)-len(user_supplied)}; user-supplied {len(user_supplied)}; unavailable {len(missing)}")
    intentional = {f"naruto-{n}" for n in range(171, 220)} if args.skip_index_gap else set()
    return int(bool(set(missing) - intentional))

if __name__ == "__main__":
    raise SystemExit(main())

