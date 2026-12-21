import json
from pathlib import Path
src=Path('site/retro-games.json')
data=json.loads(src.read_text(encoding='utf-8'))
tags=json.loads(Path('data/retro-genre-tags.json').read_text(encoding='utf-8'))
count=0
for row in data['games']:
    labels=tags.get(f"{row['id']}:{row['platform']}")
    if labels and isinstance(labels,list) and all(isinstance(x,str) and 0<len(x)<=100 for x in labels):
        row['genres']=labels
        count+=1
assert count>=1000
src.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
print(f'IGDB genres assigned by exact game and console ID: {count}')
