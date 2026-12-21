#!/usr/bin/env python3
"""Merge only factual game metadata from a pinned, independently collected snapshot."""
import csv
import hashlib
import io
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from urllib.request import urlopen

REV = "ab86cd5be4bce45daf16d4207f064e7be5f8788f"
SOURCE = f"https://github.com/StadynR/metacritic-reviews-dataset/blob/{REV}/metacritic_dataset_raw.csv"
RAW = f"https://raw.githubusercontent.com/StadynR/metacritic-reviews-dataset/{REV}/metacritic_dataset_raw.csv"
DIGEST = "f37e367743f160e60912ef6039c5621ed178ac4f9c790d1a07f81d156a88aa97"
YEAR = re.compile(r"\s*\(\d{4}\)$")

def words(value):
    value = unicodedata.normalize("NFKD", YEAR.sub("", value).casefold().replace("™","").replace("®","").replace("&"," and "))
    return re.findall(r"[a-z0-9]+", "".join(ch for ch in value if not unicodedata.combining(ch)))

def normal(value):
    return "".join(words(value))

def article_key(value):
    words_ = [w for w in words(value) if w not in {"a","an","the"}]
    key = "".join(words_)
    return key if len(key) >= 10 and len(words_) >= 2 else ""

def parse_year(text):
    try:
        return date.fromisoformat(text).year
    except (ValueError,TypeError):
        return None

def band(score):
    return f"{score//10*10}–{score//10*10+9}" if score < 90 else "90–100"

def merge(catalog, payload):
    if hashlib.sha256(payload).hexdigest() != DIGEST:
        raise ValueError("Metacritic snapshot checksum mismatch")
    old = catalog["games"]
    original = {normal(value) for g in old for value in (g["title"],g["slug"])}
    aliases = defaultdict(dict)
    for game in old:
        key = article_key(game["title"])
        if key and game.get("year"):
            aliases[(key,game["year"])][game["slug"]] = game
    groups = defaultdict(list)
    for row in csv.DictReader(io.StringIO(payload.decode("utf-8-sig"), newline="")):
        try:
            score = int(float(row["metascore"]))
        except (ValueError,TypeError):
            continue
        key = normal(row["name"])
        if key and 60 <= score <= 100:
            groups[key].append((score,row))
    counts = Counter()
    bands = defaultdict(Counter)
    additions = []
    audit = []
    slugs = {g["slug"] for g in old}
    for key, rows in groups.items():
        score,best = min(rows,key=lambda x:(-x[0],x[1]["release_date"] or "9999",x[1]["platform"],x[1]["name"]))
        title = best["name"].strip()
        b = band(score)
        if key in original:
            counts["existing"]+=1
            bands[b]["existing"]+=1
            continue
        counts["candidates"]+=1
        bands[b]["candidates"]+=1
        years = {y for _,row in rows if (y:=parse_year(row["release_date"]))}
        article = article_key(title)
        same = {slug for y in years for slug in aliases.get((article,y),{})} if article else set()
        if len(same) == 1:
            counts["alternateTitles"]+=1
            bands[b]["alternateTitles"]+=1
            audit.append({"title":title,"existingSlug":next(iter(same)),"score":score})
            continue
        if len(same)>1:
            counts["needsReview"]+=1
            bands[b]["needsReview"]+=1
            audit.append({"title":title,"possibleSlugs":sorted(same),"score":score})
            continue
        digest = hashlib.sha256(key.encode()).hexdigest()[:12]
        slug = f"mc-snapshot-{'-'.join(words(title))[:126].strip('-')}-{digest}"
        if slug in slugs:
            raise ValueError(f"Duplicate import slug: {slug}")
        slugs.add(slug)
        def tags(field):
            return sorted({row[field].strip() for _,row in rows if row[field] and row[field].strip().lower() not in ("nan","tbd","unknown","-")})
        additions.append(dict(slug=slug,title=title,year=min(years,default=None),score=score,
            platforms=tags("platform"),genres=tags("genre"),scorePlatform=best["platform"].strip(),
            scoreSource="Metacritic snapshot (StadynR)",scoreSourceUrl=SOURCE,mcUrl=None,
            image="fallback.svg",main=None,extra=None,full=None,hltb=None,match=None,samples="",timeSources={}))
        counts["added"]+=1
        bands[b]["added"]+=1
    additions.sort(key=lambda g:(-g["score"],g["title"].casefold(),g["slug"]))
    combined = sorted([*old,*additions], key=lambda g:(-g["score"],g.get("rank",10**9)))
    counts["needsReview"] += 0
    assert len(groups) == counts["existing"]+counts["candidates"]
    assert counts["candidates"] == counts["added"]+counts["alternateTitles"]+counts["needsReview"]
    assert len(combined) == len(slugs) == len(old)+counts["added"]
    # Preserve IDs and every original field except the recomputed catalogue rank.
    combined = [dict(g,rank=i) for i,g in enumerate(combined,1)]
    by_slug = {g["slug"]:g for g in combined}
    assert all({k:v for k,v in by_slug[g["slug"]].items() if k!="rank"} == {k:v for k,v in g.items() if k!="rank"} for g in old)
    assert all(a["main"] is None and a["image"]=="fallback.svg" for a in additions)
    stats = dict(counts,source=SOURCE,snapshotCommit=REV,snapshotDate="2025-10-17",snapshotTitles=len(groups),
                 originalCount=len(old),total=len(combined),byScore=dict(bands),review=audit)
    return dict(catalog,games=combined,updatedAt="2026-12-21",metacriticSnapshot={k:v for k,v in stats.items() if k!="review"}),stats

def main():
    target = Path(sys.argv[1])
    payload = Path(sys.argv[2]).read_bytes() if len(sys.argv)>2 else urlopen(RAW,timeout=45).read(8*1024*1024)
    expanded,stats = merge(json.loads(target.read_text(encoding="utf-8")),payload)
    target.write_text(json.dumps(expanded,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    target.with_name("metacritic-snapshot-summary.json").write_text(json.dumps(stats,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in stats.items() if k!="review"},ensure_ascii=False))

if __name__ == "__main__":
    main()
