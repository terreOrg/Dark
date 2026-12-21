import {lexiconView,filterLexicon} from "./lore/lexicon.mjs";
import {term,ruleText} from "./lore/terms.mjs";
import {attrs,skills,clans,roads,roles,discs,backgrounds,generate,derive,example,clamp,score,normalize,harm,pool,weaken,lore,powers,healthNames,labelOf} from "./engine.mjs";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pairs=(obj)=>Object.entries(obj).map(([v,t])=>[v,obj===roads?"Дорога "+t[0]:Array.isArray(t)?t[0]:t]);
const sel=(key,value,list,label="")=>`<label>${term(label)}<select title="${esc(term(list.find(([k])=>String(k)===String(value))?.[1]??""))}" data-choice="${key}">${list.map(([k,v])=>`<option value="${esc(k)}" ${String(value)===String(k)?"selected":""}>${esc(term(v))}</option>`).join("")}</select></label>`;
const num=(key,value,label,min=0,max=99)=>`<label>${term(label)}<input type="number" min="${min}" max="${max}" data-choice="${key}" value="${value}"></label>`;
const btn=(a,t,cls="",title="")=>`<button type="button" class="${cls}" data-do="${a}" title="${esc(title)}">${t}</button>`;
const row=(k,v)=>`<div class="nx-row"><span>${term(k)}</span><b>${esc(v)}</b></div>`;
const title=t=>`<h3>${term(t)}</h3>`;
const section=(label,content,opened=false)=>`<details ${opened?"open":""}><summary>${esc(term(label))}</summary><div>${content}</div></details>`;
const numberList=(min,max)=>Array.from({length:max-min+1},(_,i)=>[i+min,String(i+min)]);
const textField=(key,v,label,big=false)=>`<label>${term(label)}${big?`<textarea rows="4" data-edit="${key}">${esc(v)}</textarea>`:`<input type="text" data-edit="${key}" value="${esc(v)}">`}</label>`;
const tabs=["Лист","Кровь","Бой","История","Генератор","Правила","Lexicon (Словарь)"];
// Keep the two languages together without competing with the rating pips.
const statLabel=label=>esc(label).replace(/^(.*?) (\(.+\))$/,'<span class="nx-en">$1</span> <span class="nx-ru">$2</span>');
const roman=["XII","XI","X","IX","VIII","VII"];
const wounds=["·","/","×","✳"];
export const makeState=()=>({tab:0,params:{a:1,b:3,mod:0,diff:6,wounds:true,spec:false,wp:false,pot:false},opts:{clan:"brujah",role:"guard",rank:2,road:"human",mode:"balanced",sex:"random",name:""},draft:null,generated:null,log:[],issue:"",hit:1,kind:1,sin:5,extra:0});
function dots(key,i,n,max,locked=false){
 return `<span class="nx-dots">${Array.from({length:max},(_,j)=>`<button type="button" data-do="dot:${key}:${i}:${j+1}" class="${j<n?"on":""}" aria-label="${key} ${i+1}, ${j+1}" title="${n} из ${max}" ${locked?"disabled":""}></button>`).join("")}</span>`;
}
function trait(s,key,i,max=5){
 const n=s[key][i],label=labelOf(key,i,s);
 return `<div class="nx-stat">${btn("trait:"+key+":"+i,statLabel(label),"nx-link","Подготовить бросок • "+n)}${dots(key,i,n,max,key==="attr"&&i===5&&s.clan==="nosferatu")}</div>`;
}
function track(key,value,max,label){
 return `<div class="nx-track ${key}"><div><b>${term(label)}</b><span>${value} / ${max}</span></div><div>${btn("pool:"+key+":-1","−","nx-mini")}<i>${Array.from({length:max},(_,j)=>`<em class="${j<value?"on":""}"></em>`).join("")}</i>${btn("pool:"+key+":1","+","nx-mini")}</div></div>`;
}
function roller(s,state){
 const p=state.params;
 let q,why="";
 try{q=pool(s,p)}catch(e){why=e.message}
 const roll=q?weaken(s,q.dice-(p.pot&&p.a===0?s.disc[1]:0)):0;
 const opt=(key,label)=>`<label class="nx-check"><input type="checkbox" data-choice="p.${key}" ${p[key]?"checked":""}>${term(label)}</label>`;
 return `<div class="nx-roller"><div class="nx-pick">${sel("p.a",p.a,[[-1,"Без атрибута"],...pairs(attrs)],"Атрибут")}${sel("p.b",p.b,[[-1,"Без способности"],...pairs(skills)],"Способность")}${num("p.mod",p.mod,"Кубики ±",-30,50)}${num("p.diff",p.diff,"Сложность",2,10)}${btn("roll","Бросить  ·  "+Math.max(0,roll)+"d10","nx-main")}</div>
 <div class="nx-line">${opt("wounds","Ранения")}${opt("spec","Специализация")}${opt("wp","−1 Willpower (Воля)")}${p.a===0&&s.disc[1]?opt("pot","Potence (Могущество) за кровь"):""}<small>${why||("Сложность "+q.diff+(q.special?" · 10 × 2":"")+(p.wounds&&derive(s).penalty?" · раны −"+derive(s).penalty:""))}</small></div></div>`;
}
function main(s,state){
 const d=derive(s), groups=["Физические","Социальные","Ментальные"],gs=["Таланты","Навыки","Знания"];
 return roller(s,state)+`<div class="nx-three">${groups.map((g,k)=>`<div>${title(g)}${[0,1,2].map(j=>trait(s,"attr",k*3+j,d.limit)).join("")}${title(gs[k])}${numberList(0,9).map(([j])=>trait(s,"ability",k*10+j,d.limit)).join("")}</div>`).join("")}</div><p class="nx-foot">${esc(s.special||"Специализации можно указать в «Истории».")} </p>`;
}
function blood(s,state){
 const d=derive(s),list=clans[s.clan][1],other=discs.map((_,i)=>i).filter(i=>!list.includes(i));
 const power=i=>trait(s,"disc",i,d.limit)+`<p>${esc(ruleText(powers[i]))}</p>`+
 (s.disc[i]&&i===2?btn("awe","Awe (Благоговение) · −1 кровь","nx-light"):"")+
 (s.disc[i]&&i===4?btn("command","Command (Приказ) · выбрать сложность","nx-light"):"")+
 (s.disc[i]>=2&&i===9?btn("night","Nocturne (Ноктюрн) · сложность 7","nx-light"):"");
 return `<div class="nx-two"><div>${title("Клановые Дисциплины")}${list.map(power).join("")}${other.filter(i=>s.disc[i]).map(power).join("")}${section("Иные Дисциплины",other.filter(i=>!s.disc[i]).map(i=>trait(s,"disc",i,d.limit)).join(""))}
 ${title("Проклятие")}<p>${esc(clans[s.clan][2])}</p><p><i>${esc(s.mark)}</i></p>${s.clan==="tzimisce"?num("days",s.days,"Дней без родной земли",0,10):""}</div>
 <div>${title("Дорога "+roads[s.road][0])}<p>${roads[s.road][3]}</p>${[0,1,2].map(i=>trait(s,"virtue",i)).join("")}
 <div class="nx-stat">${btn("path","Road (Дорога)","nx-link")}${dots("path",0,s.path,10)}</div>
 ${row("Сложность по ауре",d.aura>0?"+"+d.aura:d.aura)}
 <div class="nx-line">${num("sin",state.sin,"Уровень проступка",1,10)}${btn("sin","Degeneration (Падение)","nx-light")}</div>
 ${title("Дополнения")}${backgrounds.map((_,i)=>trait(s,"bg",i)).join("")}
 <div class="nx-line">${btn("wake","Awakening (Пробуждение) −1","nx-light")}${btn("will","Willpower Roll (Бросок Воли)","nx-light")}</div></div></div>`;
}
function combat(s,state,items){
 const d=derive(s);
 const equipped=items.filter(i=>i.kind==="armor"&&i.worn);
 const armor=Math.max(s.armor,...equipped.map(i=>i.power));
 return `<div class="nx-two"><div>${title("Семь уровней здоровья")}
 <div class="nx-injury">${s.injury.map((v,i)=>btn("wound:"+i,wounds[v],"nx-w"+v,term(healthNames[i+1])+" • изменить")).join("")}</div>
 ${row(d.health,"штраф −"+d.penalty)}<small> / Bashing (Ударный)　 × Lethal (Летальный)　 ✳ Aggravated (Аггравированный)</small>
 <div class="nx-line">${sel("kind",state.kind,[[1,"Ударный"],[2,"Летальный"],[3,"Аггравированный"]],"Урон после поглощения")}${num("hit",state.hit,"Уровни",1,14)}</div>
 <div class="nx-line">${btn("harm","Принять "+(state.kind===1?Math.floor(state.hit/2):state.hit),"nx-main")}${btn("heal","Healing (Лечение) · −1 кровь","nx-light")}</div>
 <p>Ударный урон делится пополам вниз. Для ручной записи нажимайте ячейки. Переполнение и аггравированное лечение определяет ведущий.</p>
 ${title("Поглощение")}<div class="nx-line">${num("armor",s.armor,"Броня вручную",0,10)}${row("Итого броня",armor)}</div>
 <div class="nx-line">${btn("soak","Обычное · "+(s.attr[2]+s.disc[5]+armor),"nx-light")}${btn("aggr","Fortitude (Стойкость) · "+s.disc[5],"nx-light")}</div>
 <p>Доспехи не суммируются. Для особых источников урона проверьте применимость защиты.</p></div>
 <div>${title("Порядок действий")}${btn("init","Initiative (Инициатива)  ·  1d10 "+(d.init>=0?"+ ":"")+d.init,"nx-main")}
 <div class="nx-line">${btn("ready:3","Punch (Кулак)","nx-light")}${btn("ready:15","Blade (Клинок)","nx-light")}${btn("ready:11","Ranged Attack (Стрельба)","nx-light")}${btn("ready:1","Dodge (Уклонение)","nx-light")}</div>
 <p>Атака открывает проверку на листе. Внесите лишние успехи после защиты, затем бросьте урон.</p>
 ${num("extra",state.extra,"Успехи сверх первого",0,40)}<div class="nx-line">${btn("damage:0","Punch (Кулак) · Strength (Сила)","nx-light")}${btn("damage:1","Dagger (Кинжал) · Strength (Сила) + 1","nx-light")}</div>
 ${title("Зверь")}<div class="nx-line">${btn("rage","Frenzy (Ярость)","nx-light")}${btn("fear","Rötschreck (Алый ужас)","nx-light")}${num("p.diff",state.params.diff,"Базовая сложность",2,10)}</div><p>Предел ярости — остаток крови. Для Бруха сложность ярости увеличивается на 2. Серии успехов учитывает ведущий.</p></div></div>
 ${title("Снаряжение")}${items.map(i=>`<div class="nx-line">${btn("open:"+i.id,esc(i.name)+" × "+i.qty,"nx-link")}${i.kind==="weapon"?btn("ready:"+i.skill,term("Атака"),"nx-light")+btn("weapon:"+i.id,term("Урон"),"nx-light"):i.kind==="armor"?btn("wear:"+i.id,i.worn?"Снять":"Надеть","nx-light"):""}${btn("drop:"+i.id,"Убрать","nx-light")}</div>`).join("")}
 <div class="nx-line">${btn("newItem","＋ Добавить предмет","nx-light")}<small>Также доступны записи в разделе «История».</small></div>`;
}
const fields={concept:"Концепция",age:"Возраст",sire:"Сир",nature:"Натура",mask:"Маска",mark:"Проявление проклятия",special:"Специализации и области",flaws:"Достоинства и изъяны",bio:"Предыстория",aim:"Цели и связи",gear:"Имущество и убежище",rituals:"Пути, ритуалы и силы",notes:"Заметки игрока"};
function history(s,name,state){
 const a=state.draft??{...s,name};
 return `<div class="nx-line">${title("Летопись")}${btn("save","Сохранить записи","nx-main")}${btn("cancel","Отменить правки","nx-light")}</div>
 <div class="nx-three">${textField("name",a.name,"Имя")}${sel("clan",a.clan,pairs(clans),"Клан")}${sel("road",a.road,pairs(roads),"Дорога")}</div>
 <div class="nx-two">${Object.entries(fields).map(([k,v],i)=>textField(k,a[k],v,i>=6)).join("")}</div>
 <div class="nx-three">${num("xp",a.xp,"Свободный опыт",0,9999)}${num("spent",a.spent,"Потраченный опыт",0,9999)}${num("maxwill",a.will.max,"Постоянная Воля",1,10)}</div>
 <p>При смене клана сохраняются изученные Дисциплины. Для перераспределения с нуля откройте генератор.</p>${section("Исходный расчёт",`<p>${esc(s.audit||"Ручное заполнение")}</p>`)}`;
}
// A clan illustration is a preview only. Never assign it to the user's actor.
const clanPrint=clan=>"systems/noctis/assets/clans/ink-"+clan+".webp";
function gen(state){
 const o=state.opts,g=state.generated,s=g?.system;
 return `<div class="nx-two nx-gen"><div>${title("Новый каинит")}
 ${textField("newName",o.name,"Имя · пустое поле для случайного имени")}
 <div class="nx-two">${sel("g.sex",o.sex,[["random","Любое"],["0","Мужское"],["1","Женское"]],"Имя по полу")}${sel("g.role",o.role,pairs(roles),"Занятие")}</div>
 ${sel("g.clan",o.clan,pairs(clans),"Клан")}<p>${clans[o.clan][2]}</p>
 ${sel("g.road",o.road,pairs(roads),"Дорога")}<div class="nx-two">${sel("g.rank",o.rank,roman.map((r,i)=>[i,r+" • "+i+" т."]),"Поколение")}${sel("g.mode",o.mode,[["balanced","Ровно"],["varied","Случайно"]],"Распределение")}</div>
 <div class="nx-line">${btn("generate","Создать вариант","nx-main")}${btn("shuffle","Всё случайно","nx-light")}</div>
 ${title("Готовые образы")}<div class="nx-line">${btn("preset:agata","Агата · Brujah (Бруха)","nx-light")}${btn("preset:dietrich","Дитрих · Lasombra (Ласомбра)","nx-light")}</div>
 </div><div>${s?`<div class="nx-result"><img src="${esc(g.art?state.asset(g.art):clanPrint(s.clan))}" alt="${esc(g.art?g.name:term(clans[s.clan][0]))}">${title(esc(g.name))}
 <p>${term(clans[s.clan][0])} · ${esc(term(s.concept))} · ${term("Дорога "+roads[s.road][0])}</p><p>${esc(s.bio)}</p>
 ${row("Кровь",s.blood.value+" / "+s.blood.max)}${row("Воля • Дорога",s.will.max+" • "+s.path)}
 <div class="nx-line">${btn("apply","Записать в лист","nx-main")}${btn("clone","Отдельный герой","nx-light")}</div>
 <p>${esc(s.audit)}</p>${["attr","ability","disc","bg","virtue"].map((k,i)=>section(["Атрибуты","Способности","Дисциплины","Дополнения","Добродетели"][i],s[k].map((v,j)=>v?row(labelOf(k,j,s),v):"").join(""),i===2)).join("")}</div>`:`<div class="nx-seal"><img src="${esc(clanPrint(o.clan))}" alt="${esc(term(clans[o.clan][0]))}"></div>${title("Черновик")}<p>Выберите происхождение и занятие. Вариант появится здесь до записи в лист. Можно перебрать несколько судеб или взять готовый портрет с биографией.</p><p>Генератор не меняет текущего персонажа без подтверждения. Для отдельного актёра нужно право создания.</p>`}</div></div>`;
}
import {books} from "./codex.mjs";
function guide(){
 const names={rules:"За столом",clans:"Кланы",arts:"Дисциплины",roads:"Дороги",traits:"Черты и Дополнения",nature:"Натура и Маска",gifts:"Достоинства и изъяны",rites:"Ритуалы"};
 return '<input type="search" data-search placeholder="Поиск по 151 статье · Auspex или Прорицание…" aria-label="Поиск">'+Object.entries(names).map(([k,label])=>title(label)+books[k].map((e,i)=>section(e.name,e.html??e.pages.map(([h,...lines])=>(e.pages.length>1?title(esc(h)):"")+lines.map(v=>"<p>"+esc(v)+"</p>").join("")).join(""),k==="rules"&&i===0)).join("")).join("");
}
export function card(r){
 const {label,dice,diff,initiative,report}=r;
 return `<article class="nx-card"><b>${esc(label)} · ${initiative?"Initiative (Инициатива)":"Difficulty (Сложность) "+diff}</b><div>${dice.map(n=>`<i title="${initiative?term('Инициатива'):n===1?'One (Единица)':n>=diff?'Success (Успех)':'Miss (Промах)'}" class="${initiative?"":n===1?"miss":n>=diff?"win":""}">${n}</i>`).join("")}</div><strong>${initiative?"Итог "+report.total:report.botch?term("Провал"):report.total?term("Успехи")+" • "+report.total:term("Неудача")}</strong><small>${initiative?"":esc([r.special?"десятки ×2":"",r.auto?"авто +"+r.auto:"",report.ones?"единицы "+report.ones:""].filter(Boolean).join(" · "))}</small></article>`;
}
export function attach(root,state,io){
 const {system:s,name,img,items=[],editable=true}=io.read();
 state.asset=io.asset;
 const d=derive(s),t=state.tab;
 const refresh=(reset=false)=>{
  const top=reset?0:root.querySelector(".nx-scroll")?.scrollTop||0;
  attach(root,state,io);root.querySelector(".nx-scroll").scrollTop=top;
 };
 const flash=msg=>{state.issue=msg;const box=root.querySelector(".nx-msg");if(box)box.textContent=msg;};
 const pages=[()=>main(s,state),()=>blood(s,state),()=>combat(s,state,items),()=>history(s,name,state),()=>gen(state),guide,lexiconView];
 const last=state.log[0];
 root.innerHTML=`<div class="nx-frame"><header class="nx-head"><button type="button" class="nx-face" data-do="portrait" title="Поменять портрет"><img src="${esc(img)}" alt="Портрет"></button>
 <div class="nx-name"><small>V A M P I R E　 ✦　 D A R K　 A G E S</small>
 ${btn("tab:3",esc(name),"nx-namebtn","Изменить имя и историю")}
 <span>${esc(term(clans[s.clan][0]))}　·　${roman[s.bg[0]]} ${term("Поколение")}　·　${esc(term(s.concept||"Неонат"))}</span>
 <div class="nx-meta">${term("Дорога "+roads[s.road][0])} ${s.path}　•　${term(d.health)}　•　XP (Опыт) ${s.xp}</div></div>
 <div class="nx-res">${track("blood",s.blood.value,d.capacity,term("Кровь")+" · "+d.rate+" за ход")}${track("will",s.will.value,s.will.max,"Сила воли")}</div></header>
 <nav>${tabs.map((v,i)=>btn("tab:"+i,term(v),i===t?"active":"")).join("")}</nav>
 <div class="nx-msg" role="status">${esc(state.issue)}</div>
 <div class="nx-scroll">${pages[t]()}</div>
 <footer><span>✦　NOCTIS　 /　 DA20</span>${btn("log",last?esc(last.label)+" · "+(last.report.botch?"Провал":last.initiative?last.report.total:last.report.total+" усп.")+"　⌃":"История бросков　⌃","nx-logbtn")}</footer>
 ${state.showLog?`<div class="nx-log">${btn("log","Закрыть","nx-light")}${state.log.map(card).join("")||"<p>Здесь появятся последние броски этого листа.</p>"}</div>`:""}</div>`;
 const nav=root.querySelector("nav"),active=nav.querySelector(".active");
 if(active)nav.scrollLeft=Math.max(0,active.offsetLeft-nav.offsetLeft-(nav.clientWidth-active.offsetWidth)/2);
 const change=async patch=>{await io.save(patch);};
 const save=()=>change({system:normalize(s)});
 const spend=(key,n)=>{if(s[key].value<n)throw Error(key==="will"?"Недостаточно Воли":"Недостаточно крови");s[key].value-=n};
 const roll=async (q,wp=false,cost=0)=>{
  if(state.busy)return;
  state.busy=true;
  try{
   if(d.down&&!q.safe)throw Error("Персонаж обездвижен. Уточните состояние в разделе «Бой».");
   if(q.diff<2||q.diff>10)throw Error("Итоговая сложность вне диапазона 2–10. Решение за ведущим.");
   if(!q.initiative)q.dice=weaken(s,q.dice);
   if(q.dice<1||q.dice>80)throw Error("Для броска нужен запас от 1 до 80 кубиков.");
   if((wp&&!s.will.value)||cost>s.blood.value)throw Error("Недостаточно крови или Воли.");
   if(wp)q.auto=(q.auto||0)+1;
   const {dice,raw}=await io.dice(q.dice);
   const report=q.initiative?{total:dice[0]+d.init}:score(dice,q.diff,q.special,q.auto,q.safe);
   const r={...q,label:term(q.label),dice,report};
   if(wp||cost){if(wp)spend("will",1);if(cost)spend("blood",cost);state.params.wp=false;state.params.pot=false;await save()}
   const visible=await io.post(raw,card(r));if(visible===false)return;state.log.unshift(r);state.log.length=Math.min(20,state.log.length);
   if(root.isConnected)refresh();
  }finally{state.busy=false}
 };
 function draft(){
  if(!state.draft)state.draft={...structuredClone(s),name};
  return state.draft;
 }
 root.oninput=e=>{
  const el=e.target,k=el.dataset.edit;
  if(el.type==="number"&&el.dataset.choice&&el.value!==""){
   const name=el.dataset.choice,n=clamp(el.value,+el.min,+el.max);
   if(name.startsWith("p."))state.params[name.slice(2)]=n;
   if(["extra","hit","sin"].includes(name))state[name]=n;
   if(name==="hit")root.querySelector('[data-do="harm"]').textContent="Принять "+(state.kind===1?Math.floor(n/2):n);
   if(name.startsWith("p.")&&t===0){
    try{
     const q=pool(s,state.params);
     const v=weaken(s,q.dice-(state.params.pot&&state.params.a===0?s.disc[1]:0));
     root.querySelector('[data-do="roll"]').textContent="Бросить  ·  "+Math.max(0,v)+"d10";
     root.querySelector(".nx-roller small").textContent="Сложность "+q.diff+(q.special?" · 10 × 2":"");
    }catch{}
   }
  }
  if(el.hasAttribute("data-lex-search"))return filterLexicon(root);
  if(el.hasAttribute("data-search")){
   const q=el.value.toLowerCase().trim();
   root.querySelectorAll("details").forEach((a,i)=>{a.hidden=!a.textContent.toLowerCase().includes(q);a.open=q?!a.hidden:i===0});
  }else if(k==="newName"){state.opts.name=el.value;state.generated=null;const r=root.querySelector(".nx-result");if(r)r.hidden=true}
  else if(k)draft()[k]=el.value;
 };
 root.onchange=async e=>{
  if(e.target.hasAttribute("data-lex-topic"))return filterLexicon(root);
  const el=e.target,k=el.dataset.choice;if(!k)return;
  try{
   const v=el.type==="checkbox"?el.checked:el.type==="number"?clamp(el.value,+el.min,+el.max):el.value;
   if(el.type==="number"&&(k.startsWith("p.")||["sin","extra","hit"].includes(k))){
    el.value=v;if(k.startsWith("p."))state.params[k.slice(2)]=v;else state[k]=v;return;
   }
   if(k.startsWith("p.")){const key=k.slice(2);state.params[key]=typeof v==="boolean"?v:+v;refresh()}
   else if(k.startsWith("g.")){state.opts[k.slice(2)]=k==="g.rank"?+v:v;state.generated=null;refresh()}
   else if(["clan","road","xp","spent","maxwill"].includes(k)){if(k==="maxwill")draft().will.max=v;else draft()[k]=v}
   else if(["armor","days"].includes(k)){s[k]=v;await save()}
   else{state[k]=+v;refresh()}
  }catch(err){flash(err.message)}
 };
 const ready=(a,b,diff=6)=>{state.params={...makeState().params,a,b,diff};state.tab=0;refresh(true)};
 root.onclick=async e=>{
  const el=e.target.closest("[data-do]");if(!el)return;
  e.preventDefault();e.stopPropagation();flash("");
  const [op,key,y,z]=el.dataset.do.split(":"),i=+key,j=+y,k=+z,p=state.params;
  try{
   if(op==="tab"){state.tab=i;state.showLog=false;return refresh(true)}
   if(op==="log"){state.showLog=!state.showLog;return refresh()}
   if(!editable)throw Error("Нет прав на изменение этого листа.");
   if(op==="portrait")return await io.portrait();
   if(op==="dot"){
    if(key==="path")s.path=s.path===k?k-1:k;
    else{
     if(key==="attr"&&j===5&&s.clan==="nosferatu")return;
     const min=["attr","virtue"].includes(key)?1:0;
     s[key][j]=Math.max(min,s[key][j]===k?k-1:k);
     if(key==="bg"&&j===0&&k<=5&&s.bg[0]<5&&[...s.attr,...s.ability,...s.disc].some(v=>v>5))throw Error("Сначала снизьте черты выше 5.");
    }
   }else if(op==="trait"){
    if(key==="attr"||key==="ability"){
     const x=key==="attr"?"a":"b";p[x]=p[x]===j?-1:j;refresh();return
    }
    return await roll({dice:s[key][j],label:labelOf(key,j,s),diff:p.diff});
   }else if(op==="pool")s[key].value=clamp(s[key].value+j,0,s[key].max);
   else if(op==="wake")spend("blood",1);
   else if(op==="save"){
    const a=state.draft;if(!a)return;
    const patch={...s};for(const key of [...Object.keys(fields),"clan","road","xp","spent"])patch[key]=a[key];
    patch.will.max=a.will.max;
    await change({system:normalize(patch),name:a.name.trim()||name});state.draft=null;flash("Летопись сохранена.");return
   }else if(op==="cancel"){state.draft=null;return refresh()}
   else if(op==="roll"){
    const q=pool(s,p),boost=p.a===0&&p.pot&&s.disc[1];
    if(boost){q.auto=boost;q.dice-=boost}
    return await roll(q,p.wp,boost?1:0)
   }else if(op==="generate"||op==="shuffle"||op==="preset"){
    if(op==="shuffle"){
     const random=o=>Object.keys(o)[Math.floor(Math.random()*Object.keys(o).length)];
     Object.assign(state.opts,{clan:random(clans),role:random(roles),road:random(roads),rank:Math.floor(Math.random()*6),mode:"varied",sex:"random",name:""});
    }
    state.generated=op==="preset"?example(key):generate(state.opts);return refresh()
   }else if(op==="apply"||op==="clone"){
    const g=state.generated;if(!g)return;
    if(op==="apply"&&!await io.confirm("Заменить имя, характеристики и записи текущего актёра? Снаряжение в списке предметов останется."))return;
    if(op==="apply"){state.tab=0;state.draft=null;state.log=[];state.params=makeState().params}
    await io.create(g,op==="clone");return
   }else if(op==="wound")s.injury[i]=(s.injury[i]+1)%4;
   else if(op==="harm"){
    let n=state.kind===1?Math.floor(state.hit/2):state.hit;
    if(n+d.injured>7)throw Error("Раны переполняют шкалу. Уточните последствия у ведущего и измените ячейки вручную.");
    while(n-->0)harm(s,state.kind);
   }else if(op==="heal"){
    const index=s.injury.findIndex(n=>n>0&&n<3);if(index<0)throw Error("Нет обычных ран.");
    spend("blood",1);s.injury[index]=0;
   }else if(op==="ready"||op==="command")return op==="ready"?ready(1,i):ready(4,6);
   else if(op==="init")return await roll({label:"Инициатива",dice:1,diff:6,initiative:true});
   else if(op==="awe"||op==="night"){
    const awe=op==="awe";
    return await roll({...pool(s,{a:awe?3:4,b:awe?16:26,mod:0,diff:7,wounds:true}),label:awe?"Благоговение":"Ноктюрн"},false,awe?1:0);
   }else if(op==="rage"||op==="fear"){
    const fear=op==="fear";
    return await roll({label:fear?"Алый ужас":"Ярость",dice:fear?s.virtue[2]:Math.min(s.virtue[1],s.blood.value),diff:p.diff+(!fear&&s.clan==="brujah"?2:0)})
   }else if(op==="will"||op==="path")return await roll({label:op==="will"?"Воля":"Дорога",dice:op==="will"?s.will.max:s.path,diff:p.diff});
   else if(op==="sin"){
    if(state.sin>s.path)throw Error("Этот поступок выше текущего уровня Дороги.");
    return await roll({label:"Падение",dice:s.virtue[0],diff:6+s.path-state.sin})
   }else if(op==="soak"||op==="aggr"){
    const armor=Math.max(s.armor,...items.filter(x=>x.kind==="armor"&&x.worn).map(x=>x.power));
    return await roll({label:"Поглощение",dice:s.disc[5]+(op==="soak"?s.attr[2]+armor:0),diff:6,safe:true})
   }else if(op==="damage"||op==="weapon"){
    const item=items.find(v=>v.id===key),fixed=item?.skill===11;
    const n=(fixed?0:s.attr[0]+s.disc[1]-d.penalty)+(item?.power??i)+state.extra;
    return await roll({label:term("Урон")+" • "+(item?item.name+" · "+({lethal:term("Летальный"),bash:term("Ударный"),agg:term("Аггравированный")})[item.damage]:i?term("Кинжал"):term("Кулак")),dice:n,diff:6,safe:true});
   }else if(["open","newItem","drop","wear"].includes(op))return await io.item(op,key);
   else return;
   await save()
  }catch(err){flash(err.message);io.warn?.(err.message)}
 };
}

export function equipmentEditor(root,data,commit){
 root.innerHTML=`<div class="nx-frame"><div class="nx-scroll nx-equipment">${title("Снаряжение")}${textField("name",data.name,"Название")}
 ${sel("kind",data.kind,[["gear","Вещь"],["weapon","Оружие"],["armor","Доспех"]],"Категория")}
 <div class="nx-two">${num("qty",data.qty,"Количество",1,999)}${num("power",data.power,"Урон / защита",0,30)}</div>
 ${sel("skill",data.skill,[[15,"Холодное оружие"],[11,"Стрельба из лука"],[3,"Драка"]],"Навык атаки")}
 ${sel("damage",data.damage,[["lethal","Летальный"],["bash","Ударный"],["agg","Аггравированный"]],"Урон")}
 <p>Для лука укажите весь запас урона. В ближнем бою укажите прибавку к Силе. Доспех нужно надеть в разделе «Бой».</p>
 ${textField("note",data.note,"Описание",true)}${btn("commit","Сохранить","nx-main")}</div></div>`;
 root.querySelector("[data-do=commit]").onclick=async()=>{
  for(const el of root.querySelectorAll("input,textarea,select")){
   const k=el.dataset.choice||el.dataset.edit;
   data[k]=typeof data[k]==="number"?clamp(el.value,Number(el.min)||0,Number(el.max)||99):el.value;
  }
  data.name=data.name.trim()||"Предмет"; await commit(data);
 };
}
