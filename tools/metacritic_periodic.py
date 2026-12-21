#!/usr/bin/env python3
"""Stage and apply factual Steam-PC Metascores in small, cumulative batches."""
import argparse, csv, hashlib, io, json, os, re, tempfile, time, unicodedata
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

PROVIDER = "FronkonGames/steam-games-dataset"
SITE = "https://huggingface.co/datasets/" + PROVIDER
API = "https://huggingface.co/api/datasets/" + PROVIDER + "/revision/main?blobs=true"
MAX_BYTES = 850_000_000
SLUG = re.compile(r"[a-z0-9][a-z0-9-]{0,156}")
APP = re.compile(r"/app/([1-9]\d*)(?:/.*)?$")
csv.field_size_limit(2**26)

def normalized(s):
    s = re.sub(r"\s*\(\d{4}\)$", "", str(s or ""))
    s = unicodedata.normalize("NFKD", s.casefold().replace("™","").replace("®","").replace("&"," and "))
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if not unicodedata.combining(c)))

def appid(url):
    u = urlsplit(str(url or ""))
    m = APP.fullmatch(u.path)
    return int(m[1]) if m and u.scheme == "https" and u.netloc == "store.steampowered.com" else None

def mcslug(url):
    u = urlsplit(str(url or ""))
    parts = u.path.strip("/").split("/")
    if u.scheme in ("https","http") and u.netloc in ("www.metacritic.com","metacritic.com") and len(parts)>=2 and parts[0]=="game":
        v=parts[2] if len(parts)==3 and parts[1] in {"pc","switch","playstation-4","playstation-5","xbox-one","xbox-series-x"} else parts[1]
        return v if SLUG.fullmatch(v) and v not in {"pc","switch","playstation-4","playstation-5","xbox-one","xbox-series-x"} else None
    return None

def identifiers(row):
    title=normalized(row["title"])
    mc=mcslug(row.get("mcUrl"))
    steam=appid(row.get("storeUrl"))
    slug=normalized(row.get("slug"))
    return {f"{t}:{v}" for t,v in (("t",title),("t",slug),("t",normalized(mc)),("m",mc),("s",steam)) if v}

def fetch(url,timeout):
    last=None
    for wait in (0, 2, 6):
        try:
            if wait: time.sleep(wait)
            return urlopen(Request(url,headers={"User-Agent":"must-play-catalog-updater/1"}),timeout=timeout)
        except OSError as e: last=e
    raise last

def metadata():
    with fetch(API,30) as f: info=json.loads(f.read(2_000_000))
    if info.get("cardData",{}).get("license")!="mit": raise ValueError("unapproved dataset license change")
    rev=info.get("sha","")
    f=next((x for x in info.get("siblings",[]) if x.get("rfilename")=="games.csv"),{})
    digest=f.get("lfs",{}).get("sha256","")
    size=f.get("size",0)
    if not re.fullmatch(r"[a-f0-9]{40}",rev) or not re.fullmatch(r"[a-f0-9]{64}",digest) or not 1<=size<=MAX_BYTES:
        raise ValueError("dataset revision, size or digest missing/invalid")
    return rev,digest,size

def candidates(raw,revision):
    r=csv.DictReader(raw)
    required={"AppID","Name","Release date","Metacritic score","Metacritic url"}
    if not required.issubset(r.fieldnames or []): raise ValueError("unexpected CSV schema")
    rows=[]
    for src in r:
        title=src["Name"].strip()
        match=re.search(r"(?:19|20)\d{2}",src["Release date"] or "")
        try: aid,n,y=int(src["AppID"]),int(src["Metacritic score"]),int(match[0]) if match else None
        except (ValueError,TypeError): continue
        if not (aid>0 and 60<=n<=100 and y and 1<=len(title)<=250 and normalized(title) and not re.search(r"[\x00-\x1f]",title)): continue
        slug=mcslug(src["Metacritic url"])
        if not slug: continue
        row=dict(title=title,slug=f"mc-steam-{aid}",score=n,year=y,platforms=["PC"],genres=[],image="fallback.svg",main=None,extra=None,full=None,timeSources={},
            mcUrl=f"https://www.metacritic.com/game/{slug}/",storeUrl=f"https://store.steampowered.com/app/{aid}/",scorePlatform="PC",
            scoreSource="Metacritic via FronkonGames Steam snapshot",scoreSourceUrl=SITE+"/blob/"+revision+"/games.csv")
        try:
            p,n=int(src.get("Positive","")),int(src.get("Negative",""))
            if p>=0 and n>=0 and p+n>0:row["ratings"]={"steam":[aid,p,n]}
        except (ValueError,TypeError):
            pass
        rows.append(row)
    return sorted(rows,key=lambda x:(-x["year"],-x["score"],x["slug"]))

def get_candidates(rev,digest,size):
    with tempfile.TemporaryFile() as temp:
        h=hashlib.sha256(); n=0
        with fetch(SITE+f"/resolve/{rev}/games.csv?download=true",90) as f:
            while c:=f.read(1024*1024):
                n+=len(c)
                if n>size: raise ValueError("CSV larger than expected")
                h.update(c);temp.write(c)
        if n!=size or h.hexdigest()!=digest: raise ValueError("CSV failed size/checksum verification")
        temp.seek(0)
        return candidates(io.TextIOWrapper(temp,encoding="utf-8-sig",newline=""),rev)

def shortlist(catalog,added,pool):
    occupied=set()
    for x in [*catalog["games"],*added]: occupied.update(identifiers(x))
    eligible=[]
    for x in pool:
        ids=identifiers(x)
        if not occupied.intersection(ids):
            eligible.append(x)
            occupied.update(ids)
    return eligible

def stage(catalog,state,rev,digest,pool,limit,now):
    added=list(state.get("added",[]))
    eligible=shortlist(catalog,added,pool)
    batch=eligible[:limit]
    return {"schema":1,"revision":rev,"digest":digest,"added":[*added,*batch],"pending":eligible[limit:],
            "lastAddedAt":now if batch else state.get("lastAddedAt")},len(batch)

def assemble(catalog,state):
    old=catalog["games"]; added=state.get("added",[])
    assert len({g["slug"] for g in [*old,*added]}) == len(old)+len(added)
    assert all(60<=g["score"]<=100 for g in added)
    new=sorted([*old,*added],key=lambda row:(-row["score"],row.get("rank",10**9)))
    return {**catalog,"games":[dict(g,rank=i) for i,g in enumerate(new,1)],
            "periodicMetacritic":{"added":len(added),"pending":len(state.get("pending",[])),
                                "latestSteamRevision":state.get("revision"),"lastAddedAt":state.get("lastAddedAt")}}

def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    t=path.with_name(path.name+".tmp")
    t.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    os.replace(t,path)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("command",choices=["update","apply"])
    p.add_argument("catalog",type=Path);p.add_argument("state",type=Path)
    p.add_argument("--limit",type=int,default=200)
    a=p.parse_args()
    if not 1<=a.limit<=500: p.error("--limit must be between 1 and 500")
    report=a.catalog.with_name("metacritic-periodic-summary.json")
    catalog=json.loads(a.catalog.read_text(encoding="utf-8"))
    state=json.loads(a.state.read_text(encoding="utf-8")) if a.state.exists() else {"schema":1}
    if state.get("schema")!=1: raise ValueError("unsupported state version")
    if a.command=="update":
        rev,digest,size=metadata()
        if digest==state.get("digest") and not state.get("pending"):
            print("Unchanged upstream content; no candidates waiting.")
            return
        pool=state["pending"] if digest==state.get("digest") else get_candidates(rev,digest,size)
        state,added=stage(catalog,state,rev,digest,pool,a.limit,datetime.now(timezone.utc).date().isoformat())
        save(a.state,state)
        print(f"Added {added} games; {len(state['pending'])} remain in this snapshot; {len(state['added'])} cumulative.")
    else:
        result=assemble(catalog,state)
        if state.get("added"):
            result["updatedAt"]=max(catalog.get("updatedAt",""),state.get("lastAddedAt") or "")
            save(a.catalog,result)
        info=result["periodicMetacritic"]
        save(report,{**info,"scope":"Steam PC titles with a reported Metascore from 60 to 100","catalogTotal":len(result["games"])})
        print(json.dumps(info,ensure_ascii=False))

if __name__=="__main__":main()
