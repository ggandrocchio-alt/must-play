#!/usr/bin/env python3
"""Overlay only validated, exact (IGDB release ID, retro platform) cover keys."""
import json,re
from pathlib import Path
src=Path("site/retro-games.json")
overlay=Path("data/retro-cover-tags.json")
if overlay.exists():
    data=json.loads(src.read_text(encoding="utf-8"))
    tags=json.loads(overlay.read_text(encoding="utf-8"))
    original=[(g["id"],g["platform"]) for g in data["games"]]
    count=0
    for g in data["games"]:
        value=tags.get(f"{g['id']}:{g['platform']}")
        # Keep a verified existing cover unchanged unless it is missing/invalid.
        if (isinstance(value,str) and re.fullmatch(r"[A-Za-z0-9_]{1,60}",value)
                and not (isinstance(g.get("igdbCover"),str) and re.fullmatch(r"[A-Za-z0-9_]{1,60}",g["igdbCover"]))):
            g["igdbCover"]=value;count+=1
    assert [(g["id"],g["platform"]) for g in data["games"]]==original
    src.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print("New verified IGDB covers:",count)
