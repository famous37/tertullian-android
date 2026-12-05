#!/usr/bin/env python3
"""Import the existing reader template and the Ukrainian Tertullian corpus."""
import json, pathlib, re, shutil, sys
from collections import defaultdict

root=pathlib.Path.cwd()
template=pathlib.Path(sys.argv[1])
corpus=pathlib.Path(sys.argv[2])
asset=root/'app/src/main/assets'
res=root/'app/src/main/res'
for name in ('build.gradle','settings.gradle','gradle.properties','.gitignore'):
    shutil.copy2(template/name,root/name)
shutil.copytree(template/'app',root/'app',dirs_exist_ok=True)

def edit(path, mapping):
    s=path.read_text(encoding='utf-8')
    for old,new in mapping:
        s=s.replace(old,new)
    path.write_text(s,encoding='utf-8')

privacy='https://github.com/famous37/tertullian-android/blob/main/PRIVACY.md'
common=[('apologists-upckp-android','tertullian-android'),('privacy-apologety.html','privacy-tertullian.html'),('https://famous37.github.io/kalendar-upckp-android/privacy-tertullian.html',privacy),('Апологети','Тертуліан'),('Apologists','Tertullian'),('apologists','tertullian'),('ua.famous37.apostolicfathers','ua.famous37.tertullian')]
for p in (root/'app').rglob('*'):
    if p.suffix in {'.java','.xml','.gradle'}:
        edit(p,common)
old=root/'app/src/main/java/ua/famous37/apostolicfathers'
new=old.with_name('tertullian')
if old.exists():
    if new.exists(): shutil.rmtree(new)
    old.rename(new)
edit(root/'settings.gradle',common)
edit(root/'app/build.gradle',[("versionCode 10005","versionCode 10001"),("versionName '1.0.1'","versionName '1.0.1'")])
edit(asset/'index.html',common)
edit(asset/'app.js',common+[('Версія 1.0.1','Версія 1.0.1'),('Version 1.0.1','Version 1.0.1')])
s=(asset/'app.js').read_text(encoding='utf-8')
s=re.sub(r'^function editionCredits\(\).*$',
"""function editionCredits(){const panel=el('section','panel edition-credits');append(panel,el('h2','',english?'Translation and edition':'Переклад та видання'),el('p','',english?'Ukrainian texts: Tertullian Ukrainian translation project, compiled by Vasyl Shlemko, 2026. The corpus is undergoing editorial review. Against Marcion, Book IV, is incomplete.':'Українські тексти: проєкт перекладу праць Тертуліана, упорядник Василь Шлемко, 2026. Корпус проходить редакційне опрацювання. IV книга «Проти Маркіона» перекладена частково.'),el('p','',english?'English texts available from the Ante-Nicene Fathers collection used by the original reader template.':'Доступні англійські тексти — з видання Ante-Nicene Fathers, використаного у вихідному шаблоні.'));return panel}""",s,flags=re.M)
s=s.replace(r'(?:Глава|Розділ)\s+\d+',r'(?:Глава|Розділ)\s+[IVXLCDM\d]+').replace(r'[IVXLCDM]+[.]\s*$',r'[IVXLCDM]+[.]?\s*$')
s=s.replace(r'Глава\s+\d+|Розділ\s+\d+',r'Глава\s+[IVXLCDM\d]+|Розділ\s+[IVXLCDM\d]+')
(asset/'app.js').write_text(s,encoding='utf-8')

titles={1:('Апологетик','Apologeticum'),2:('До Скапули','Ad Scapulam'),3:('До язичників','Ad nationes'),4:('Про ідолопоклонство','De idololatria'),5:('Проти юдеїв','Adversus Iudaeos'),6:('Скорпіак, або протиотрута від ужалень скорпіонів','Scorpiace'),7:('Про воскресіння плоті','De resurrectione carnis'),8:('Про хрещення','De baptismo'),9:('Про плоть Христа','De carne Christi'),10:('Про прескрипцію проти єретиків','De praescriptione haereticorum'),11:('Про свідчення душі','De testimonio animae'),12:('Проти валентиніан','Adversus Valentinianos'),13:('Проти Гермогена','Adversus Hermogenem'),14:('Проти Маркіона','Adversus Marcionem')}
roman_values={'I':1,'V':5,'X':10,'L':50,'C':100,'D':500,'M':1000}
def roman(s):
    nums=[roman_values[x] for x in s]
    return sum(-n if i+1<len(nums) and n<nums[i+1] else n for i,n in enumerate(nums))
head=re.compile(r'^\s*(?:(?:РОЗДІЛ|ГЛАВА)\s+([IVXLCDM]+|\d+)|([IVXLCDM]+)[.]?)\s*$',re.I)
def order(p):
    x=re.search(r'_([IVXLCDM]+)(?:-[IVXLCDM]+)?_UA\.txt$',p.name)
    return roman(x.group(1)) if x else 0
def sections(p):
    raw=p.read_text(encoding='utf-8-sig').replace('\r\n','\n')
    lines=raw.splitlines()
    starts=[]
    for i,l in enumerate(lines):
        m=head.match(l)
        if m:
            label=m.group(1) or m.group(2)
            if label.isdecimal(): n=int(label)
            else: n=roman(label.upper())
            starts.append((i,n))
    if not starts: raise ValueError(f'No chapter headings: {p}')
    result={}
    for j,(i,n) in enumerate(starts):
        z=starts[j+1][0] if j+1<len(starts) else len(lines)
        body='\n'.join(lines[i+1:z]).strip()
        if not body: raise ValueError(f'Empty chapter {n}: {p}')
        if n in result: raise ValueError(f'Duplicate chapter {n}: {p}')
        result[n]=body
    return result

paths=sorted(list(corpus.glob('[0-9][0-9]*_UA.txt'))+list((corpus/'translations/uk').glob('[0-9][0-9]*_UA.txt')))
groups=defaultdict(list)
for p in paths:
    n=int(p.name[:2]); book=0
    if n==3:
        book=2 if '_II_' in p.name.split('Ad_nationes_',1)[1][:4] else 1
        book=2 if p.name.startswith('03_Ad_nationes_II_') else 1
    elif n==14:
        m=re.search(r'_Book_([IVXLCDM]+)(?:_|$)',p.name)
        if not m: raise ValueError(p)
        book=roman(m.group(1))
    groups[n,book].append(p)
expected={(1,0):50,(2,0):5,(3,1):20,(3,2):17,(4,0):24,(5,0):14,(6,0):15,(7,0):63,(8,0):20,(9,0):25,(10,0):44,(11,0):6,(12,0):39,(13,0):45,(14,1):29,(14,2):29,(14,3):24}
rows=[{'id':800,'parent':-1,'title':'Тертуліан','text':''}]
report=[]
for n in sorted({k[0] for k in groups}):
    title,latin=titles[n]
    multi=n in (3,14)
    if multi: rows.append({'id':n*1000,'parent':800,'title':title,'text':'','author':'Тертуліан'})
    for (num,book),files in sorted(groups.items()):
        if num!=n: continue
        full=[p for p in files if re.search(r'_Book_[IVXLCDM]+_UA\.txt$',p.name)]
        chosen=full if full else sorted(files,key=order)
        chapters={}
        for p in chosen:
            for k,v in sections(p).items():
                if k in chapters: raise ValueError(f'Duplicate {n}/{book}/{k}')
                chapters[k]=v
        keys=sorted(chapters)
        if keys!=list(range(1,keys[-1]+1)): raise ValueError(f'Chapter gap {n}/{book}: {keys}')
        if (n,book) in expected and keys[-1]!=expected[n,book]: raise ValueError(f'Unexpected chapter count {n}/{book}: {keys[-1]}')
        txt='\n\n'.join(f'Розділ {k}\n\n{chapters[k]}' for k in keys)
        name=title if not multi else f'{title} — книга {book}'
        if n==14 and book==4 and keys[-1]<43: name+=f' (розділи 1–{keys[-1]})'
        rows.append({'id':n*1000+book+(0 if multi else 1),'parent':n*1000 if multi else 800,'title':name,'author':'Тертуліан','text':txt,'latinTitle':latin})
        report.append({'work':latin,'book':book,'chapters':len(keys),'sourceFiles':[str(p.relative_to(corpus)) for p in chosen]})
if set(groups)!=set(expected)|{(14,4)}: raise ValueError(f'Unexpected groups {set(groups)}')
(asset/'data.js').write_text('window.BOOKS = '+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
# Keep only Tertullian's English texts already embedded in the template.
en=[]
for name,prefix in [('data-en-a.js','window.APOLOGISTS_EN_A = '),('data-en-b.js','window.APOLOGISTS_EN_B = ')]:
    raw=(template/'app/src/main/assets'/name).read_text(encoding='utf-8').strip()
    en.extend(x for x in json.loads(raw[len(prefix):].rstrip(';')) if x.get('parent')==800)
    (asset/name).unlink(missing_ok=True)
enrows=[{'id':800,'parent':-1,'title':'Tertullian','text':''}]+en if en else []
(asset/'data-en.js').write_text('window.BOOKS_EN = '+json.dumps(enrows,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
edit(asset/'index.html',[('<script src="data-en-a.js"></script>',''),('<script src="data-en-b.js"></script>','')])
(root/'corpus-manifest.json').write_text(json.dumps({'ukrainian':report,'english_titles':[x['title'] for x in en]},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
# Use the supplied artwork if it is present; the template vector remains a temporary development icon otherwise.
icon=root/'store-assets/icon.png'
if icon.exists():
    from PIL import Image
    im=Image.open(icon).convert('RGB')
    nodpi=res/'drawable-nodpi';nodpi.mkdir(exist_ok=True)
    im.resize((512,512),Image.Resampling.LANCZOS).save(nodpi/'tertullian_art.png')
    bg=Image.new('RGB',(432,432),(32,24,23))
    bg.paste(im.resize((264,264),Image.Resampling.LANCZOS),(84,84))
    bg.save(nodpi/'tertullian_adaptive.png')
    (res/'drawable/ic_launcher.xml').write_text('<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@drawable/tertullian_art" android:gravity="fill"/>')
    for d in ('drawable-v26','drawable-v33'):
        edit(res/d/'ic_launcher.xml',[('@drawable/ichthys_foreground','@drawable/tertullian_adaptive')])
    edit(res/'values/ichthys_colors.xml',[('#733E2D','#201817')])
    shutil.copy2(nodpi/'tertullian_art.png',asset/'tertullian-icon.png')
    html=(asset/'index.html').read_text(encoding='utf-8')
    html=re.sub(r'(<span class="brand-icon">).*?(</span>)',r'\1<img src="tertullian-icon.png" alt="" width="28" height="28" class="brand-art" decoding="async">\2',html,count=1)
    (asset/'index.html').write_text(html,encoding='utf-8')
with (asset/'style.css').open('a',encoding='utf-8') as fp:
    fp.write("\n/* Keep raster artwork within the same fixed 28px slot as the template SVG. */\n.top-inner .brand-icon{width:28px;height:28px;min-width:28px;max-width:28px;min-height:28px;max-height:28px;flex:0 0 28px;overflow:hidden;border-radius:6px;contain:layout paint}\n.top-inner .brand-icon .brand-art{display:block;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain}\n@media(max-width:390px){.top-inner .brand-icon{width:24px;height:24px;min-width:24px;max-width:24px;min-height:24px;max-height:24px;flex-basis:24px}}\n@media(max-width:340px){.top-inner .brand-icon{width:22px;height:22px;min-width:22px;max-width:22px;min-height:22px;max-height:22px;flex-basis:22px}}\n")
print(f'Imported {len(report)} Ukrainian reading units, {sum(x["chapters"] for x in report)} chapters; {len(en)} English reading units.')
