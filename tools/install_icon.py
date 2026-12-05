#!/usr/bin/env python3
from pathlib import Path
from PIL import Image
import hashlib
root=Path(__file__).resolve().parents[1]
source=root/'store-assets/tertullian-beta1.webp'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='149ee8658296f029a5b87f73286faac93acdba54fe2f64dd961f0df513993be3'
im=Image.open(source).convert('RGB')
assets=root/'app/src/main/assets'
res=root/'app/src/main/res'
out=res/'drawable-nodpi'
out.mkdir(exist_ok=True)
scale=Image.Resampling.LANCZOS
im.resize((512,512),scale).save(root/'store-assets/icon.png')
im.resize((512,512),scale).save(out/'tertullian_art.png')
im.resize((96,96),scale).save(assets/'tertullian-icon.png')
bg=im.getpixel((0,0))
padded=Image.new('RGB',(432,432),bg)
padded.paste(im.resize((336,336),scale),(48,48))
padded.save(out/'tertullian_adaptive.png')
mask=Image.new('RGBA',(432,432),(255,255,255,0))
alpha=im.convert('L').point(lambda x:max(0,min(255,(x-65)*3)))
mask.putalpha(Image.new('L',(432,432),0))
a=mask.getchannel('A');a.paste(alpha.resize((336,336),scale),(48,48));mask.putalpha(a)
mask.save(out/'tertullian_monochrome.png')
(res/'values/ichthys_colors.xml').write_text('<resources><color name="ichthys_background">#%02x%02x%02x</color></resources>\n'%bg,encoding='utf-8')
v33=res/'drawable-v33/ic_launcher.xml'
v33.write_text(v33.read_text().replace('@drawable/anchor_monochrome','@drawable/tertullian_monochrome'),encoding='utf-8')
print('User artwork installed; legacy, adaptive, monochrome and reader icons generated.')
