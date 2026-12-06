'use strict';
// Presentation-only normalization. Original corpus files and paragraph IDs are preserved.
const chapterPrefix=/^\s*(?:(?:Chap(?:ter)?[.,]?)\s+([IVXLCDM]+|\d+)|(?:Глава|Розділ)\s+([IVXLCDM]+|\d+))(?=\s|[.:—–-]|$)/iu;
const bareChapter=/^\s*([IVXLCDM]+|\d+)[.]?\s*$/iu;
function chapterInfo(text,isEnglish){
 const s=String(text||'').trim();
 const m=s.match(chapterPrefix),bare=!m&&s.match(bareChapter);
 if(!m&&!bare)return null;
 const number=(m?(m[1]||m[2]):bare[1]).toUpperCase();
 const label=(isEnglish?'Chapter ':'Розділ ')+number;
 const title=m?s.slice(m[0].length).replace(/^[\s.:—–-]+/u,'').trim():'';
 return {number,label,title};
}
function cleanTypography(text){
 return String(text||'').replace(/[\u00ad\u200b\ufeff]/g,'').replace(/\u00a0/g,' ')
  .replace(/[ \t]*-{2,}[ \t]*/g,' — ')
  .replace(/[ \t]+([,.;:!?])/g,'$1')
  .replace(/[ \t]+([)])/g,'$1').replace(/([(])[ \t]+/g,'$1')
  .replace(/[ \t]{2,}/g,' ').replace(/[ \t]+\n/g,'\n').trim();
}
function formatParagraph(text,isEnglish){
 const info=chapterInfo(text,isEnglish);
 if(info)return info.label+(info.title?'\n'+cleanTypography(info.title):'');
 return cleanTypography(text);
}
function editorialIndices(parts,isEnglish,workId){
 const result=new Set();let postscript=false;
 for(let i=0;i<parts.length;i++){
  const s=parts[i].trim();
  if(isEnglish&&workId===15001&&/^Postscript[.]?$/i.test(s))postscript=true;
  if(postscript||/^(?:[-–—_*=]\s*){3,}$/.test(s)){result.add(i);continue}
  if(isEnglish){
   if(/^(?:Additional paragraphing added for readability\b|Mannamead,\s*March\s+10,\s*1870[.]?|(?:Footnotes|Elucidations|Table of Contents)[.:]?$)/i.test(s))result.add(i);
  }else if(/^(?:Примітк[аи](?:\s+до\b|:|\s*$)|Джерело(?:\s+латинського\s+тексту)?\s*:|Статус\s*:|Робочий переклад(?:\b|[.;:]|\s)|(?:Автор твору|Упорядник українського видання)\s*[—–:]|Кінець(?:\s+(?:твору|першої|другої|третьої|четвертої|п'ятої|книги))(?:[.\s]|$)|https?:\/\/\S+\s*$)/iu.test(s))result.add(i);
 }
 return result;
}

// Hide production metadata without changing paragraph indices.
function technicalNote(text,isEnglish){
 const s=String(text||'').trim();
 if(!s||/^(?:[-–—_*=]\s*){3,}$/.test(s))return true;
 if(isEnglish)return /^(?:Additional paragraphing added for readability|Table of Contents[.:]?$)/i.test(s);
 return /^(?:Статус\s*:|Робочий переклад(?:[.;:]|\s|$)|Первинний переклад(?:[.;:]|\s|$)|Версія вихідного корпусу|Редакційний протокол|Технічна перевірка|Кількість (?:файлів|параграфів|розділів)|Помилок нумерації|Обсяг(?:\s*:|$)|Канонічн(?:ий|і) файл|\d+\s+зафіксованих редакційних замін|Повне звірення друкованого критичного апарату|Незалежна академічна рецензія|(?:Автор твору|Упорядник українського видання)\s*[—–:]|Кінець(?:\s+(?:твору|першої|другої|третьої|четвертої|п'ятої|книги))(?:[.\s]|$))/iu.test(s)||/^[a-f0-9]{40}$/i.test(s)||/^\S+_UA\.txt$/i.test(s);
}
