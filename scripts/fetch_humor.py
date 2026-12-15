import hashlib
import html
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FEED_PATH = os.path.join(BASE_DIR, "public", "data", "humor-feed.json")
ARCHIVE_PATH = os.path.join(BASE_DIR, "public", "data", "humor-archive.json")

USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)

MAX_FEED_ITEMS = 450
MAX_FEED_AGE_DAYS = 10
MAX_ARCHIVE_AGE_DAYS = 14
MAX_ARCHIVE_ITEMS = 1200

CATEGORY_LABELS = {
    "chilensis": "🇨🇱 Chilensis",
    "dank": "💀 Dank & Absurdo",
    "curseadas": "👁️ Curseadas WTF",
    "animalitos": "🐱 Animalitos",
    "simpsons": "🍩 Los Simpsons",
    "gamer": "🎮 Pro Gamer",
    "clips": "🎬 Clips & Caídas",
    "redes": "💬 Redes & Carteles",
    "vinetas": "✏️ Viñetas",
}

HUMOR_SOURCES = [
    # 1. Jaidefinichon (referente chileno)
    {
        "id": "jaidefinichon",
        "name": "Jaidefinichon",
        "site": "https://jaidefinichon.com/",
        "kind": "jaidefinichon",
        "region": "chile",
        "lang": "es",
        "defaultCategory": "chilensis",
        "baseWeight": 100,
        "maxItems": 48,
    },
    # 2. Chile & Cono Sur via meme-api.com
    {
        "id": "yo_ctm",
        "name": "r/yo_ctm",
        "site": "https://www.reddit.com/r/yo_ctm/",
        "kind": "meme_api",
        "subreddit": "yo_ctm",
        "count": 30,
        "minUps": 10,
        "region": "chile",
        "lang": "es",
        "defaultCategory": "chilensis",
        "baseWeight": 98,
        "maxItems": 26,
    },
    {
        "id": "dylantero",
        "name": "r/DylanteroYT",
        "site": "https://www.reddit.com/r/DylanteroYT/",
        "kind": "meme_api",
        "subreddit": "DylanteroYT",
        "count": 20,
        "minUps": 5,
        "region": "chile",
        "lang": "es",
        "defaultCategory": "chilensis",
        "baseWeight": 90,
        "maxItems": 18,
    },
    {
        "id": "dankgentina",
        "name": "r/dankgentina",
        "site": "https://www.reddit.com/r/dankgentina/",
        "kind": "meme_api",
        "subreddit": "dankgentina",
        "count": 20,
        "minUps": 15,
        "region": "latam",
        "lang": "es",
        "defaultCategory": "chilensis",
        "baseWeight": 86,
        "maxItems": 18,
    },
    {
        "id": "2latinoforyou",
        "name": "r/2latinoforyou",
        "site": "https://www.reddit.com/r/2latinoforyou/",
        "kind": "meme_api",
        "subreddit": "2latinoforyou",
        "count": 15,
        "minUps": 15,
        "region": "latam",
        "lang": "es",
        "defaultCategory": "chilensis",
        "baseWeight": 82,
        "maxItems": 14,
    },
    # 3. Español & LatAm (Memondo RSS + meme-api.com)
    {
        "id": "cuantocabron",
        "name": "Cuánto Cabrón",
        "site": "https://www.cuantocabron.com/",
        "kind": "memondo_rss",
        "url": "https://www.cuantocabron.com/rss",
        "region": "es",
        "lang": "es",
        "defaultCategory": "redes",
        "baseWeight": 88,
        "maxItems": 20,
    },
    {
        "id": "cuantarazon",
        "name": "Cuánta Razón",
        "site": "https://www.cuantarazon.com/",
        "kind": "memondo_rss",
        "url": "https://www.cuantarazon.com/rss",
        "region": "es",
        "lang": "es",
        "defaultCategory": "redes",
        "baseWeight": 88,
        "maxItems": 20,
    },
    {
        "id": "vistoenlasredes",
        "name": "Visto en las Redes",
        "site": "https://www.vistoenlasredes.com/",
        "kind": "memondo_rss",
        "url": "https://www.vistoenlasredes.com/rss",
        "region": "es",
        "lang": "es",
        "defaultCategory": "redes",
        "baseWeight": 88,
        "maxItems": 20,
    },
    {
        "id": "memesenespanol",
        "name": "r/MemesEnEspanol",
        "site": "https://www.reddit.com/r/MemesEnEspanol/",
        "kind": "meme_api",
        "subreddit": "MemesEnEspanol",
        "count": 25,
        "minUps": 20,
        "region": "latam",
        "lang": "es",
        "defaultCategory": "redes",
        "baseWeight": 86,
        "maxItems": 22,
    },
    {
        "id": "spanishmeme",
        "name": "r/SpanishMeme",
        "site": "https://www.reddit.com/r/SpanishMeme/",
        "kind": "meme_api",
        "subreddit": "SpanishMeme",
        "count": 20,
        "minUps": 15,
        "region": "es",
        "lang": "es",
        "defaultCategory": "redes",
        "baseWeight": 84,
        "maxItems": 18,
    },
    {
        "id": "beelcitosmemes",
        "name": "r/BeelcitosMemes",
        "site": "https://www.reddit.com/r/BeelcitosMemes/",
        "kind": "meme_api",
        "subreddit": "BeelcitosMemes",
        "count": 20,
        "minUps": 15,
        "region": "latam",
        "lang": "es",
        "defaultCategory": "dank",
        "baseWeight": 82,
        "maxItems": 18,
    },
    {
        "id": "maau",
        "name": "r/MAAU",
        "site": "https://www.reddit.com/r/MAAU/",
        "kind": "meme_api",
        "subreddit": "MAAU",
        "count": 20,
        "minUps": 15,
        "region": "latam",
        "lang": "es",
        "defaultCategory": "dank",
        "baseWeight": 82,
        "maxItems": 18,
    },
    {
        "id": "latinopeopletwitter",
        "name": "r/LatinoPeopleTwitter",
        "site": "https://www.reddit.com/r/LatinoPeopleTwitter/",
        "kind": "meme_api",
        "subreddit": "LatinoPeopleTwitter",
        "count": 15,
        "minUps": 20,
        "region": "latam",
        "lang": "es",
        "defaultCategory": "redes",
        "baseWeight": 80,
        "maxItems": 14,
    },
    # 4. 9GAG Clips & Memes
    {
        "id": "9gag-video",
        "name": "9GAG Clips",
        "site": "https://9gag.com/video",
        "kind": "9gag",
        "group": "video",
        "region": "global",
        "lang": "en",
        "defaultCategory": "clips",
        "baseWeight": 88,
        "maxItems": 18,
    },
    {
        "id": "9gag-funny",
        "name": "9GAG Funny",
        "site": "https://9gag.com/funny",
        "kind": "9gag",
        "group": "funny",
        "region": "global",
        "lang": "en",
        "defaultCategory": "dank",
        "baseWeight": 85,
        "maxItems": 16,
    },
    {
        "id": "9gag-meme",
        "name": "9GAG Memes",
        "site": "https://9gag.com/meme",
        "kind": "9gag",
        "group": "meme",
        "region": "global",
        "lang": "en",
        "defaultCategory": "dank",
        "baseWeight": 84,
        "maxItems": 16,
    },
    # 5. Categorías visuales estilo Jaidefinichon (meme-api.com + lemmy.world)
    {
        "id": "dankmemes",
        "name": "r/dankmemes",
        "site": "https://www.reddit.com/r/dankmemes/",
        "kind": "meme_api",
        "subreddit": "dankmemes",
        "count": 20,
        "minUps": 50,
        "region": "global",
        "lang": "en",
        "defaultCategory": "dank",
        "baseWeight": 82,
        "maxItems": 16,
    },
    {
        "id": "shitposting",
        "name": "r/shitposting",
        "site": "https://www.reddit.com/r/shitposting/",
        "kind": "meme_api",
        "subreddit": "shitposting",
        "count": 20,
        "minUps": 50,
        "region": "global",
        "lang": "en",
        "defaultCategory": "dank",
        "baseWeight": 82,
        "maxItems": 16,
    },
    {
        "id": "blursedimages",
        "name": "r/blursedimages",
        "site": "https://www.reddit.com/r/blursedimages/",
        "kind": "meme_api",
        "subreddit": "blursedimages",
        "count": 20,
        "minUps": 15,
        "region": "global",
        "lang": "en",
        "defaultCategory": "curseadas",
        "baseWeight": 84,
        "maxItems": 18,
    },
    {
        "id": "cursedimages",
        "name": "r/cursedimages",
        "site": "https://www.reddit.com/r/cursedimages/",
        "kind": "meme_api",
        "subreddit": "cursedimages",
        "count": 15,
        "minUps": 20,
        "region": "global",
        "lang": "en",
        "defaultCategory": "curseadas",
        "baseWeight": 84,
        "maxItems": 14,
    },
    {
        "id": "simpsonsshitposting",
        "name": "r/simpsonsshitposting",
        "site": "https://www.reddit.com/r/simpsonsshitposting/",
        "kind": "meme_api",
        "subreddit": "simpsonsshitposting",
        "count": 20,
        "minUps": 20,
        "region": "global",
        "lang": "en",
        "defaultCategory": "simpsons",
        "baseWeight": 86,
        "maxItems": 18,
    },
    {
        "id": "thesimpsons",
        "name": "r/TheSimpsons",
        "site": "https://www.reddit.com/r/TheSimpsons/",
        "kind": "meme_api",
        "subreddit": "TheSimpsons",
        "count": 15,
        "minUps": 15,
        "region": "global",
        "lang": "en",
        "defaultCategory": "simpsons",
        "baseWeight": 80,
        "maxItems": 14,
    },
    {
        "id": "meow_irl",
        "name": "r/MEOW_IRL",
        "site": "https://www.reddit.com/r/MEOW_IRL/",
        "kind": "meme_api",
        "subreddit": "MEOW_IRL",
        "count": 15,
        "minUps": 30,
        "region": "global",
        "lang": "en",
        "defaultCategory": "animalitos",
        "baseWeight": 84,
        "maxItems": 14,
    },
    {
        "id": "oneorangebraincell",
        "name": "r/OneOrangeBraincell",
        "site": "https://www.reddit.com/r/OneOrangeBraincell/",
        "kind": "meme_api",
        "subreddit": "OneOrangeBraincell",
        "count": 15,
        "minUps": 50,
        "region": "global",
        "lang": "en",
        "defaultCategory": "animalitos",
        "baseWeight": 84,
        "maxItems": 14,
    },
    {
        "id": "catmemes",
        "name": "r/catmemes",
        "site": "https://www.reddit.com/r/catmemes/",
        "kind": "meme_api",
        "subreddit": "catmemes",
        "count": 15,
        "minUps": 20,
        "region": "global",
        "lang": "en",
        "defaultCategory": "animalitos",
        "baseWeight": 82,
        "maxItems": 14,
    },
    {
        "id": "dogmemes",
        "name": "r/dogmemes",
        "site": "https://www.reddit.com/r/dogmemes/",
        "kind": "meme_api",
        "subreddit": "dogmemes",
        "count": 15,
        "minUps": 20,
        "region": "global",
        "lang": "en",
        "defaultCategory": "animalitos",
        "baseWeight": 82,
        "maxItems": 14,
    },
    {
        "id": "gaming",
        "name": "r/gaming",
        "site": "https://www.reddit.com/r/gaming/",
        "kind": "meme_api",
        "subreddit": "gaming",
        "count": 15,
        "minUps": 50,
        "region": "global",
        "lang": "en",
        "defaultCategory": "gamer",
        "baseWeight": 80,
        "maxItems": 14,
    },
    {
        "id": "pcmasterrace",
        "name": "r/pcmasterrace",
        "site": "https://www.reddit.com/r/pcmasterrace/",
        "kind": "meme_api",
        "subreddit": "pcmasterrace",
        "count": 15,
        "minUps": 30,
        "region": "global",
        "lang": "en",
        "defaultCategory": "gamer",
        "baseWeight": 78,
        "maxItems": 12,
    },
    {
        "id": "comics",
        "name": "r/comics",
        "site": "https://www.reddit.com/r/comics/",
        "kind": "meme_api",
        "subreddit": "comics",
        "count": 15,
        "minUps": 50,
        "region": "global",
        "lang": "en",
        "defaultCategory": "vinetas",
        "baseWeight": 82,
        "maxItems": 14,
    },
    {
        "id": "lemmy-memes",
        "name": "Lemmy c/memes",
        "site": "https://lemmy.world/c/memes",
        "kind": "lemmy",
        "community": "memes",
        "region": "global",
        "lang": "en",
        "defaultCategory": "dank",
        "baseWeight": 80,
        "maxItems": 16,
    },
    {
        "id": "lemmy-animals",
        "name": "Lemmy c/animals",
        "site": "https://lemmy.world/c/animals",
        "kind": "lemmy",
        "community": "animals",
        "region": "global",
        "lang": "en",
        "defaultCategory": "animalitos",
        "baseWeight": 78,
        "maxItems": 14,
    },
]

NOISE_RULES = [
    (
        "Gurús / Sermones",
        [
            r"\bgur[uú]s?\b",
            r"\bautoayuda\b",
            r"estoicism",
            r"\bstoic(?:ism)?\b",
            r"\bmindset\b",
            r"\bcoach de vida\b",
            r"\blife coach\b",
            r"\bdesarrollo personal\b",
            r"mentalidad de tibur[oó]n",
            r"motivaci[oó]n diaria",
            r"frases de vida",
            r"reflexi[oó]n del d[ií]a",
            r"lecci[oó]n de vida",
            r"\bgrindset\b",
            r"\balpha male\b",
            r"self[- ]?improvement",
            r"hustle culture",
        ],
    ),
    (
        "Sad / Depresión / Soledad",
        [
            r"\bsad\b",
            r"\bsadposting\b",
            r"depresi[oó]n",
            r"\bdepression\b",
            r"deprimid",
            r"\bsoledad\b",
            r"\bloneliness\b",
            r"\blonely\b",
            r"suicid",
            r"\bansiedad\b",
            r"\banxiety\b",
            r"coraz[oó]n roto",
            r"\bheartbreak\b",
            r"\bdesamor\b",
            r"nadie me quiere",
            r"llorando solo",
        ],
    ),
    (
        "NSFW / Hipersexualizado",
        [
            r"\bonlyfans\b",
            r"\bfansly\b",
            r"\bnsfw\b",
            r"\bporno?\b",
            r"\bhentai\b",
            r"\brule ?34\b",
            r"er[oó]tic",
            r"desnud",
            r"\bnudes?\b",
            r"\bpack filtrado\b",
            r"\bmilf\b",
            r"\bahegao\b",
            r"thirst trap",
            r"bikini try[- ]?on",
            r"\bsoftcore\b",
            r"\bhorny\b",
        ],
    ),
    (
        "Basura IA (AI Slop)",
        [
            r"\bai slop\b",
            r"\bai[- ]generated\b",
            r"\bmidjourney\b",
            r"\bstable diffusion\b",
            r"\bdall-?e\b",
            r"\bsora\b",
            r"\bhecho con ia\b",
            r"\bgenerado por ia\b",
            r"\bai art\b",
        ],
    ),
    (
        "Política / Spam",
        [
            r"\bsponsored\b",
            r"\bpromoted\b",
            r"\blink in bio\b",
            r"\bfollow my ig\b",
            r"\bcheck out my channel\b",
            r"\bsubscribe to my\b",
            r"\btrump\b",
            r"\bbiden\b",
            r"\bisrael\b",
            r"\bgaza\b",
            r"\bukraine war\b",
            r"\bpol[ií]tica\b",
            r"\bdiputad[oa]s?\b",
            r"\bsenador(?:es|a|as)?\b",
            r"\belecciones\b",
            r"\bcandidat[oa]s?\b",
            r"\bfar[aá]ndula\b",
            r"\bgran hermano\b",
            r"\breality\b",
        ],
    ),
]

COMPILED_NOISE_RULES = [
    (group, [re.compile(pat, re.IGNORECASE) for pat in patterns])
    for group, patterns in NOISE_RULES
]

GENERIC_REDDIT_TITLES = {
    "me_irl",
    "me irl",
    "meow_irl",
    "meow irl",
    "yo_ctm",
    "yo ctm",
    "title",
    "an interesting title",
    "titulo",
    "título",
    ".",
    "-",
    "...",
    "meme",
    "memes",
    "xd",
    "xddd",
    "lol",
    "lmao",
}

JDF_IGNORED_URL_FRAGMENTS = (
    "wp-content/themes",
    "tumblr_mfi96ypqe31qmmxb9o1",
    "diseño-sin-título40",
    "diseno-sin-titulo40",
    "iconfinder",
    "gravatar",
    "scorecardresearch",
    "brillito_oe_zi_20",
    "autor-thumb",
    "whatsapp-128",
    "facebook.com",
)

JDF_EXCLUDED_TAGS = {"#sad", "sad", "goth", "nsfw", "ebn", "#nsfw"}

JDF_CATEGORY_MAP = {
    "#chilensis": "chilensis",
    "chilensis": "chilensis",
    "#dankmemes": "dank",
    "dankmemes": "dank",
    "#otacos": "dank",
    "otacos": "dank",
    "#curseadaswtf": "curseadas",
    "curseadas": "curseadas",
    "#animalitosbb": "animalitos",
    "animalitosbb": "animalitos",
    "#losinson": "simpsons",
    "sinsons": "simpsons",
    "#memesprogamer": "gamer",
    "videojuegos": "gamer",
    "#sacasdechucha": "clips",
    "sacasdechucha": "clips",
    "#normie": "chilensis",
    "normie": "chilensis",
    "happyviernes": "chilensis",
}

VALID_IMAGE_EXTS = (".jpg", ".jpeg", ".png", ".webp", ".gif")
VALID_VIDEO_EXTS = (".mp4", ".webm")

REGION_PRIORITY = {"chile": 30, "latam": 20, "es": 20, "global": 10}


def http_get(url, timeout=9):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json,text/html,application/xml,application/rss+xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "es-CL,es;q=0.9,en;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def canonicalize_media_url(url):
    if not url:
        return ""
    url = html.unescape(url.strip())
    if url.startswith("//"):
        url = "https:" + url
    parsed = urllib.parse.urlsplit(url)
    scheme = (parsed.scheme or "https").lower()
    netloc = parsed.netloc.lower()
    path = parsed.path
    # Keep path clean without query/fragment noise (e.g. ?cb=...)
    return urllib.parse.urlunsplit((scheme, netloc, path, "", ""))


def clean_display_url(url):
    if not url:
        return ""
    url = html.unescape(url.strip())
    if url.startswith("//"):
        url = "https:" + url
    return url


def infer_media_type(url, explicit=None):
    if explicit in ("image", "gif", "video"):
        return explicit
    path = urllib.parse.urlsplit(url).path.lower()
    if any(path.endswith(ext) for ext in VALID_VIDEO_EXTS):
        return "video"
    if path.endswith(".gif"):
        return "gif"
    if any(path.endswith(ext) for ext in VALID_IMAGE_EXTS):
        return "image"
    return None


def is_valid_visual_url(url, allow_video=False):
    if not url or not url.startswith("http"):
        return False
    lower = url.lower()
    if "reddit.com/gallery/" in lower or "/gallery/" in lower:
        return False
    path = urllib.parse.urlsplit(lower).path
    if any(path.endswith(ext) for ext in VALID_IMAGE_EXTS):
        return True
    if allow_video and any(path.endswith(ext) for ext in VALID_VIDEO_EXTS):
        return True
    return False


def make_item_id(source_id, canonical_url):
    digest = hashlib.sha1(canonical_url.encode("utf-8")).hexdigest()[:10]
    return f"{source_id}-{digest}"


def parse_rfc_or_iso_date(raw_date):
    if not raw_date:
        return None
    raw_date = raw_date.strip()
    try:
        dt = parsedate_to_datetime(raw_date)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    try:
        cleaned = raw_date.replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        return None


def clean_title(raw_title, is_reddit=False):
    if not raw_title:
        return ""
    t = html.unescape(re.sub(r"<[^>]+>", " ", str(raw_title)))
    t = re.sub(r"\s+", " ", t).strip()
    if not t:
        return ""
    if is_reddit and t.lower() in GENERIC_REDDIT_TITLES:
        return ""
    if len(t) > 180:
        t = t[:177].rstrip() + "..."
    return t


def check_noise(title="", tags=None, url=""):
    tags_list = tags or []
    blob = " ".join([title or "", " ".join(str(t) for t in tags_list), url or ""]).strip()
    if not blob:
        return False, None, None
    for group, patterns in COMPILED_NOISE_RULES:
        for pat in patterns:
            m = pat.search(blob)
            if m:
                return True, f"{group}: {m.group(0)}", group
    return False, None, None


def extract_jdf_slug_date(permalink):
    m = re.search(r"/(\d{2})(\d{2})(\d{4})\d*-\d+/?$", permalink)
    if not m:
        return None
    day, month, year = int(m.group(1)), int(m.group(2)), int(m.group(3))
    try:
        dt = datetime(year, month, day, 12, 0, 0, tzinfo=timezone.utc)
        return dt.isoformat()
    except ValueError:
        return None


def fetch_jaidefinichon(src):
    items = []
    feed_meta = {}

    feed_urls = [("home", "https://jaidefinichon.com/feed/")] + [
        (slug, f"https://jaidefinichon.com/categoria/{slug}/feed/")
        for slug in (
            "chilensis",
            "dankmemes",
            "curseadas",
            "animalitosbb",
            "sinsons",
            "videojuegos",
            "sacasdechucha",
            "otacos",
            "normie",
        )
    ]

    def fetch_rss_meta(pair):
        slug, url = pair
        out = []
        try:
            raw = http_get(url, timeout=9)
            root = ET.fromstring(raw)
            for item in root.findall(".//item"):
                link = (item.findtext("link") or "").strip()
                if not link:
                    continue
                cats = [
                    (c.text or "").strip()
                    for c in item.findall("category")
                    if (c.text or "").strip()
                ]
                if slug != "home" and slug not in [c.lower() for c in cats]:
                    cats.append(slug)
                pub = parse_rfc_or_iso_date(item.findtext("pubDate"))
                title = (item.findtext("title") or "").strip()
                out.append((link, cats, pub, title))
        except Exception:
            pass
        return out

    with ThreadPoolExecutor(max_workers=6) as pool:
        for batch in pool.map(fetch_rss_meta, feed_urls):
            for link, cats, pub, title in batch:
                norm_link = link.rstrip("/") + "/"
                existing = feed_meta.get(norm_link)
                if not existing:
                    feed_meta[norm_link] = {"cats": list(cats), "pub": pub, "title": title}
                else:
                    for c in cats:
                        if c not in existing["cats"]:
                            existing["cats"].append(c)
                    if not existing["pub"] and pub:
                        existing["pub"] = pub

    page_urls = ["https://jaidefinichon.com/"] + [
        f"https://jaidefinichon.com/page/{p}/" for p in range(2, 6)
    ]

    def fetch_page_html(url):
        try:
            return http_get(url, timeout=10).decode("utf-8", errors="replace")
        except Exception:
            return ""

    with ThreadPoolExecutor(max_workers=5) as pool:
        pages_html = list(pool.map(fetch_page_html, page_urls))

    seen_links = set()
    now_iso = datetime.now(timezone.utc).isoformat()

    for page_html in pages_html:
        if not page_html:
            continue
        parts = page_html.split('class="post_comments_counter"')
        for i in range(1, len(parts)):
            prev_chunk = parts[i - 1][-1500:]
            next_chunk = parts[i][:2400]

            # Permalink del post dentro del bloque post_comments_counter
            link_match = re.search(
                r'<a[^>]+href=["\'](https://jaidefinichon\.com/[0-9a-zA-Z_-]+/?)["\']',
                next_chunk[:350],
            )
            if not link_match:
                continue
            permalink = link_match.group(1).rstrip("/") + "/"
            if permalink in seen_links:
                continue
            seen_links.add(permalink)

            # Restringir extracción de medios al cuerpo del post actual (antes de </article> o del siguiente post)
            body_end = len(next_chunk)
            for stop_marker in ("<div class=\"post_share", "</article>", "class=\"post-meta", "class=\"autor_post"):
                idx = next_chunk.find(stop_marker, 100)
                if idx != -1 and idx < body_end:
                    body_end = idx
            post_body = next_chunk[:body_end]

            # Prioridad 1: video/mp4 o source dentro del cuerpo
            media_url = None
            video_url = None
            media_type = None

            vid_match = re.search(
                r'<(?:video|source)[^>]+src=["\']([^"\']+\.(?:mp4|webm)[^"\']*)["\']',
                post_body,
                re.IGNORECASE,
            )
            if vid_match:
                cand = clean_display_url(vid_match.group(1))
                if not any(bad in cand.lower() for bad in JDF_IGNORED_URL_FRAGMENTS):
                    video_url = cand
                    media_type = "video"

            # Prioridad 2: imagen dentro de <div class="image_post"> o <div class="post_gif">
            img_block_match = re.search(
                r'<div[^>]+class=["\'][^"\']*(?:image_post|post_gif|gif_post)[^"\']*["\'][^>]*>(.*?)</div>',
                post_body,
                re.DOTALL | re.IGNORECASE,
            )
            search_area = img_block_match.group(1) if img_block_match else post_body
            for img_src in re.findall(
                r'<img[^>]+(?:src|data-src)=["\']([^"\']+)["\']',
                search_area,
                re.IGNORECASE,
            ):
                cand = clean_display_url(img_src)
                low = cand.lower()
                if any(bad in low for bad in JDF_IGNORED_URL_FRAGMENTS):
                    continue
                if "wp-content/uploads/" in low or (
                    ("tumblr.com" in low or ".gif" in low)
                    and is_valid_visual_url(cand, allow_video=False)
                ):
                    if is_valid_visual_url(cand, allow_video=False):
                        media_url = cand
                        if not media_type:
                            media_type = "gif" if ".gif" in low else "image"
                        break

            if not media_url and not video_url:
                continue

            # Categorías y tags desde RSS map o bloque HTML
            meta = feed_meta.get(permalink, {})
            raw_cats = list(meta.get("cats", []))
            for cslug in re.findall(r"/categoria/([^/\"'<>]+)", prev_chunk + " " + post_body):
                if cslug not in raw_cats:
                    raw_cats.append(cslug)

            lower_tags = {c.lower().strip() for c in raw_cats}
            if lower_tags & JDF_EXCLUDED_TAGS:
                continue

            mapped_cat = "chilensis"
            for tag in raw_cats:
                tlow = tag.lower().strip()
                if tlow in JDF_CATEGORY_MAP:
                    mapped_cat = JDF_CATEGORY_MAP[tlow]
                    break
            if media_type == "video":
                mapped_cat = "clips"

            slug = permalink.rstrip("/").split("/")[-1]
            raw_title = meta.get("title") or slug
            if re.match(r"^\d{6,}-\d+$", slug) and (not meta.get("title") or meta.get("title") == slug):
                title = ""
            elif re.match(r"^\d{6,}-\d+$", raw_title):
                title = ""
            else:
                title = clean_title(raw_title)

            pub_at = meta.get("pub") or extract_jdf_slug_date(permalink) or now_iso
            clean_tags = [
                c.lstrip("#")
                for c in raw_cats
                if c.lower() not in ("home", "sin categoría", "uncategorized")
            ]

            primary_media = video_url or media_url
            canonical_url = canonicalize_media_url(primary_media)
            items.append(
                {
                    "id": make_item_id(src["id"], canonical_url),
                    "title": title,
                    "mediaType": media_type or "image",
                    "mediaUrl": media_url or video_url,
                    "videoUrl": video_url,
                    "hasAudio": True if video_url else False,
                    "canonicalMediaUrl": canonical_url,
                    "postUrl": permalink,
                    "sourceId": src["id"],
                    "sourceName": src["name"],
                    "sourceSite": src["site"],
                    "region": src["region"],
                    "lang": src["lang"],
                    "category": mapped_cat,
                    "tags": clean_tags[:4],
                    "publishedAt": pub_at,
                    "hasNativeTimestamp": bool(meta.get("pub") or extract_jdf_slug_date(permalink)),
                    "baseWeight": src["baseWeight"],
                }
            )
            if len(items) >= src["maxItems"]:
                break
        if len(items) >= src["maxItems"]:
            break
    return items


def fetch_meme_api(src):
    sub = src["subreddit"]
    count = src.get("count", 20)
    min_ups = src.get("minUps", 10)
    url = f"https://meme-api.com/gimme/{urllib.parse.quote(sub)}/{count}"
    raw = http_get(url, timeout=9)
    data = json.loads(raw.decode("utf-8", errors="replace"))
    items = []
    for m in data.get("memes", []):
        if m.get("nsfw") or m.get("spoiler"):
            continue
        ups = m.get("ups") or 0
        if ups < min_ups:
            continue
        media_url = clean_display_url(m.get("url") or "")
        if not is_valid_visual_url(media_url, allow_video=False):
            continue
        media_type = infer_media_type(media_url)
        if not media_type:
            continue
        canonical_url = canonicalize_media_url(media_url)
        title = clean_title(m.get("title") or "", is_reddit=True)
        post_link = clean_display_url(m.get("postLink") or src["site"])
        items.append(
            {
                "id": make_item_id(src["id"], canonical_url),
                "title": title,
                "mediaType": media_type,
                "mediaUrl": media_url,
                "videoUrl": None,
                "hasAudio": False,
                "canonicalMediaUrl": canonical_url,
                "postUrl": post_link,
                "sourceId": src["id"],
                "sourceName": src["name"],
                "sourceSite": src["site"],
                "region": src["region"],
                "lang": src["lang"],
                "category": src["defaultCategory"],
                "tags": [sub],
                "publishedAt": None,
                "hasNativeTimestamp": False,
                "baseWeight": src["baseWeight"],
                "ups": ups,
            }
        )
        if len(items) >= src["maxItems"]:
            break
    return items


def fetch_memondo_rss(src):
    raw = http_get(src["url"], timeout=9)
    root = ET.fromstring(raw)
    items = []
    for node in root.findall(".//item"):
        title = clean_title(node.findtext("title") or "")
        link = clean_display_url(node.findtext("link") or src["site"])
        pub_at = parse_rfc_or_iso_date(node.findtext("pubDate"))
        desc = node.findtext("description") or ""
        img_match = re.search(r'<img[^>]+src=["\']([^"\']+)["\']', desc, re.IGNORECASE)
        if not img_match:
            continue
        media_url = clean_display_url(img_match.group(1))
        if not is_valid_visual_url(media_url, allow_video=False):
            continue
        media_type = infer_media_type(media_url)
        if not media_type:
            continue
        canonical_url = canonicalize_media_url(media_url)
        items.append(
            {
                "id": make_item_id(src["id"], canonical_url),
                "title": title,
                "mediaType": media_type,
                "mediaUrl": media_url,
                "videoUrl": None,
                "hasAudio": False,
                "canonicalMediaUrl": canonical_url,
                "postUrl": link,
                "sourceId": src["id"],
                "sourceName": src["name"],
                "sourceSite": src["site"],
                "region": src["region"],
                "lang": src["lang"],
                "category": src["defaultCategory"],
                "tags": [src["name"]],
                "publishedAt": pub_at,
                "hasNativeTimestamp": bool(pub_at),
                "baseWeight": src["baseWeight"],
            }
        )
        if len(items) >= src["maxItems"]:
            break
    return items


def fetch_9gag(src):
    group = src["group"]
    base_url = f"https://9gag.com/v1/group-posts/group/{group}/type/hot"
    pages = []

    raw1 = http_get(base_url, timeout=9)
    data1 = json.loads(raw1.decode("utf-8", errors="replace")).get("data", {})
    pages.extend(data1.get("posts", []))

    next_cursor = data1.get("nextCursor")
    if next_cursor:
        try:
            raw2 = http_get(f"{base_url}?{next_cursor}", timeout=9)
            data2 = json.loads(raw2.decode("utf-8", errors="replace")).get("data", {})
            pages.extend(data2.get("posts", []))
        except Exception:
            pass

    items = []
    seen_ids = set()
    for p in pages:
        if p.get("nsfw") or p.get("promoted"):
            continue
        ptype = p.get("type")
        if ptype not in ("Photo", "Animated"):
            continue

        images = p.get("images") or {}
        poster_url = clean_display_url(
            (images.get("image700") or {}).get("url")
            or (images.get("image460") or {}).get("url")
            or ""
        )
        video_info = images.get("image460sv") or {}
        video_url = clean_display_url(video_info.get("url") or "")

        if ptype == "Animated":
            if not is_valid_visual_url(video_url, allow_video=True):
                continue
            media_type = "video"
            primary_url = video_url
            has_audio = bool(video_info.get("hasAudio"))
        else:
            if not is_valid_visual_url(poster_url, allow_video=False):
                continue
            media_type = infer_media_type(poster_url) or "image"
            primary_url = poster_url
            video_url = None
            has_audio = False

        canonical_url = canonicalize_media_url(primary_url)
        item_id = make_item_id(src["id"], canonical_url)
        if item_id in seen_ids:
            continue
        seen_ids.add(item_id)

        ts = p.get("creationTs")
        pub_at = None
        if isinstance(ts, (int, float)) and ts > 0:
            # Clamp slightly anomalous future timestamps to current time
            now_ts = datetime.now(timezone.utc).timestamp()
            safe_ts = min(float(ts), now_ts)
            pub_at = datetime.fromtimestamp(safe_ts, tz=timezone.utc).isoformat()

        title = clean_title(p.get("title") or "")
        post_url = clean_display_url(p.get("url") or src["site"])
        if post_url.startswith("http://9gag.com"):
            post_url = "https://" + post_url[len("http://"):]
        tags = [
            t.get("key")
            for t in (p.get("tags") or [])
            if isinstance(t, dict) and t.get("key")
        ]

        items.append(
            {
                "id": item_id,
                "title": title,
                "mediaType": media_type,
                "mediaUrl": poster_url or primary_url,
                "videoUrl": video_url,
                "hasAudio": has_audio,
                "canonicalMediaUrl": canonical_url,
                "postUrl": post_url,
                "sourceId": src["id"],
                "sourceName": src["name"],
                "sourceSite": src["site"],
                "region": src["region"],
                "lang": src["lang"],
                "category": "clips" if media_type == "video" else src["defaultCategory"],
                "tags": tags[:4],
                "publishedAt": pub_at,
                "hasNativeTimestamp": bool(pub_at),
                "baseWeight": src["baseWeight"],
            }
        )
        if len(items) >= src["maxItems"]:
            break
    return items


def fetch_lemmy(src):
    comm = src["community"]
    url = f"https://lemmy.world/api/v3/post/list?community_name={comm}&sort=Hot&limit=25"
    raw = http_get(url, timeout=9)
    data = json.loads(raw.decode("utf-8", errors="replace"))
    items = []
    for entry in data.get("posts", []):
        post = entry.get("post") or {}
        if post.get("nsfw") or post.get("deleted") or post.get("removed"):
            continue
        media_url = clean_display_url(post.get("url") or "")
        if not is_valid_visual_url(media_url, allow_video=False):
            continue
        media_type = infer_media_type(media_url)
        if not media_type:
            continue
        canonical_url = canonicalize_media_url(media_url)
        pub_at = parse_rfc_or_iso_date(post.get("published"))
        title = clean_title(post.get("name") or "")
        post_url = clean_display_url(post.get("ap_id") or src["site"])
        items.append(
            {
                "id": make_item_id(src["id"], canonical_url),
                "title": title,
                "mediaType": media_type,
                "mediaUrl": media_url,
                "videoUrl": None,
                "hasAudio": False,
                "canonicalMediaUrl": canonical_url,
                "postUrl": post_url,
                "sourceId": src["id"],
                "sourceName": src["name"],
                "sourceSite": src["site"],
                "region": src["region"],
                "lang": src["lang"],
                "category": src["defaultCategory"],
                "tags": [f"c/{comm}"],
                "publishedAt": pub_at,
                "hasNativeTimestamp": bool(pub_at),
                "baseWeight": src["baseWeight"],
            }
        )
        if len(items) >= src["maxItems"]:
            break
    return items


def fetch_source(src):
    kind = src["kind"]
    try:
        if kind == "jaidefinichon":
            raw_items = fetch_jaidefinichon(src)
        elif kind == "meme_api":
            raw_items = fetch_meme_api(src)
        elif kind == "memondo_rss":
            raw_items = fetch_memondo_rss(src)
        elif kind == "9gag":
            raw_items = fetch_9gag(src)
        elif kind == "lemmy":
            raw_items = fetch_lemmy(src)
        else:
            raw_items = []
        return src, raw_items, None
    except Exception as exc:
        return src, [], str(exc)


def load_existing_archive():
    if not os.path.exists(ARCHIVE_PATH):
        return []
    try:
        with open(ARCHIVE_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict):
            return data.get("items", [])
        if isinstance(data, list):
            return data
    except Exception as exc:
        print(f"[WARN] No se pudo leer humor-archive.json: {exc}")
    return []


def balance_source_diversity(items, max_consecutive=1, max_category_consecutive=2):
    pool = list(items)
    ordered = []
    while pool:
        recent_sources = {prev["sourceId"] for prev in ordered[-5:]}
        last_src = ordered[-1]["sourceId"] if ordered else None
        src_streak = 0
        for prev in reversed(ordered):
            if prev["sourceId"] == last_src:
                src_streak += 1
            else:
                break

        last_cat = ordered[-1]["category"] if ordered else None
        cat_streak = 0
        for prev in reversed(ordered):
            if prev["category"] == last_cat:
                cat_streak += 1
            else:
                break

        need_alt_src = last_src is not None and src_streak >= max_consecutive
        need_alt_cat = last_cat is not None and cat_streak >= max_category_consecutive

        chosen_idx = None
        # Preferir una fuente que no haya salido en los últimos 5 ítems ni repita categoría
        for idx in range(min(len(pool), 200)):
            cand = pool[idx]
            fresh_src = cand["sourceId"] not in recent_sources
            cat_ok = (not need_alt_cat) or (cand["category"] != last_cat)
            if fresh_src and cat_ok:
                chosen_idx = idx
                break

        if chosen_idx is None and (need_alt_src or need_alt_cat):
            for idx in range(min(len(pool), 200)):
                cand = pool[idx]
                src_ok = (not need_alt_src) or (cand["sourceId"] != last_src)
                cat_ok = (not need_alt_cat) or (cand["category"] != last_cat)
                if src_ok and cat_ok:
                    chosen_idx = idx
                    break
            if chosen_idx is None and need_alt_src:
                for idx in range(min(len(pool), 200)):
                    if pool[idx]["sourceId"] != last_src:
                        chosen_idx = idx
                        break

        if chosen_idx is None:
            chosen_idx = 0
        ordered.append(pool.pop(chosen_idx))
    return ordered


def parse_dt_safe(iso_str, fallback):
    if not iso_str:
        return fallback
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return fallback


def sort_key_for_item(item, now_dt):
    pub_dt = parse_dt_safe(item.get("publishedAt"), now_dt)
    age_hours = max(0.0, (now_dt - pub_dt).total_seconds() / 3600.0)
    freshness_bucket = int(age_hours // 24)  # Buckets diarios para mezclar bien Jaidefinichon + medios vivos
    reg_prio = REGION_PRIORITY.get(item.get("region", "global"), 10)
    weight = item.get("baseWeight", 80)
    return (freshness_bucket, -(reg_prio * 2 + weight), -pub_dt.timestamp())


def main():
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    print(f"=== [Pulso Humor] Iniciando recolección ({now_iso}) ===")

    archive_items = load_existing_archive()
    archive_by_id = {}
    archive_by_media = {}
    for arch in archive_items:
        aid = arch.get("id")
        cmedia = arch.get("canonicalMediaUrl")
        if aid:
            archive_by_id[aid] = arch
        if cmedia:
            archive_by_media[cmedia] = arch

    with ThreadPoolExecutor(max_workers=12) as pool:
        results = list(pool.map(fetch_source, HUMOR_SOURCES))

    source_stats = []
    blocked_examples = []
    total_blocked = 0
    fresh_candidates = []

    for src, raw_items, err in results:
        if err:
            print(f"[WARN] {src['name']:22s}: ERROR {err}")
            source_stats.append(
                {
                    "id": src["id"],
                    "name": src["name"],
                    "site": src["site"],
                    "region": src["region"],
                    "lang": src["lang"],
                    "defaultCategory": src["defaultCategory"],
                    "status": "error",
                    "error": err[:160],
                    "count": 0,
                    "blocked": 0,
                }
            )
            continue

        kept = 0
        src_blocked = 0
        for idx, item in enumerate(raw_items):
            is_noise, reason, group = check_noise(
                item.get("title", ""), item.get("tags", []), item.get("postUrl", "")
            )
            if is_noise:
                total_blocked += 1
                src_blocked += 1
                if len(blocked_examples) < 25:
                    blocked_examples.append(
                        {
                            "title": item.get("title") or "(sin título)",
                            "source": src["name"],
                            "reason": reason,
                            "group": group,
                        }
                    )
                continue

            # Preservar firstSeenAt honesto si ya existía en el archivo
            prev = archive_by_id.get(item["id"]) or archive_by_media.get(
                item["canonicalMediaUrl"]
            )
            if prev and prev.get("firstSeenAt"):
                item["firstSeenAt"] = prev["firstSeenAt"]
            else:
                # Pequeño escalonamiento por orden de llegada en primera captura
                seed_dt = now_dt - timedelta(seconds=idx * 45)
                item["firstSeenAt"] = seed_dt.isoformat()

            if not item.get("publishedAt"):
                item["publishedAt"] = item["firstSeenAt"]
            else:
                pub_dt = parse_dt_safe(item["publishedAt"], now_dt)
                if pub_dt > now_dt:
                    item["publishedAt"] = now_iso

            item.pop("ups", None)
            item.pop("hasNativeTimestamp", None)
            fresh_candidates.append(item)
            kept += 1

        print(
            f"[OK]   {src['name']:22s}: {kept:2d} items válidos ({src_blocked} bloqueados)"
        )
        source_stats.append(
            {
                "id": src["id"],
                "name": src["name"],
                "site": src["site"],
                "region": src["region"],
                "lang": src["lang"],
                "defaultCategory": src["defaultCategory"],
                "status": "ok" if kept > 0 else "empty",
                "count": kept,
                "blocked": src_blocked,
            }
        )

    # Fusionar ítems frescos + archivo existente (< MAX_ARCHIVE_AGE_DAYS)
    merged_by_media = {}
    seen_ids = set()

    def try_add(item, max_age_days):
        cmedia = item.get("canonicalMediaUrl") or canonicalize_media_url(
            item.get("videoUrl") or item.get("mediaUrl") or ""
        )
        if not cmedia:
            return False
        if cmedia in merged_by_media or item.get("id") in seen_ids:
            return False
        is_noise, _, _ = check_noise(
            item.get("title", ""), item.get("tags", []), item.get("postUrl", "")
        )
        if is_noise:
            return False
        pub_dt = parse_dt_safe(
            item.get("publishedAt") or item.get("firstSeenAt"), now_dt
        )
        age_days = (now_dt - pub_dt).total_seconds() / 86400.0
        if age_days > max_age_days:
            return False
        item["canonicalMediaUrl"] = cmedia
        if not item.get("firstSeenAt"):
            item["firstSeenAt"] = item.get("publishedAt") or now_iso
        if not item.get("publishedAt"):
            item["publishedAt"] = item["firstSeenAt"]
        merged_by_media[cmedia] = item
        seen_ids.add(item["id"])
        return True

    for it in fresh_candidates:
        try_add(it, MAX_ARCHIVE_AGE_DAYS)
    for arch in archive_items:
        try_add(arch, MAX_ARCHIVE_AGE_DAYS)

    all_archive_list = list(merged_by_media.values())
    all_archive_list.sort(
        key=lambda x: parse_dt_safe(
            x.get("publishedAt") or x.get("firstSeenAt"), now_dt
        ),
        reverse=True,
    )
    all_archive_list = all_archive_list[:MAX_ARCHIVE_ITEMS]

    # Seleccionar candidatos para el feed activo (<= MAX_FEED_AGE_DAYS)
    feed_candidates = []
    for it in all_archive_list:
        pub_dt = parse_dt_safe(it.get("publishedAt") or it.get("firstSeenAt"), now_dt)
        if (now_dt - pub_dt).total_seconds() / 86400.0 <= MAX_FEED_AGE_DAYS:
            feed_candidates.append(it)

    feed_candidates.sort(key=lambda it: sort_key_for_item(it, now_dt))
    balanced_feed = balance_source_diversity(
        feed_candidates, max_consecutive=1, max_category_consecutive=2
    )[:MAX_FEED_ITEMS]

    # Conteos de categorías para referencia
    category_counts = {}
    for it in balanced_feed:
        cat = it.get("category", "dank")
        category_counts[cat] = category_counts.get(cat, 0) + 1

    feed_payload = {
        "generatedAt": now_iso,
        "schemaVersion": 1,
        "totalItems": len(balanced_feed),
        "totalBlockedNoise": total_blocked,
        "blockedExamples": blocked_examples[:20],
        "categories": CATEGORY_LABELS,
        "categoryCounts": category_counts,
        "sources": [
            {
                "id": s["id"],
                "name": s["name"],
                "site": s["site"],
                "region": s["region"],
                "lang": s["lang"],
                "defaultCategory": s["defaultCategory"],
            }
            for s in HUMOR_SOURCES
        ],
        "sourceStats": source_stats,
        "items": balanced_feed,
    }

    archive_payload = {
        "generatedAt": now_iso,
        "schemaVersion": 1,
        "totalItems": len(all_archive_list),
        "items": all_archive_list,
    }

    os.makedirs(os.path.dirname(FEED_PATH), exist_ok=True)
    with open(FEED_PATH, "w", encoding="utf-8") as f:
        json.dump(feed_payload, f, ensure_ascii=False, separators=(",", ":"))
    with open(ARCHIVE_PATH, "w", encoding="utf-8") as f:
        json.dump(archive_payload, f, ensure_ascii=False, separators=(",", ":"))

    ok_sources = sum(1 for s in source_stats if s["status"] == "ok")
    feed_kb = os.path.getsize(FEED_PATH) / 1024.0
    arch_kb = os.path.getsize(ARCHIVE_PATH) / 1024.0
    print(
        f"\n[RESUMEN] {len(balanced_feed)} items en feed ({feed_kb:.1f} KB) | "
        f"{len(all_archive_list)} en archivo ({arch_kb:.1f} KB) | "
        f"{ok_sources}/{len(HUMOR_SOURCES)} fuentes activas | {total_blocked} filtrados por ruido"
    )


if __name__ == "__main__":
    main()
