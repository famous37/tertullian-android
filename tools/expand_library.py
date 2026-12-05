import json, re, pathlib, hashlib, base64, io, time
from concurrent.futures import ThreadPoolExecutor
from bs4 import BeautifulSoup
import requests
from PIL import Image
root=pathlib.Path.cwd()
assets=root/'app/src/main/assets'
res=root/'app/src/main/res'
def read(name):
    s=(assets/name).read_text(encoding='utf-8')
    return json.loads(s.split('=',1)[1].strip().rstrip(';'))
def save(name,var,rows):
    (assets/name).write_text('window.'+var+' = '+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
categories={
  1:('Апологетичні твори','Apologetic works'),
  2:('Догматичні та полемічні твори','Doctrinal and polemical works'),
  3:('Таїнства та духовне життя','Sacraments and spiritual life'),
  4:('Християнська етика та дисципліна','Christian ethics and discipline')
}
# ID, parent work (zero for single), title, source volume, page, chapter count, thematic category.
works=[
(801,0,'Apology',3,5,50,1),
(2001,0,'To Scapula',3,12,5,1),
(3001,3000,'Ad Nationes — Book I',3,15,20,1),
(3002,3000,'Ad Nationes — Book II',3,16,17,1),
(5001,0,'An Answer to the Jews',3,19,14,1),
(802,0,"The Soul’s Testimony",3,20,6,1),
(10001,0,'The Prescription Against Heretics',3,24,44,2),
(13001,0,'Against Hermogenes',3,37,45,2),
(12001,0,'Against the Valentinians',3,38,39,2),
(14001,14000,'Against Marcion — Book I',3,28,29,2),
(14002,14000,'Against Marcion — Book II',3,29,29,2),
(14003,14000,'Against Marcion — Book III',3,30,24,2),
(14004,14000,'Against Marcion — Book IV',3,31,43,2),
(14005,14000,'Against Marcion — Book V',3,35,21,2),
(9001,0,'On the Flesh of Christ',3,39,25,2),
(7001,0,'On the Resurrection of the Flesh',3,41,63,2),
(15001,0,'Against Praxeas',3,43,31,2),
(16001,0,'A Treatise on the Soul',3,22,58,2),
(804,0,'On Baptism',3,49,20,3),
(803,0,'On Prayer',3,51,29,3),
(17001,0,'On Repentance',3,47,12,3),
(18001,0,'On Patience',3,56,16,3),
(6001,0,'Scorpiace',3,45,15,3),
(19001,0,'To the Martyrs',3,52,6,3),
(4001,0,'On Idolatry',3,7,24,4),
(20001,0,'The Shows',3,9,30,4),
(21001,0,'The Chaplet',3,10,15,4),
(22001,0,'On the Pallium',4,3,6,4),
(23001,23000,'On the Apparel of Women — Book I',4,6,9,4),
(23002,23000,'On the Apparel of Women — Book II',4,7,13,4),
(24001,0,'On the Veiling of Virgins',4,9,17,4),
(25001,25000,'To His Wife — Book I',4,12,8,4),
(25002,25000,'To His Wife — Book II',4,13,8,4),
(26001,0,'On Exhortation to Chastity',4,15,13,4),
(27001,0,'On Monogamy',4,17,17,4),
(28001,0,'On Modesty',4,19,22,4),
(29001,0,'On Fasting',4,21,17,4),
(30001,0,'On Flight in Persecution',4,23,14,4),
]
group_names={3000:'Ad Nationes',14000:'Against Marcion',23000:'On the Apparel of Women',25000:'To His Wife'}
def cat(c,lang):
    return {'id':900000+c,'parent':-1,'title':categories[c][lang],'text':''}
uk=read('data.js')
# Existing IDs stay intact, preserving reader position and bookmarks.
uc={1:1,2:1,3:1,4:4,5:1,6:3,7:2,8:3,9:2,10:2,11:1,12:2,13:2,14:2}
uk=[x for x in uk if x['id']!=800 and x['id']<900000]
for x in uk:
    if x['parent']==800 or x['parent']>=900000:
        x['parent']=900000+uc[x['id']//1000]
save('data.js','BOOKS',[cat(c,0) for c in sorted(set(uc.values()))]+uk)
old={x['id']:x for x in read('data-en.js') if x.get('text')}
chapter=re.compile(r'^Chap(?:ter)?[.,]?\s+([IVXLCDM]+|\d+)\b',re.I)
def roman(s):
    if s.isdecimal(): return int(s)
    d=dict(I=1,V=5,X=10,L=50,C=100,D=500,M=1000)
    a=[d[x] for x in s.upper()]
    return sum(-n if i+1<len(a) and n<a[i+1] else n for i,n in enumerate(a))
# ANF mirror uses a contents list before the actual headings. Select the last
# occurrence of each heading, then preserve every text paragraph to the notes.
def download(item):
    ident,parent,title,vol,num,expected,c=item
    url=f'https://tertullian.org/anf/anf{vol:02}/anf{vol:02}-{num:02}.htm'
    if ident in (801,802,803,804) and ident in old:
        row=dict(old[ident]);row.update(id=ident,parent=900000+c,title=title,author='Tertullian')
        return row,{'id':ident,'title':title,'source':url,'origin':'previous embedded ANF text'}
    err=None
    for attempt in range(3):
        try:
            actual_url=url if attempt==0 else url.replace('https://tertullian.org/','https://www.tertullian.org/') if attempt==1 else f'https://www.tertullian.org/fathers2/ANF-{vol:02}/anf{vol:02}-{num:02}.htm'
            response=requests.get(actual_url,headers={'User-Agent':'Mozilla/5.0 (compatible; Tertullian Reader archival importer)'},timeout=40)
            response.raise_for_status()
            soup=BeautifulSoup(response.content,'html.parser')
            for x in soup.select('script,style,nav,footer,sup'): x.decompose()
            # Extract block-level text without counting nested paragraphs twice.
            blocks=[]
            for x in soup.find_all(['p','h1','h2','h3','h4','h5','h6']):
                if x.find(['p','h1','h2','h3','h4','h5','h6']): continue
                line=' '.join(x.get_text(' ',strip=True).split())
                if line:
                    if ident==13001:
                        blocks.extend(re.split(r'(?=\bChap[.,]?\s+XXVIII\b)',line,flags=re.I))
                    else: blocks.append(line)
            if ident==30001:
                # De fuga is numbered 1–14, not headed Chapter I–XIV.
                blocks=[re.sub(r'^(\d+)\.\s+','Chapter \\1.\n\n',line) if re.match(r'^(?:[1-9]|1[0-4])\.\s+',line) else line for line in blocks]
                blocks=[part for line in blocks for part in line.split('\n\n') if part]
            headings=[(i,roman(m.group(1))) for i,line in enumerate(blocks) if (m:=chapter.match(line))]
            # The index may repeat each chapter; use the last sequence starting at I.
            starts=[i for i,n in headings if n==1]
            if not starts: raise ValueError('missing chapter I')
            start=starts[-1]
            hs=[(i,n) for i,n in headings if i>=start]
            seq=[n for i,n in hs]
            if ident==13001 and seq==list(range(1,38))+[33]+list(range(39,46)):
                pos=hs[37][0]
                blocks[pos]=re.sub(r'^Chapter\s+XXXIII\b','Chapter XXXVIII',blocks[pos],flags=re.I)
                seq[37]=38
            allowed=list(range(1,24))+[25] if ident==14003 else list(range(1,expected+1))
            if seq!=allowed: raise ValueError(f'chapter sequence {seq}, expected {allowed}')
            end=len(blocks)
            for i in range(hs[-1][0]+1,len(blocks)):
                if re.match(r'^(?:Footnotes|Elucidations|Notes|Previous|Next|Back to|Return to|Table of Contents)\b',blocks[i],re.I):
                    end=i;break
                if re.match(r'^\d+\s*[.)]\s+',blocks[i]) and i>hs[-1][0]+1:
                    # Numeric footnotes only when following the complete last chapter;
                    # keep them rather than risk truncating body text.
                    pass
            text='\n\n'.join(blocks[start:end])
            if len(text)<800: raise ValueError('short text')
            return {'id':ident,'parent':parent or 900000+c,'title':title,'text':text,'author':'Tertullian','source':actual_url},{'id':ident,'title':title,'source':actual_url,'chapters':expected,'chapter_labels':seq,'sha256':hashlib.sha256(response.content).hexdigest()}
        except Exception as e:
            err=e;time.sleep(1+attempt)
    raise RuntimeError(f'{title}: {err}')
# Collect successes independently; fail the workflow if any primary text is missing.
rows=[];sources=[];errors=[]
with ThreadPoolExecutor(max_workers=4) as pool:
    from concurrent.futures import as_completed
    jobs={pool.submit(download,w):w for w in works}
    for future in as_completed(jobs):
        try:
            row,meta=future.result();rows.append(row);sources.append(meta)
        except Exception as e: errors.append(str(e))
if errors: raise RuntimeError('\n'.join(errors))
byid={x['id']:x for x in rows}
en=[cat(c,1) for c in categories]
seen=set()
for ident,parent,title,vol,num,expected,c in works:
    if parent and parent not in seen:
        en.append({'id':parent,'parent':900000+c,'title':group_names[parent],'text':'','author':'Tertullian'});seen.add(parent)
    en.append(byid[ident])
save('data-en.js','BOOKS_EN',en)
(root/'english-sources.json').write_text(json.dumps(sorted(sources,key=lambda x:x['id']),indent=2)+'\n')
# New icon supplied by the project owner.
data=base64.b64decode((root/'store-assets/icon-new.webp.b64').read_text())
assert hashlib.sha256(data).hexdigest()=='42c58bde2c42cd63eb69e7c72e58369913f1d6f0bdfb9ac928a246dca2ec1aa5'
im=Image.open(io.BytesIO(data)).convert('RGB')
im.resize((512,512),Image.Resampling.LANCZOS).save(root/'store-assets/icon.png')
nodpi=res/'drawable-nodpi'
im.resize((512,512),Image.Resampling.LANCZOS).save(nodpi/'tertullian_art.png')
im.resize((96,96),Image.Resampling.LANCZOS).save(assets/'tertullian-icon.png')
bg=Image.new('RGB',(432,432),(70,29,9))
bg.paste(im.resize((300,300),Image.Resampling.LANCZOS),(66,66))
bg.save(nodpi/'tertullian_adaptive.png')
print(f'English reading units: {len(rows)}; Ukrainian reading units: {sum(bool(x["text"]) for x in uk)}')
