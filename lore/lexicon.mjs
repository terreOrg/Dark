import {glossary,term} from "./terms.mjs";
import {vocabulary,pronunciation} from "./vocabulary.mjs";
import {lineages} from "./clans.mjs";
import {traditions} from "./arts.mjs";
import {key} from "./folio.mjs";

const map=new Map();
let topic;
for(const line of vocabulary.trim().split("\n")){
  if(line.startsWith("#")){topic=line.slice(1);continue}
  const [en,sound,ru,note]=line.split("|");
  if(map.has(en)||!note||!sound||!ru)throw Error("Invalid headword "+en);
  map.set(en,{en,sound,ru,note,topic,aliases:[]});
}
export const loreCount=map.size;
const glossaryTopic="Game Terms (Игровые термины)";
for(const [label,en] of Object.entries(glossary)){
  const ru=term(label).slice(en.length+2,-1);
  if(!map.has(en))map.set(en,{en,ru,sound:pronunciation[en],note:"",topic:glossaryTopic,aliases:[]});
  const e=map.get(en);
  if(ru!==e.ru&&!e.aliases.includes(ru))e.aliases.push(ru);
}
function connect(en,topic,description,pack,i,label){
  const entry=map.get(en);
  if(!entry)throw Error("Missing "+en);
  Object.assign(entry,{topic,note:description,ref:"@UUID[Compendium.noctis."+pack+".JournalEntry."+key(pack,i)+"]{"+label+"}"});
}
for(const [i,[name,clan]] of Object.entries(lineages).entries()){
  connect(glossary[name],"Clans (Кланы)",clan.epithet+". "+clan.lead,"clans",i,term(name));
}
for(const [i,[name,art]] of Object.entries(traditions).entries()){
  connect(glossary[name],"Disciplines (Дисциплины)",art.lead,"arts",i,term(name));
  for(const [j,power] of art.powers.entries()){
    connect(glossary[power.name],"Powers (Способности)",term(name)+" · "+"●".repeat(j+1)+" · "+power.effect,"arts",i,term(name));
  }
}
export const normalizeWord=s=>s.toLowerCase().replaceAll("ё","е").replaceAll("ö","o").normalize("NFC").replace(/\p{M}/gu,"").replace(/[^a-zа-я0-9]/gu,"");
const sortName=s=>s.replace(/^The /,"");
const compare=new Intl.Collator("en",{numeric:true}).compare;
export const lexicon=[...map.values()].sort((a,b)=>compare(sortName(a.en),sortName(b.en)));
export const topics=[...new Set(lexicon.map(e=>e.topic))].sort(compare);
const safe=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const hint="Кириллица передаёт звучание приблизительно. Ударение отмечено знаком ´ или буквой ё. У имён и заимствований есть варианты.";
function text(e){
  return '<strong lang="en">'+safe(e.en)+'</strong> <span>('+safe(e.ru)+')</span>'+
    '<div class="nx-sound">['+safe(e.sound)+']</div>'+
    (e.note?'<p>'+safe(e.note)+'</p>':'')+
    (e.aliases.length?'<p>На листе также встречается «'+safe(e.aliases.join("», «"))+'».</p>':'');
}
export const lexiconBooks=lexicon.map(e=>{
  const name=e.en+" ("+e.ru+")";
  const content='<section class="nx-journal nx-folio nx-word"><div class="nx-rubric">Liber XI · '+safe(e.topic)+'</div><div class="nx-entry">'+text(e)+'</div>'+
    (e.ref?'<p>'+e.ref+'</p>':'')+'<hr><p><em>'+hint+'</em></p></section>';
  return {name,pages:[[name,content]]};
});
const searchIndex=lexicon.map(e=>[e.en,e.ru,e.sound,...e.aliases].map(normalizeWord));
export function search(query="",category=""){
  const q=normalizeWord(query);
  const hits=[[],[],[]];
  lexicon.forEach((e,i)=>{
    if(category&&category!==e.topic)return;
    const words=searchIndex[i];
    if(!q||words.includes(q))hits[0].push(e);
    else if(words.some(w=>w.startsWith(q)))hits[1].push(e);
    else if(words.some(w=>w.includes(q)))hits[2].push(e);
  });
  return hits.flat();
}
function results(list){
  return list.map(e=>'<article class="nx-entry"><small>'+safe(e.topic)+'</small>'+text(e)+'</article>').join("")||"<p>Совпадений нет. Попробуйте часть слова или выберите все темы.</p>";
}
export function lexiconView(){
  return '<section class="nx-lex"><div class="nx-lookup"><div class="nx-lex-top"><b>Lexicon (Словарь)</b><span role="status" data-lex-count>'+lexicon.length+' / '+lexicon.length+'</span></div>'+
  '<div class="nx-lex-fields"><input type="search" data-lex-search aria-label="Найти термин" placeholder="Sire · сайэр · сир" autocomplete="off"><select data-lex-topic aria-label="Тема"><option value="">All topics (Все темы)</option>'+
  topics.map(t=>'<option>'+safe(t)+'</option>').join("")+'</select></div></div><p class="nx-hint">'+hint+'</p><div data-lex-list>'+results(lexicon)+'</div></section>';
}
export function filterLexicon(root){
  const list=search(root.querySelector("[data-lex-search]").value,root.querySelector("[data-lex-topic]").value);
  root.querySelector("[data-lex-count]").textContent=list.length+" / "+lexicon.length;
  root.querySelector("[data-lex-list]").innerHTML=results(list);
  root.querySelector(".nx-scroll").scrollTop=0;
}
