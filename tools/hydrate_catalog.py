"""One-time mirror of immutable public Must Play catalog and cover assets.

The manifest was made from the last verified production source. No private data.
The subsequent GitHub Pages builds read the committed copy.
"""
import concurrent.futures
import hashlib
import gzip
from pathlib import Path
import re
import sys
import time
from urllib.request import Request, urlopen

base = 'https://playtime-metacritic-hltb.mixedhen128.chatgpt.site/'
out = Path('site')
manifest = gzip.decompress(b''.join(p.read_bytes() for p in sorted(Path('tools').glob('catalog.[0-9][0-9]')))).decode('ascii').splitlines()

def digest(data):
    return hashlib.sha256(data).hexdigest()

def copy(item):
    expected, name = item.split('  ',1)
    if not re.fullmatch(r'[0-9a-f]{64}', expected) or not re.fullmatch(r'(?:covers/[0-9a-f]{20}\.webp|assets/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)|games\.json|retro-games\.json)',name):
        raise ValueError(f'Invalid manifest path: {name}')
    path = out / name
    if path.exists() and digest(path.read_bytes()) == expected:
        return
    path.parent.mkdir(parents=True,exist_ok=True)
    for attempt in range(3):
        try:
            request = Request(base + name,headers={'User-Agent':'MustPlayPagesMigration/1.0'})
            with urlopen(request,timeout=22) as response:
                data = response.read(12*1024*1024)
            if digest(data) != expected:
                raise RuntimeError(f'SHA-256 mismatch for {name}')
            path.write_bytes(data)
            return
        except (OSError,ValueError,RuntimeError) as err:
            if attempt==2:
                raise RuntimeError(f'Could not mirror public catalog asset {name}: {err}') from None
            time.sleep(2**attempt)

if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        for i,_ in enumerate(pool.map(copy,manifest),1):
            if i%500==0:print(f'Verified {i}/{len(manifest)} assets',flush=True)
    print(f'Verified catalog and {len(manifest)-2} public cover assets.')
