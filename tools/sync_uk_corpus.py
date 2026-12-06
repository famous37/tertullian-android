#!/usr/bin/env python3
"""Import the pinned canonical Ukrainian corpus without aggregated duplicates."""
import hashlib, json, pathlib, re, subprocess, sys
from collections import defaultdict

root=pathlib.Path(__file__).resolve().parents[1]
source=pathlib.Path(sys.argv[1]).resolve()
pin='06a5a6e28c972fbd95bb7e4ccbbcc035e0f560bc'
assert subprocess.check_output(['git','-C',str(source),'rev-parse','HEAD'],text=True).strip()==pin
manifest=json.loads((source/'CORPUS_MANIFEST.json').read_text(encoding='utf-8'))
asset=root/'app/src/main/assets/data.js'
old=json.loads(asset.read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
old_by={x['id']:x for x in old}
# IDs 1–14 and the four categories are compatible with previous releases.
# Both De cultu feminarum entries share a single parent despite archive positions 18 and 25.
catalog={
1:('Апологетик',1),2:('До Скапули',1),3:('До язичників',1),4:('Про ідолопоклонство',4),
5:('Проти юдеїв',1),6:('Скорпіак, або протиотрута від ужалень скорпіонів',3),
7:('Про воскресіння плоті',2),8:('Про хрещення',3),9:('Про плоть Христа',2),
10:('Про прескрипцію проти єретиків',2),11:('Про свідчення душі',1),
12:('Проти валентиніан',2),13:('Проти Гермогена',2),14:('Проти Маркіона',2),
15:('Проти Праксея',2),16:('Про вінок воїна',4),17:('Про душу',2),
18:('Про жіноче вбрання',4),19:('Про видовища',4),20:('Про молитву',3),
21:('Про плащ',4),22:('Про покаяння',3),23:('Про терпіння',3),
24:('Про цнотливість',4),26:('До дружини',4),27:('До мучеників',3),
28:('Про покривання дів',4),29:('Заклик до цнотливості',4),30:('Про втечу під час гонінь',3),31:('Про піст, проти душевних',4),32:('Про одношлюбність',4)}
def roman(s):
    if s.isdecimal(): return int(s)
    vals=[dict(I=1,V=5,X=10,L=50,C=100,D=500,M=1000)[c] for c in s.upper()]
    return sum(-v if i+1<len(vals) and v<vals[i+1] else v for i,v in enumerate(vals))
heading=re.compile(r'^\s*(?:(?:РОЗДІЛ|ГЛАВА)\s+([IVXLCDM]+|\d+)|([IVXLCDM]+)[.]?)\s*$',re.I)
trailer=re.compile(r'^\s*(?:ПРИМІТКИ(?:\s+.*|[:.]?)|ДЖЕРЕЛА(?:\s+.*|[:.]?)|ДЖЕРЕЛО\s*:.*|БІБЛІОГРАФІЯ(?:\s+.*|[:.]?)|(?:Упорядник українського видання|Автор твору)\s*[—–:].*|КІНЕЦЬ\s+(?:ТВОРУ|КНИГИ|ПЕРШОЇ|ДРУГОЇ).*)\s*$',re.I)
def read_file(p,first,last):
    raw=p.read_text(encoding='utf-8-sig').replace('\r\n','\n')
    lines=raw.splitlines()
    starts=[]
    for i,line in enumerate(lines):
        m=heading.fullmatch(line)
        if m: starts.append((i,roman(m.group(1) or m.group(2))))
    actual=[n for _,n in starts]
    wanted=list(range(first,last+1))
    if actual!=wanted: raise ValueError(f'{p.name}: chapter headings {actual}, expected {wanted}')
    out={}; notes=[]
    for j,(i,n) in enumerate(starts):
        stop=starts[j+1][0] if j+1<len(starts) else len(lines)
        block=lines[i+1:stop]
        cut=next((k for k,line in enumerate(block) if trailer.fullmatch(line)),len(block))
        body='\n'.join(block[:cut]).strip()
        if not body: raise ValueError(f'{p.name}: empty chapter {n}')
        out[n]=body
        if cut<len(block): notes.append('\n'.join(block[cut:]).strip())
    return out,notes
def parts(text,new=False):
    marker=r'(?:Глава\s+[IVXLCDM\d]+|Розділ\s+[IVXLCDM\d]+|\d+[.:]\s)'
    if new: marker=r'(?:Глава\s+[IVXLCDM\d]+|Розділ\s+[IVXLCDM\d]+|\d+[.:]\s|\[\d+\]\s)'
    return [x.strip() for b in re.split(r'\n\s*\n',text) for x in re.split(r'\n(?=\s*'+marker+r')',b) if x.strip()]
def anchors(ps):
    ch=0; number=None; ordinal=0
    for p in ps:
        m=re.match(r'^Розділ\s+(\d+)\s*$',p)
        if m: ch=int(m[1]); number=None; ordinal=0; yield (ch,'heading',0); continue
        n=re.match(r'^(?:\[(\d+)\]|(\d+)[.:])\s',p)
        if n: number=int(n.group(1) or n.group(2)); ordinal=0
        else: ordinal+=1
        yield (ch,number,ordinal)
def legacy_map(before,after):
    a=parts(before);b=parts(after,True)
    keys=list(anchors(b)); lookup={k:i for i,k in enumerate(keys)}
    exact={}; chapters={}
    for i,(p,k) in enumerate(zip(b,keys)):
        exact.setdefault((k[0],p),i)
        if k[1]=='heading': chapters[k[0]]=i
    return [exact.get((k[0],p),lookup.get(k,chapters.get(k[0],0))) for p,k in zip(a,anchors(a))]
rows=[dict(x) for x in old if x['id']>=900000]
assert len(rows)==4
seen=set(); files=set(); report=[]
for unit in manifest['units']:
    n=unit['archive_position']
    title=unit['title']
    if title.startswith('De cultu feminarum '): n=18
    label,cat=catalog[n]
    multi=n in (3,14,18,26)
    book=roman(title.rsplit(' ',1)[1]) if multi else 0
    ident=n*1000+(book if multi else 1)
    if multi and n not in seen:
        rows.append({'id':n*1000,'parent':900000+cat,'title':label,'text':'','author':'Тертуліан'})
        seen.add(n)
    chapters={}; notes=[]; hashes=[]
    for entry in unit['files']:
        path=entry['path']
        if path in files: raise ValueError(f'duplicate canonical path {path}')
        files.add(path)
        p=source/path
        sub,extra=read_file(p,entry['first'],entry['last'])
        if chapters.keys() & sub.keys(): raise ValueError(f'duplicate chapter {title}')
        chapters.update(sub)
        notes.extend(extra)
        hashes.append({'path':path,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
    if sorted(chapters)!=list(range(1,unit['expected_chapters']+1)):
        raise ValueError(f'missing chapter {title}')
    body='\n\n'.join(f'Розділ {k}\n\n{chapters[k]}' for k in sorted(chapters))
    row={'id':ident,'parent':n*1000 if multi else 900000+cat,'title':f'{label} — книга {book}' if multi else label,'author':'Тертуліан','text':body,'latinTitle':title,'sourceFiles':[x['path'] for x in hashes],'notes':'\n\n'.join(notes)}
    if ident in old_by:
        prev=old_by[ident]
        row['legacyPositions']=prev.get('legacyPositions') if prev['text']==body and 'legacyPositions' in prev else legacy_map(prev['text'],body)
    rows.append(row)
    report.append({'id':ident,'work':title,'book':book,'chapters':len(chapters),'sourceFiles':[x['path'] for x in hashes],'sourceHashes':hashes})
assert len(files)==manifest['canonical_files']==179
assert len(report)==manifest['book_units']==38
assert sum(x['chapters'] for x in report)==manifest['expected_chapters']==874
assert len({x['id'] for x in rows})==len(rows)
assert set(old_by).issubset({x['id'] for x in rows})
asset.write_text('window.BOOKS = '+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
app_manifest=root/'corpus-manifest.json'
meta=json.loads(app_manifest.read_text(encoding='utf-8'))
meta.update(ukrainian=report,source_commit=pin,canonical_files=len(files),distinct_works=manifest['distinct_works'])
app_manifest.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'Imported {len(report)} reading units, {sum(x["chapters"] for x in report)} chapters, {len(files)} canonical files at {pin}')
