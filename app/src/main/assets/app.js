'use strict';
const hasEnglish=Array.isArray(window.BOOKS_EN)&&window.BOOKS_EN.length>0;
function initialLanguage(){let saved='';try{saved=localStorage.getItem('tertullian-language')||''}catch(_){}try{const native=window.FathersAndroid;if(native&&typeof native.getLanguage==='function'){const value=native.getLanguage();if(value==='en'||value==='uk')saved=value}}catch(_){}return hasEnglish&&saved==='en'?'en':'uk'}
let language=initialLanguage(), english=language==='en';
const translations={"Тертуліан":"Tertullian","Назад":"Back","Вигляд читання":"Reading appearance","Повноекранне читання. Для виходу торкніться тексту або натисніть Назад":"Full-screen reading. Tap the text or press Back to exit","Про видання":"About the edition","Вийти з повноекранного читання":"Exit full-screen reading","Основна навігація":"Main navigation","Бібліотека":"Library","Пошук":"Search","Закладки":"Bookmarks","Читати":"Read","Продовжити читання":"Continue reading","Повернутися до збереженого місця":"Return to saved position","Зміст":"Contents","Закладку видалено":"Bookmark removed","Закладку збережено":"Bookmark saved","Видалити закладку":"Remove bookmark","Додати закладку":"Add bookmark","Скопійовано":"Copied","Не вдалося скопіювати":"Could not copy","Не вдалося поділитися":"Could not share","Поширення доступне в Android-застосунку":"Sharing is available in the Android app","Дії з уривком":"Passage actions","Копіювати":"Copy","Поділитися":"Share","Перейти до глави":"Go to chapter","‹ Попередній":"‹ Previous","Наступний ›":"Next ›","Далі":"Next","Введіть щонайменше два символи.":"Enter at least two characters.","Знайдено: ":"Found: "," • показано перші 120":" • showing first 120","Нічого не знайдено.":"No results.","У всіх текстах":"All texts","Слово або фраза":"Word or phrase","Збережені уривки":"Saved passages","Тут з’являться уривки, які ви додасте під час читання.":"Passages you bookmark while reading will appear here.","Налаштування":"Settings","Комфорт читання":"Reading preferences","Тема":"Theme","Системна":"System","Світла":"Light","Темна":"Dark","Сепія":"Sepia","Шрифт":"Font","Книжковий":"Serif","Сучасний":"Sans serif","Розмір":"Size","Міжрядковий інтервал":"Line spacing","Попередній перегляд":"Preview","Надія є для душі міцним якорем.":"Hope is a firm anchor for the soul.","Розробник: Василь Шлемко.":"Developer: Vasyl Shlemko.","Версія 1.0.3":"Version 1.0.3","Про застосунок":"About the app"};
const t=s=>english?(translations[s]||s):s;
const languageButton=document.getElementById('language');
const chromeLabels=Array.from(document.querySelectorAll('[aria-label]'),e=>[e,e.getAttribute('aria-label')]);
function stateKey(){return english?'tertullian-v2-en':'tertullian-v2'}
function localizeChrome(){
 document.documentElement.lang=language;
 document.title=t('Тертуліан');
 document.querySelector('.brand-title').textContent=document.title;
 for(const [e,label] of chromeLabels)e.setAttribute('aria-label',t(label));
 languageButton.textContent=english?'UA':'EN';languageButton.title=english?'Українська':'English';
 languageButton.setAttribute('aria-label',english?'Switch to Ukrainian':'Перемкнути на англійську');
 languageButton.hidden=!hasEnglish;
 try{localStorage.setItem('tertullian-language',language)}catch(_){}
 try{if(window.FathersAndroid&&typeof window.FathersAndroid.setLanguage==='function')window.FathersAndroid.setLanguage(language)}catch(_){}
}
localizeChrome();
const chapterPattern=/^\s*(?:Chapter\s+[IVXLCDM\d]+\b|(?:Глава|Розділ)\s+[IVXLCDM\d]+|\d+[.]\s*$|[IVXLCDM]+[.]?\s*$)/iu;

const main=document.getElementById('main'),nav=document.getElementById('nav'),back=document.getElementById('back');
let books=[],byId=new Map(),leaves=[],paragraphs=new Map();
const children=id=>books.filter(b=>b.parent===id);
function walk(id){for(const b of children(id)){if(b.text)leaves.push(b);walk(b.id)}}
const rawParse=b=>english?b.text.split(/\n\s*\n/).filter(s=>s.trim()):b.text.replace(/\r\n?/g,'\n').split(/\n\s*\n/).flatMap(s=>s.split(/\n(?=\s*(?:Глава\s+[IVXLCDM\d]+|Розділ\s+[IVXLCDM\d]+|\d+[.:]\s))/u)).filter(s=>s.trim());
const parse=b=>rawParse(b).map(p=>formatParagraph(p,english));
const editorial=new Map();
function loadCorpus(){const source=english?window.BOOKS_EN:window.BOOKS;books=source.map(b=>({...b}));if(books.some(b=>b.id===800&&b.parent===-1)){const labels=english?['Apologetic works','Doctrinal and polemical works','Sacraments and spiritual life','Christian ethics and discipline']:['Апологетичні твори','Догматичні та полемічні твори','Таїнства та духовне життя','Християнська етика та дисципліна'];const uk={1:1,2:1,3:1,4:4,5:1,6:3,7:2,8:3,9:2,10:2,11:1,12:2,13:2,14:2};const en={801:1,802:1,803:3,804:3};books=books.filter(b=>b.id!==800);for(const b of books){if(b.parent===800)b.parent=900000+(english?en[b.id]:uk[Math.floor(b.id/1000)]||1)}const present=new Set(books.map(b=>b.parent));books=[...labels.map((title,i)=>({id:900001+i,parent:-1,title,text:''})).filter(b=>present.has(b.id)),...books]}byId=new Map(books.map(b=>[b.id,b]));leaves=[];walk(-1);paragraphs=new Map(leaves.map(b=>[b.id,parse(b)]));editorial.clear();for(const b of leaves)editorial.set(b.id,editorialIndices(rawParse(b),english,b.id))}
loadCorpus();
const defaults={theme:'system',size:23,leading:1.62,font:'serif',last:null,marks:[]};
let state;
function loadState(){
try{state={...defaults,...JSON.parse(localStorage.getItem(stateKey())||'{}')}}catch(e){state={...defaults}};
state.size=Math.max(16,Math.min(34,Number(state.size)||23));state.leading=Math.max(1.3,Math.min(2.2,Number(state.leading)||1.62));if(!['system','light','dark','sepia'].includes(state.theme))state.theme='system';if(!['serif','sans'].includes(state.font))state.font='serif';state.marks=Array.isArray(state.marks)?state.marks.filter(m=>m&&paragraphs.has(m.id)&&Number.isInteger(m.pos)&&m.pos>=0&&m.pos<paragraphs.get(m.id).length):[];if(state.last&&!paragraphs.has(state.last.id))state.last=null;
if(!state.readingScale6){if(state.size===22)state.size=23;state.readingScale6=true;}
}
loadState();
let focusMode=false; const focusButton=document.getElementById('focusReader'), exitFocus=document.getElementById('exitFocus');
const uiIcons={"cross":"<path d=\"M12 2.5v19M8.5 6h7M5.5 10h13M8.5 15.5l7 3\"/>","exit":"<path d=\"M3.5 9H9V3.5M20.5 9H15V3.5M20.5 15H15v5.5M3.5 15H9v5.5\"/>","fullscreen":"<path d=\"M3.5 9V3.5H9M15 3.5h5.5V9M20.5 15v5.5H15M9 20.5H3.5V15M8 10h8M8 14h8\"/>","fathers":"<path d=\"M2.5 12C7.5 5.4 13.1 5.5 21.5 17.5M2.5 12C7.5 18.6 13.1 18.5 21.5 6.5\"/>","reader":"<path d=\"M12 5.4C9.1 3.6 5.6 3.1 2.6 4.2v15c3.2-1 6.6-.6 9.4 1.4 2.8-2 6.2-2.4 9.4-1.4v-15c-3-1.1-6.5-.6-9.4 1.2Zm0 0v15.2M5.5 8.3c1.4-.1 2.6.1 3.8.7M5.5 12c1.4-.1 2.6.1 3.8.7M5.5 15.7c1.4-.1 2.6.1 3.8.7M14.7 9c1.2-.6 2.4-.8 3.8-.7M14.7 12.7c1.2-.6 2.4-.8 3.8-.7M14.7 16.4c1.2-.6 2.4-.8 3.8-.7\"/>","books":"<rect x=\"3\" y=\"4.5\" width=\"4.4\" height=\"15\" rx=\"1\"/><rect x=\"9.1\" y=\"3.3\" width=\"4.4\" height=\"16.2\" rx=\"1\"/><path d=\"m15.4 5.5 3.9-.9 3 13.8-3.9.9zM3 8h4.4m-4.4 8h4.4M9.1 7h4.4m-4.4 9h4.4m2.7-7.4 3.9-.9m-2.2 8.4 3.9-.9\"/>","search":"<circle cx=\"10.6\" cy=\"10.6\" r=\"6.8\"/><path d=\"m15.5 15.5 5.2 5.2\"/>","saved":"<path d=\"M7 3.5h10A1.5 1.5 0 0 1 18.5 5v15l-6.5-4.5L5.5 20V5A1.5 1.5 0 0 1 7 3.5ZM9 7.7h6\"/>","info":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M11 11h1v5.5m-1.5 0h3\"/><circle cx=\"12\" cy=\"7.5\" r=\".8\" fill=\"currentColor\" stroke=\"none\"/>","next":"<path d=\"m9 5.5 6.5 6.5L9 18.5\"/>","prev":"<path d=\"M15 5.5 8.5 12l6.5 6.5\"/>","down":"<path d=\"m5.5 9 6.5 6.5L18.5 9\"/>","close":"<path d=\"m6 6 12 12M18 6 6 18\"/>","copy":"<rect x=\"8.5\" y=\"7.5\" width=\"11.5\" height=\"13\" rx=\"2\"/><path d=\"M15.5 7.5V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9.5a2 2 0 0 0 2 2h2.5\"/>","share":"<path d=\"m7.6 10.9 8.4-4.6m-8.4 6.8 8.4 4.6\"/><circle cx=\"5.3\" cy=\"12\" r=\"2.6\"/><circle cx=\"18.3\" cy=\"5\" r=\"2.6\"/><circle cx=\"18.3\" cy=\"19\" r=\"2.6\"/>","scan":"<path d=\"M6.5 3.5h7l5.5 5.5v9.5a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2ZM13.5 3.5V9H19M8.5 13h7M8.5 16.5h7\"/>","logo":"<path d=\"M12 5.4C9.1 3.6 5.6 3.1 2.6 4.2v15c3.2-1 6.6-.6 9.4 1.4 2.8-2 6.2-2.4 9.4-1.4v-15c-3-1.1-6.5-.6-9.4 1.2Zm0 0v15.2\"/><path d=\"M7.4 6.5v10.1M5.9 8.4h3M4.9 11h5M5.8 13.8l3.2 1.5\" stroke-width=\"1.35\"/><path d=\"M14.7 9c1.2-.6 2.4-.8 3.8-.7M14.7 12.7c1.2-.6 2.4-.8 3.8-.7M14.7 16.4c1.2-.6 2.4-.8 3.8-.7\"/>","appearance":"<path d=\"M2.7 18.5 8.2 5l5.5 13.5M4.6 14h7.2M16 12h2.2a3 3 0 0 1 3 3v3.5h-3.5a2 2 0 1 1 0-4h3.5\"/>"};
function uiIcon(name){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','ico');s.setAttribute('aria-hidden','true');s.innerHTML=uiIcons[name]||'';return s}
function setLabel(b,name,label){b.replaceChildren(uiIcon(name),document.createTextNode(label));return b}
function readingTop(){return focusMode?main.getBoundingClientRect().top:document.querySelector('.top').getBoundingClientRect().bottom}
function readingAnchor(){if(route.view!=='reader')return null;const top=readingTop();const p=Array.from(main.querySelectorAll('.para')).find(x=>x.getBoundingClientRect().bottom>top+1);return p?{index:p.dataset.index,offset:p.getBoundingClientRect().top-top}:null}
function restoreAnchor(anchor){if(!anchor||route.view!=='reader')return;const p=paragraphNode(anchor.index);if(p)main.scrollTop+=p.getBoundingClientRect().top-readingTop()-anchor.offset}
let safeInsets=[0,0];
window.updateSafeInsets=function(top,bottom){top=Math.max(0,Number(top)||0);bottom=Math.max(0,Number(bottom)||0);if(top===safeInsets[0]&&bottom===safeInsets[1])return;const anchor=main.scrollTop>1?readingAnchor():null;safeInsets=[top,bottom];document.documentElement.style.setProperty('--safe-top',top+'px');document.documentElement.style.setProperty('--safe-bottom',bottom+'px');if(!focusMode)restoreAnchor(anchor)};
let route={view:'library'}, stack=[], searchTerm='', toastTimer, scrollTimer, selection=null;
function persist(){try{localStorage.setItem(stateKey(),JSON.stringify(state))}catch(e){}}
function theme(){document.body.dataset.theme=state.theme==='system'?(((window.FathersAndroid&&typeof window.FathersAndroid.systemDark==='function')?window.FathersAndroid.systemDark():matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'):state.theme;if(window.FathersAndroid&&typeof window.FathersAndroid.theme==='function')window.FathersAndroid.theme(document.body.dataset.theme);document.documentElement.style.setProperty('--size',state.size+'px');document.documentElement.style.setProperty('--leading',state.leading);document.documentElement.style.setProperty('--reader',state.font==='sans'?'system-ui,sans-serif':"Georgia,'Noto Serif',serif")}
const mq=matchMedia('(prefers-color-scheme: dark)');if(mq.addEventListener)mq.addEventListener('change',theme);else if(mq.addListener)mq.addListener(theme);theme();persist();
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function button(text,cls,fn){const b=el('button',cls,text);b.type='button';b.onclick=fn;return b}
function append(parent,...nodes){parent.append(...nodes);return parent}
function heading(t,sub){const e=el('section');if(sub)e.append(el('p','eyebrow',sub));e.append(el('h1','',t));return e}
function toast(t){const e=document.getElementById('toast');e.textContent=t;e.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.hidden=true,2200)}
function saveReading(){if(route.view!=='reader')return;const b=byId.get(route.id);if(!b)return;let pos=0;const top=readingTop();for(const p of main.querySelectorAll('.para')){if(p.getBoundingClientRect().bottom>top+15){pos=Number(p.dataset.index);break}}const a=main.scrollTop<=1?null:readingAnchor();state.last={id:b.id,pos,scroll:main.scrollTop,anchor:a};persist()}
window.saveReading=saveReading;
function go(r,{replace=false,root=false}={}){saveReading();clearTimeout(scrollTimer);if(root)stack=[];else if(!replace)stack.push({...route,scroll:main.scrollTop,anchor:main.scrollTop<=1?null:readingAnchor()});route=r;render()}
function appBack(){if(focusMode){toggleFocus(false);return true}if(route.view==='reader'&&selection!==null){clearParagraphSelection();return true}if(!stack.length){if(route.view==='library')return false;go({view:'library'},{root:true});return true}saveReading();route=stack.pop();render();return true}window.appBack=appBack;back.onclick=appBack;
function openBook(id,pos,query){const b=byId.get(id);if(!b)return;go(b.text?{view:'reader',id,pos,query}:{view:'group',id})}
function icon(d){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','ico');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',d);s.append(p);return s}
function dateFor(b){return ''}
function item(b,subtitle,fn){const d=el('div','desc');d.append(el('strong','',b.title));const date=dateFor(b);if(date||subtitle){const details=el('small','item-meta');if(date)details.append(el('span','historical-date',date));if(date&&subtitle)details.append(document.createTextNode(' · '));if(subtitle)details.append(document.createTextNode(subtitle));d.append(details)}const btn=button('','item',fn||(()=>openBook(b.id)));const symbol=el('span','symbol'),chev=el('span','chev');symbol.append(icon(b.text?'M4 4h12a3 3 0 0 1 3 3v14H6a2 2 0 0 1-2-2zM4 17h15M8 8h7M8 11h7':'M3 5c4-1 7 0 9 2 2-2 5-3 9-2v14c-4-1-7 0-9 2-2-2-5-3-9-2zM12 7v14'));chev.append(icon('m9 18 6-6-6-6'));append(btn,symbol,d,chev);return btn}
function plural(n,forms){const tens=n%100,ones=n%10;return forms[tens>=11&&tens<=14?2:ones===1?0:ones>=2&&ones<=4?1:2]}
function groupLabel(b){if(b.text)return t('Читати');const n=children(b.id).length,category=b.parent===-1;if(english)return n+' '+(category?(n===1?'work':'works'):(n===1?'book':'books'));return n+' '+plural(n,category?['твір','твори','творів']:['книга','книги','книг'])}
function listing(arr){const box=el('div','listbox');for(const b of arr)box.append(item(b,groupLabel(b)));return box}
function library(){main.append(heading(t('Бібліотека')),listing(children(-1)))}
function insideGroup(id,groupId){for(let b=byId.get(id);b&&b.parent!==-1;b=byId.get(b.parent)){if(b.parent===groupId)return true}return false}
function group(){const b=byId.get(route.id);if(!b){go({view:'library'},{root:true});return}main.append(heading(b.title,groupLabel(b)),listing(children(b.id)));if(state.last&&paragraphs.has(state.last.id)&&insideGroup(state.last.id,b.id)){const last={...state.last};const p=el('section','panel resume-panel');append(p,el('p','eyebrow',t('Продовжити читання')),item(byId.get(last.id),t('Повернутися до збереженого місця'),()=>go({view:'reader',id:last.id,pos:last.pos,scroll:last.scroll,anchor:last.anchor})));main.append(p)}}
function openContents(parent){saveReading();clearTimeout(scrollTimer);const chain=[];for(let p=parent;p;p=byId.get(p.parent))chain.unshift({view:'group',id:p.id});stack=[{view:'library'},...chain.slice(0,-1)];route=chain.length?chain[chain.length-1]:{view:'library'};if(!chain.length)stack=[];render()}
function paragraphNode(index){const p=main.querySelector('[data-index="'+index+'"]');const details=p&&p.closest('details');if(details)details.open=true;return p}
function marked(id,i){return state.marks.some(m=>m.id===id&&m.pos===i)}
function mark(id,i){const exists=marked(id,i);state.marks=exists?state.marks.filter(m=>m.id!==id||m.pos!==i):[...state.marks,{id,pos:i,date:Date.now()}];persist();if(route.view==='reader'){const p=main.querySelector('[data-index="'+i+'"]');if(p)p.classList.toggle('saved',!exists);refreshMark()}toast(exists?t('Закладку видалено'):t('Закладку збережено'))}
function iconAction(name,label,fn){const b=button('','icon paragraph-action',fn);b.append(uiIcon(name));b.setAttribute('aria-label',label);b.title=label;return b}
function refreshMark(){const b=document.getElementById('addmark');if(!b||selection===null)return;const saved=marked(route.id,selection),label=saved?t('Видалити закладку'):t('Додати закладку');b.setAttribute('aria-label',label);b.title=label;b.setAttribute('aria-pressed',String(saved))}

function authorFor(b){return english?'Tertullian':'Тертуліан';}
function citedPassage(text,b,first,last=first){
 const parts=paragraphs.get(b.id)||[];
 function chapterAt(i){
  for(let j=Math.min(i,parts.length-1);j>=0;j--){
   const info=chapterInfo(parts[j],english);if(info)return info.label;
  }
  return '';
 }
 const a=chapterAt(first),z=chapterAt(last),chapter=a&&z&&a!==z?a+' – '+z:a||z;
 return text.trim()+'\n\n— '+[authorFor(b),b.title,chapter].filter(Boolean).join(', ')+'.';
}
function selectedCitation(){
 if(route.view!=='reader')return null;
 const article=main.querySelector('.reading'),s=window.getSelection();
 if(!article||!s||s.isCollapsed||!s.rangeCount)return null;
 const range=s.getRangeAt(0),text=s.toString().trim();
 if(!text||!article.contains(range.startContainer)||!article.contains(range.endContainer))return null;
 const nodes=Array.from(article.querySelectorAll('.para')).filter(p=>range.intersectsNode(p));
 if(!nodes.length)return null;
 return citedPassage(text,byId.get(route.id),Number(nodes[0].dataset.index),Number(nodes[nodes.length-1].dataset.index));
}
document.addEventListener('copy',e=>{
 const quote=selectedCitation();
 if(quote&&e.clipboardData){e.clipboardData.setData('text/plain',quote);e.preventDefault()}
});
window.copySelectedPassage=function(action){
 const quote=selectedCitation(),native=window.FathersAndroid;
 if(!quote||!native||!['copy','share'].includes(action)||typeof native[action]!=='function')return false;
 native[action](quote);window.getSelection().removeAllRanges();return true;
};

async function copyParagraph(text){if(window.FathersAndroid&&typeof window.FathersAndroid.copy==='function'){window.FathersAndroid.copy(text);return}try{if(navigator.clipboard){await navigator.clipboard.writeText(text);toast(t('Скопійовано'));return}}catch(_){}const area=el('textarea');area.value=text;area.style.position='fixed';area.style.opacity='0';document.body.append(area);area.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}area.remove();toast(ok?t('Скопійовано'):t('Не вдалося скопіювати'))}
async function shareParagraph(text){if(window.FathersAndroid&&typeof window.FathersAndroid.share==='function'){window.FathersAndroid.share(text);return}if(navigator.share){try{await navigator.share({text})}catch(e){if(e.name!=='AbortError')toast(t('Не вдалося поділитися'))}return}toast(t('Поширення доступне в Android-застосунку'))}
function clearParagraphSelection(){const anchor=readingAnchor();selection=null;main.querySelectorAll('.para.selected').forEach(p=>p.classList.remove('selected'));const actions=document.getElementById('paragraphActions');if(actions)actions.remove();restoreAnchor(anchor)}
function norm(s){return s.toLocaleLowerCase(language).replace(/[’ʼ‘`]/g,"'").replace(/\u00a0/g,' ')}
function highlight(parent,s,q){if(!q){parent.textContent=s;return}const n=norm(s),find=norm(q);let start=0,i;while((i=n.indexOf(find,start))>=0){parent.append(document.createTextNode(s.slice(start,i)),el('mark','',s.slice(i,i+find.length)));start=i+find.length}parent.append(document.createTextNode(s.slice(start)))}
function reader(){const b=byId.get(route.id);selection=null;const h=el('section','reader-head');const parent=byId.get(b.parent);append(h,el('p','eyebrow',[authorFor(b),dateFor(b)].filter(Boolean).join(' · ')),el('h1','',b.title));const tools=el('div','toolbar'),actions=el('div','paragraph-actions');actions.id='paragraphActions';actions.setAttribute('role','group');actions.setAttribute('aria-label',t('Дії з уривком'));const partsText=paragraphs.get(b.id);const selectedText=()=>selection===null?'':partsText[selection];const copy=iconAction('copy',t('Копіювати'),()=>{const text=selectedText();if(text)copyParagraph(citedPassage(text,b,selection))});copy.id='copyParagraph';const share=iconAction('share',t('Поділитися'),()=>{const text=selectedText();if(text)shareParagraph(citedPassage(text,b,selection))});share.id='shareParagraph';const add=iconAction('saved',t('Додати закладку'),()=>{if(selection!==null)mark(b.id,selection)});add.id='addmark';add.setAttribute('aria-pressed','false');actions.append(copy,share,add);append(tools,setLabel(button('','chip',()=>openContents(parent)),'books',t('Зміст')));const parts=paragraphs.get(b.id), notes=editorial.get(b.id)||new Set(), jumps=parts.map((p,i)=>({info:chapterInfo(p,english),i})).filter(x=>x.info&&!notes.has(x.i));if(jumps.length>1){const select=el('select','chip chapter-picker');select.setAttribute('aria-label',t('Перейти до глави'));select.append(el('option','',t('Перейти до глави')));select.options[0].value='';for(const x of jumps){const o=el('option','',x.info.label);o.value=x.i;select.append(o)}select.onchange=()=>{if(select.value!==''){const target=paragraphNode(select.value);if(target)target.scrollIntoView({block:'start'});select.value='';saveReading()}};tools.append(select)}h.append(tools);const article=el('article','reading'),notesPanel=el('details','edition-notes');notesPanel.append(el('summary','',english?'Sources and editorial notes':'Джерела та примітки'));parts.forEach((s,i)=>{const info=chapterInfo(s,english),isNote=notes.has(i);const p=el('p','para'+(info&&!isNote?' heading':'')+(isNote?' editorial-note':'')+(marked(b.id,i)?' saved':''));p.dataset.index=i;if(info&&!isNote){const label=el('span','chapter-label');highlight(label,info.label,route.query);p.append(label);if(info.title){const title=el('span','chapter-title');highlight(title,info.title,route.query);p.append(title)}}else highlight(p,s,route.query);p.onclick=()=>{if(focusMode||window.getSelection().toString().trim())return;if(selection===i){clearParagraphSelection();return}const anchor=readingAnchor();selection=i;main.querySelectorAll('.para.selected,.para.flash').forEach(x=>x.classList.remove('selected','flash'));p.classList.add('selected');p.after(actions);restoreAnchor(anchor);refreshMark()};(isNote?notesPanel:article).append(p)});if(notes.size)article.append(notesPanel);const f=el('div','reader-foot'),idx=leaves.findIndex(x=>x.id===b.id);const prev=button(t('‹ Попередній'),'chip',()=>go({view:'reader',id:leaves[idx-1].id},{replace:true})),next=button(t('Наступний ›'),'chip',()=>go({view:'reader',id:leaves[idx+1].id},{replace:true}));setLabel(prev,'prev',t('Назад'));next.replaceChildren(document.createTextNode(t('Далі')),uiIcon('next'));prev.disabled=idx===0;next.disabled=idx===leaves.length-1;append(f,prev,next);main.append(h,article,f)}
function results(q,out){out.replaceChildren();q=q.trim();if(q.length<2){out.append(el('p','empty',t('Введіть щонайменше два символи.')));return}let count=0;const box=el('div','listbox');for(const b of leaves){const list=paragraphs.get(b.id);for(let i=0;i<list.length;i++){if(editorial.get(b.id)?.has(i))continue;const s=list[i],pos=norm(s).indexOf(norm(q));if(pos<0&&!(i===0&&norm(b.title).includes(norm(q))))continue;count++;if(count>120)continue;const btn=button('','result',()=>openBook(b.id,i,q));append(btn,el('strong','',b.title));const p=el('p'),from=Math.max(0,pos-55),to=Math.min(s.length,Math.max(pos,0)+q.length+110);highlight(p,(from?'…':'')+s.slice(from,to)+(to<s.length?'…':''),q);btn.append(p);box.append(btn)}}out.append(el('p','muted',count?t('Знайдено: ')+count+(count>120?t(' • показано перші 120'):''):t('Нічого не знайдено.')));if(count)out.append(box)}
function search(){const h=heading(t('Пошук'),t('У всіх текстах')),input=el('input','searchbox'),out=el('section');input.type='search';input.placeholder=t('Слово або фраза');input.setAttribute('aria-label',t('Пошук'));input.value=searchTerm;let timer;input.oninput=()=>{searchTerm=input.value;clearTimeout(timer);timer=setTimeout(()=>results(searchTerm,out),120)};h.append(input);main.append(h,out);results(searchTerm,out)}
function bookmarks(){main.append(heading(t('Закладки'),t('Збережені уривки')));if(!state.marks.length){main.append(el('p','empty',t('Тут з’являться уривки, які ви додасте під час читання.')));return}const box=el('div','listbox');for(const m of [...state.marks].reverse()){const b=byId.get(m.id);if(!b)continue;const row=el('div','bookmark-row');const excerpt=(paragraphs.get(m.id)[m.pos]||'').trim().slice(0,115);append(row,item(b,excerpt,()=>openBook(m.id,m.pos)),button('×','delete',()=>{mark(m.id,m.pos);render()}));box.append(row)}main.append(box)}
function editionCredits(){const panel=el('section','panel edition-credits');append(panel,el('h2','',english?'Translation and edition':'Переклад та видання'),el('p','',english?'Ukrainian texts: Tertullian Ukrainian translation project, compiled by Vasyl Shlemko, 2026. The corpus is undergoing editorial review. Against Marcion, Book IV, is incomplete.':'Українські тексти: проєкт перекладу праць Тертуліана, упорядник Василь Шлемко, 2026. Корпус проходить редакційне опрацювання. IV книга «Проти Маркіона» перекладена частково.'),el('p','',english?'English texts: Ante-Nicene Fathers, volumes III–IV (1885), historical translations by S. Thelwall, P. Holmes and others; digitized by the Tertullian Project.':'Англійські тексти: Ante-Nicene Fathers, томи III–IV (1885), історичні переклади С. Телволла, П. Голмса та інших; цифрове видання Tertullian Project.'));return panel}
let updateStatus={status:'idle'};
function updateText(uk,en){return english?en:uk}
function drawUpdatePanel(){
 const status=document.getElementById('update-status'),check=document.getElementById('check-update'),download=document.getElementById('download-update');
 if(!status)return;
 const messages={
  idle:updateText('Автоматична перевірка раз на добу.','Automatic check once a day.'),
  checking:updateText('Перевірка…','Checking…'),
  current:updateText('Встановлено актуальну версію.','You have the latest version.'),
  available:updateText('Доступне оновлення: ','Update available: ')+(updateStatus.version||''),
  error:updateText('Не вдалося перевірити. Спробуйте пізніше.','Could not check. Try again later.')
 };
 status.textContent=messages[updateStatus.status]||messages.idle;
 if(updateStatus.checkedAt&&updateStatus.status!=='checking'){
  const date=new Date(updateStatus.checkedAt);
  if(!Number.isNaN(date.getTime()))status.textContent+=' · '+date.toLocaleDateString(language);
 }
 check.disabled=updateStatus.status==='checking';
 download.hidden=updateStatus.status!=='available';
}
window.onUpdateState=function(value){if(!value||typeof value.status!=='string')return;updateStatus=value;drawUpdatePanel()};
function readUpdateState(){try{if(window.FathersAndroid&&typeof window.FathersAndroid.getUpdateState==='function')window.onUpdateState(JSON.parse(window.FathersAndroid.getUpdateState()))}catch(_){}}
function updatePanel(){
 const native=window.FathersAndroid;
 if(!native||typeof native.checkForUpdates!=='function'||(typeof native.updatesEnabled==='function'&&!native.updatesEnabled()))return document.createDocumentFragment();
 const section=el('section','panel update-panel'),status=el('p','muted');status.id='update-status';
 const check=button(updateText('Перевірити оновлення','Check for updates'),'chip',()=>{window.onUpdateState({status:'checking'});native.checkForUpdates()});check.id='check-update';
 const download=button(updateText('Завантажити оновлення','Download update'),'chip',()=>native.openUpdate());download.id='download-update';
 append(section,el('h2','',updateText('Оновлення','Updates')),status,append(el('div','update-actions'),check,download));
 queueMicrotask(()=>{readUpdateState();drawUpdatePanel()});return section
}
function settings(){main.append(heading(t('Налаштування'),t('Комфорт читання')));const box=el('div','panel');function option(label,key,options){const row=el('label','setting'),s=el('select');for(const [v,t] of options){const o=el('option','',t);o.value=v;s.append(o)}s.value=state[key];s.onchange=()=>{state[key]=s.value;theme();persist()};append(row,el('span','',label),s);box.append(row)}function range(label,key,min,max,step){const row=el('label','setting'),labelEl=el('span','',label+': '+state[key]),r=el('input');r.type='range';r.min=min;r.max=max;r.step=step;r.value=state[key];r.oninput=()=>{state[key]=Number(r.value);labelEl.textContent=label+': '+state[key];theme();persist()};append(row,labelEl,r);box.append(row)}option(t('Тема'),'theme',[['system',t('Системна')],['light',t('Світла')],['dark',t('Темна')],['sepia',t('Сепія')]]);option(t('Шрифт'),'font',[['serif',t('Книжковий')],['sans',t('Сучасний')]]);range(t('Розмір'),'size',16,34,1);range(t('Міжрядковий інтервал'),'leading',1.3,2.2,.05);main.append(box);const p=el('section','panel');append(p,el('p','eyebrow',t('Попередній перегляд')),el('p','preview',t('Надія є для душі міцним якорем.')));main.append(p,updatePanel())}
function privacyPanel(){const panel=el('section','panel privacy-panel');append(panel,el('h2','',english?'Privacy policy':'Політика конфіденційності'),el('p','',english?'Developer: Vasyl Shlemko. No accounts, ads, analytics or tracking. The developer does not collect or share personal data, reading history, search queries or bookmarks. Preferences and reading data stay in private device storage until app data is cleared or the app is uninstalled. Android system backup may retain and restore them. The Google Play edition has no network permission; the GitHub edition checks for updates via HTTPS. GitHub may process technical request data. Sharing a passage or opening the policy uses the app you choose.':'Розробник: Василь Шлемко. Без облікових записів, реклами, аналітики та відстеження. Розробник не збирає та не передає персональні дані, історію читання, пошукові запити чи закладки. Дані читання та налаштування зберігаються локально до очищення даних або видалення застосунка. Системне резервне копіювання Android може їх зберігати та відновлювати. Версія Google Play не має мережевих дозволів; версія GitHub перевіряє оновлення через HTTPS. GitHub може обробляти технічні дані запиту. При поширенні уривка чи відкритті політики використовується обраний вами застосунок.'),button(english?'Full privacy policy and contact':'Повна політика та контакти','chip',()=>{const native=window.FathersAndroid;if(native&&typeof native.openPrivacyPolicy==='function')native.openPrivacyPolicy();else window.open('https://github.com/famous37/tertullian-android/blob/main/PRIVACY.md','_blank','noopener,noreferrer')}));return panel}
function about(){const box=el('section','panel');append(box,el('h2','',t('Тертуліан')),el('p','',t('Розробник: Василь Шлемко.')),el('p','muted',t('Версія 1.0.3')));main.append(heading(t('Про застосунок')),box,updatePanel(),editionCredits(),privacyPanel())}
function render(){if(route.view!=='reader')toggleFocus(false);document.body.classList.remove('is-scrolling');focusButton.hidden=route.view!=='reader';main.replaceChildren();back.hidden=!stack.length&&['library','search','bookmarks'].includes(route.view);nav.hidden=false;document.body.classList.toggle('reader-mode',route.view==='reader');for(const b of nav.querySelectorAll('button')){if(b.dataset.view===(['group','reader'].includes(route.view)?'library':route.view))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}const views={library,group,reader,search,bookmarks,settings,about};(views[route.view]||library)();main.classList.remove('entering');void main.offsetWidth;if(route.view!=='reader'||!route.anchor)main.classList.add('entering');main.scrollTop=0;if(route.anchor&&route.view==='reader')restoreAnchor(route.anchor);else if(route.scroll!==undefined)main.scrollTop=route.scroll;else if(route.view==='reader'&&route.pos!==undefined){const p=paragraphNode(route.pos);if(p){p.scrollIntoView({block:'start'});if(route.query)p.classList.add('flash')}}if(route.view==='reader'){orientationAnchor=readingAnchor();saveReading()}}
function toggleFocus(value){const active=Boolean(value&&route.view==='reader');if(active===focusMode)return;const anchor=main.scrollTop>1?readingAnchor():null;focusMode=active;document.body.classList.toggle('focus-reader',focusMode);focusButton.setAttribute('aria-pressed',String(focusMode));exitFocus.hidden=!focusMode;if(focusMode){main.querySelectorAll('.para.flash,.para.selected').forEach(p=>p.classList.remove('flash','selected'));const actions=document.getElementById('paragraphActions');if(actions)actions.remove();selection=null;main.focus({preventScroll:true})}restoreAnchor(anchor);if(window.FathersAndroid&&typeof window.FathersAndroid.fullscreen==='function')window.FathersAndroid.fullscreen(focusMode);saveReading()}
focusButton.onclick=()=>toggleFocus(true);exitFocus.onclick=()=>toggleFocus(false);
main.addEventListener('click',e=>{if(focusMode&&!window.getSelection().toString().trim())toggleFocus(false)});
let orientationAnchor=null;main.addEventListener('scroll',()=>{if(route.view==='reader')orientationAnchor=readingAnchor()},{passive:true});
let layoutWide=matchMedia('(orientation: landscape)').matches;window.addEventListener('resize',()=>{const wide=matchMedia('(orientation: landscape)').matches;if(wide!==layoutWide){layoutWide=wide;const anchor=orientationAnchor;requestAnimationFrame(()=>{restoreAnchor(anchor);orientationAnchor=readingAnchor();saveReading()})}});
let chromeTimer;main.addEventListener('scroll',()=>{document.body.classList.add('is-scrolling');clearTimeout(chromeTimer);chromeTimer=setTimeout(()=>document.body.classList.remove('is-scrolling'),180);if(route.view==='reader'){clearTimeout(scrollTimer);scrollTimer=setTimeout(saveReading,200)}});window.addEventListener('pagehide',saveReading);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveReading()});nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(route.view!==b.dataset.view)go({view:b.dataset.view},{root:true})});document.getElementById('topSettings').onclick=()=>{if(route.view!=='settings')go({view:'settings'})};document.getElementById('topAbout').onclick=()=>{if(route.view!=='about')go({view:'about'})};render();

// Switch the document in place: Android WebView blocks page navigations.
function switchLanguage(next){
 if(!hasEnglish||next===language||!['uk','en'].includes(next))return;
 saveReading();persist();clearTimeout(scrollTimer);clearTimeout(toastTimer);clearTimeout(chromeTimer);
 document.getElementById('toast').hidden=true;
 if(focusMode)toggleFocus(false);
 const appearance={theme:state.theme,size:state.size,leading:state.leading,font:state.font};
 language=next;english=next==='en';loadCorpus();loadState();Object.assign(state,appearance);
 const previous=route.view;
 route={view:['search','bookmarks','settings','about'].includes(previous)?previous:'library'};stack=route.view==='library'?[]:[{view:'library'}];searchTerm='';selection=null;orientationAnchor=null;
 localizeChrome();theme();persist();render();
}
languageButton.onclick=()=>switchLanguage(english?'uk':'en');
