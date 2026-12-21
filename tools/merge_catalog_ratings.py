#!/usr/bin/env python3
"""Overlay catalog-matched ratings without altering game or library identities."""
import gzip
import json
import sys
from pathlib import Path

def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def write(path,payload):
    Path(path).write_text(json.dumps(payload,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")

def merge(modern,retro,snapshot):
    stats={}
    for name,catalog,idof in (("modern",modern,lambda g:g["slug"]),("retro",retro,lambda g:f"{g['id']}:{g['platform']}")):
        ig=snapshot["igdb"][name]
        steam=snapshot["steam"]["modern"] if name=="modern" else {}
        count={"titles":len(catalog["games"]),"steam":0,"igdbPlayers":0,"igdbCritics":0,"igdbAny":0,"steam25":0,"igdbPlayers5":0}
        for g in catalog["games"]:
            k=idof(g)
            entry=ig.get(k,{})
            add={}
            for raw,key in (("players","igdbPlayers"),("critics","igdbCritics")):
                v=entry.get(raw)
                if v and len(v)==2 and type(v[0]) in (int,float) and 0<=v[0]<=100 and type(v[1]) is int and v[1]>0:
                    add[key]=v
            if name=="retro" and "igdbPlayers" not in add:
                v,n=g.get("igdbRating"),g.get("igdbVotes")
                if type(v) in (int,float) and 0<=v<=100 and type(n) is int and n>0:
                    add["igdbPlayers"]=[v,n]
            if add:
                count["igdbAny"]+=1
                count["igdbPlayers"]+="igdbPlayers" in add
                count["igdbCritics"]+="igdbCritics" in add
                count["igdbPlayers5"]+=add.get("igdbPlayers",[0,0])[1]>=5
                if type(entry.get("id")) is int:add["igdbId"]=entry["id"]
            v=(g.get("ratings") or {}).get("steam") or steam.get(k)
            if v and len(v)==3 and all(type(x) is int and x>=0 for x in v) and v[0] and v[1]+v[2]>0:
                add["steam"]=v
                count["steam"]+=1
                count["steam25"]+=v[1]+v[2]>=25
            if add:g["ratings"]=add
        catalog["ratingsSnapshot"]={"steamRevision":snapshot["steam"]["revision"] if name=="modern" else None,"igdbDate":snapshot["igdb"]["date"]}
        stats[name]=count
    return stats

if __name__=="__main__":
    m,r,overlay=map(Path,sys.argv[1:])
    a,b=read(m),read(r)
    old_ids=[[g["slug"] for g in a["games"]],[(g["id"],g["platform"]) for g in b["games"]]]
    with gzip.open(overlay,"rt",encoding="utf-8") as f:raw=json.load(f)
    stats=merge(a,b,raw)
    assert old_ids==[[g["slug"] for g in a["games"]],[(g["id"],g["platform"]) for g in b["games"]]]
    assert stats["modern"]["steam"]>=3000 and stats["modern"]["igdbAny"]>=7000
    write(m,a);write(r,b);write(m.with_name("rating-coverage.json"),stats)
    print(json.dumps(stats))
