#!/usr/bin/env python3
"""Refresh the public MustPlay overlays from IGDB against one pinned candidate.

Secrets are supplied by the invoking trusted CI, never sent to readers or written
to output. No user library data is read. Existing unmatched data is retained.
"""
import argparse
import datetime as dt
import gzip
import json
import os
import re
import time
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

RETRO = {"gb":{33}, "gbc":{22}, "nes":{18,51}, "snes":{19,58}, "md":{29}, "sms":{64}}
PLATFORMS = {"pc":6,"personalcomputer":6,"mac":14,"linux":3,"playstation":7,
 "playstation2":8,"playstation3":9,"playstation4":48,"playstation5":167,
 "xbox":11,"xbox360":12,"xboxone":49,"xboxseriesx":169,"nintendoswitch":130,
 "switch":130,"wii":5,"wiiu":41,"nintendo64":4,"dreamcast":23,"gamecube":21,
 "nintendogamecube":21,"gameboyadvance":24,"gameboycolor":22,"ds":20,
 "nintendods":20,"nintendo3ds":37,"3ds":37,"ios":39,"iosiphoneipad":39,
 "android":34,"psp":38,"playstationvita":46}
COVER = re.compile(r"[A-Za-z0-9_]{1,60}")
SHA = re.compile(r"[0-9a-f]{40}")
def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))
def encode(value):
    return (json.dumps(value,ensure_ascii=False,separators=(",",":"),sort_keys=True)+"\n").encode()
def key(s):
    s=re.sub(r'\s*\(\d{4}\)$','',str(s or '')).casefold().replace("™","").replace("®","").replace("&"," and ")
    return re.sub(r'[^a-z0-9]','', ''.join(ch for ch in unicodedata.normalize("NFKD",s) if not unicodedata.combining(ch)))
def year(t):
    return dt.datetime.fromtimestamp(t,dt.timezone.utc).year if type(t) is int else None
def rating(row, r, n):
    x,c=row.get(r),row.get(n)
    return [round(x,2),c] if type(x) in (float,int) and 0<=x<=100 and type(c) is int and c>0 else None
def rating_record(row):
    rec={"id":row["id"]}
    for raw,count,out in [("rating","rating_count","players"),("aggregated_rating","aggregated_rating_count","critics")]:
        v=rating(row,raw,count)
        if v: rec[out]=v
    return rec if len(rec)>1 else None
def valid_platform(row, platforms):
    return bool(set(row.get("platforms",[])) & platforms)
def fetch_json(url,data=None,headers=None):
    with urlopen(Request(url,data=data,headers=headers or {}),timeout=45) as r:
        raw=r.read(8_000_001)
    if len(raw)>8_000_000: raise ValueError("Upstream response too large")
    return json.loads(raw)
def fetch_rows(modern,retro):
    cid,secret=os.environ["IGDB_CLIENT_ID"],os.environ["IGDB_CLIENT_SECRET"]
    if not cid or not secret:raise ValueError("IGDB credentials not configured")
    token=fetch_json("https://id.twitch.tv/oauth2/token",urlencode({"client_id":cid,"client_secret":secret,"grant_type":"client_credentials"}).encode(),
        {"Content-Type":"application/x-www-form-urlencoded"})["access_token"]
    headers={"Client-ID":cid,"Authorization":"Bearer "+token,"Content-Type":"text/plain","Accept":"application/json"}
    def query(q):
        rows=fetch_json("https://api.igdb.com/v4/games",q.encode(),headers)
        if not isinstance(rows,list):raise ValueError("Unexpected IGDB response")
        time.sleep(.28)
        return rows
    fields="id,name,first_release_date,platforms,rating,rating_count,aggregated_rating,aggregated_rating_count"
    modern_keys={key(g["title"]) for g in modern}
    rows_by_title=defaultdict(list)
    last=0
    for _ in range(260):
        rows=query(f"fields {fields}; where id > {last} & (rating_count > 0 | aggregated_rating_count > 0); sort id asc; limit 500;")
        for r in rows:
            k=key(r.get("name"))
            if k in modern_keys and rating_record(r):rows_by_title[k].append(r)
        if len(rows)<500:break
        if type(rows[-1].get("id")) is not int or rows[-1]["id"]<=last:raise ValueError("IGDB pagination did not advance")
        last=rows[-1]["id"]
    else: raise ValueError("IGDB pagination cap exceeded")
    ids=sorted({g["id"] for g in retro if type(g["id"]) is int and g["id"]>0})
    retro_rows={}
    for i in range(0,len(ids),180):
        batch=",".join(str(x) for x in ids[i:i+180])
        for r in query(f"fields {fields},cover.image_id,genres.name; where id = ({batch}); limit 180;"):
            if r.get("id") in ids:retro_rows[r["id"]]=r
    return rows_by_title,retro_rows
def construct_overlays(modern,retro,snapshot,prior_tags,prior_covers,rows_by_title,retro_rows,date,sha):
    # Retain exact old catalog identities and unmatched overlay rows, including
    # entries not currently in the candidate. A newer ambiguous match must not
    # silently reassign an old IGDB ID or a user-library key.
    old=snapshot["igdb"]
    maps={k:dict(old[k]) for k in ("modern","retro")}
    genre=dict(prior_tags)
    covers=dict(prior_covers)
    counts={"modernRated":0,"retroRated":0,"retroGenres":0,"retroCovers":0,"conflicts":0}
    modern_ids={g["slug"] for g in modern}
    retro_ids={f"{g['id']}:{g['platform']}" for g in retro}
    if len(modern_ids)!=len(modern) or len(retro_ids)!=len(retro):
        raise ValueError("Duplicate candidate identity")
    for g in modern:
        slug=g["slug"]; y=g.get("year")
        targets={PLATFORMS[k] for x in g.get("platforms",[]) if (k:=key(x)) in PLATFORMS}
        if type(y) is not int or not targets:continue
        exact=[r for r in rows_by_title.get(key(g["title"]),[]) if year(r.get("first_release_date"))==y and valid_platform(r,targets)]
        prev=maps["modern"].get(slug,{})
        if len(exact)!=1:
            continue
        r=rating_record(exact[0])
        if not r:continue
        if prev.get("id") and prev["id"]!=r["id"]:
            counts["conflicts"]+=1;continue
        maps["modern"][slug]={**prev,**r};counts["modernRated"]+=1
    for g in retro:
        k=f"{g['id']}:{g['platform']}"
        r=retro_rows.get(g["id"])
        if not r or not valid_platform(r,RETRO.get(g["platform"],set())):continue
        prev=maps["retro"].get(k,{})
        rating_=rating_record(r)
        if rating_ and (not prev.get("id") or prev["id"]==g["id"]):
            maps["retro"][k]={**prev,**rating_};counts["retroRated"]+=1
        labels=sorted({x["name"] for x in r.get("genres",[]) if isinstance(x,dict)
                 and isinstance(x.get("name"),str) and 0<len(x["name"])<=100})
        if labels:genre[k]=labels;counts["retroGenres"]+=1
        img=(r.get("cover") or {}).get("image_id")
        if isinstance(img,str) and COVER.fullmatch(img):
            covers[k]=img;counts["retroCovers"]+=1
    # Retained rows keep prior evidence; report fresh coverage separately.
    result={**snapshot,"igdb":{**old,**maps,"date":date,"previousDate":old.get("date"),
        "candidateCommit":sha,"refreshCounts":counts}}
    assert result["steam"]==snapshot["steam"]
    assert set(old["modern"])<=set(maps["modern"])
    assert set(old["retro"])<=set(maps["retro"])
    assert set(prior_tags)<=set(genre) and set(prior_covers)<=set(covers)
    return result,genre,covers,counts
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--candidate-sha",required=True)
    p.add_argument("--catalog",default="site/games.json")
    p.add_argument("--retro",default="site/retro-games.json")
    p.add_argument("--data",default="data")
    p.add_argument("--out",required=True,type=Path)
    a=p.parse_args()
    if not SHA.fullmatch(a.candidate_sha):p.error("Use an exact 40-character candidate commit")
    modern,retro=read(a.catalog)["games"],read(a.retro)["games"]
    if len(modern)<12400 or len(retro)<1673:raise ValueError("Expand candidate completely before refresh")
    data=Path(a.data)
    with gzip.open(data/"catalog-ratings.json.gz","rt",encoding="utf-8") as f:raw=json.load(f)
    prior_genres=read(data/"retro-genre-tags.json")
    prior_covers=read(data/"retro-cover-tags.json") if (data/"retro-cover-tags.json").exists() else {}
    rows_by_title,retro_rows=fetch_rows(modern,retro)
    date=dt.datetime.now(dt.timezone.utc).date().isoformat()
    result,genres,covers,counts=construct_overlays(modern,retro,raw,prior_genres,prior_covers,rows_by_title,retro_rows,date,a.candidate_sha)
    # Fail closed on degraded upstream response, not a catalog replacement.
    if counts["modernRated"]<4000 or counts["retroRated"]<100 or counts["retroGenres"]<900 or counts["retroCovers"]<900:
        raise ValueError(f"Insufficient fresh IGDB coverage: {counts}")
    a.out.mkdir(parents=True,exist_ok=True)
    (a.out/"catalog-ratings.json.gz").write_bytes(gzip.compress(encode(result),mtime=0))
    (a.out/"retro-genre-tags.json").write_bytes(encode(genres))
    (a.out/"retro-cover-tags.json").write_bytes(encode(covers))
    (a.out/"igdb-refresh-report.json").write_bytes(encode({"source":"IGDB","date":date,
        "candidateCommit":a.candidate_sha,"counts":counts,"modernTitles":len(modern),"retroTitles":len(retro)}))
    print("Validated matched counts:",counts)
if __name__=="__main__":
    main()
