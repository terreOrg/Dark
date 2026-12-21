import {term,ruleText} from "./terms.mjs";
import {lineages} from "./clans.mjs";
import {traditions} from "./arts.mjs";
import {clans, discs} from "../engine.mjs";

const names=[...discs,"Квиетус • Cruscitus"];
const kin=Object.entries(clans);
const clanName=i=>i===5?"Ассамиты":kin[i][1][0];
const dots=n=>"●".repeat(n)+"○".repeat(5-n);
const banners=["Скорость","Физическая сила","Власть над чувствами","Сверхъестественное восприятие","Власть воли","Сопротивление урону","Власть над Зверем","Обман внимания","Облики хищника","Мрак Бездны","Путь Кости","Гуморы и видения","Иллюзии","Дары Сета","Путь Potestas Vitae","Ваяние плоти","Искусство визирей","Искусство воинов"];
export const key=(pack,j)=>("nx"+pack+"0".repeat(10)+String(j+1).padStart(3,"0")).slice(0,13)+String(j+1).padStart(3,"0");
export const pageKey=(pack,j)=>key(pack,j).slice(0,10)+String(j+1).padStart(3,"0")+"001";
const tag=(pack,i,label,interactive)=>interactive?"@UUID[Compendium.noctis."+pack+".JournalEntry."+key(pack,i)+"]{"+label+"}":label;
const portraits=i=>"systems/noctis/assets/clans/ink-"+kin[i][0]+".webp";
const par=s=>"<p>"+s+"</p>";
const part=(t,s)=>"<h3>"+term(t)+"</h3>"+par(s);
const heading=(cap,name,sub)=>'<div class="nx-rubric">'+cap+'</div><h2>'+name+'</h2><div class="nx-sub">'+sub+'</div>';
const shell=content=>'<section class="nx-journal nx-folio">'+content+'<div class="nx-fin">❦</div></section>';
function clan(i,interactive){
 const name=clanName(i),d=lineages[name], [,ids,curse,example]=kin[i][1];
 const arts=indices=>indices.map(k=>'<div class="nx-gift"><strong>'+tag("arts",k,term(names[k]),interactive)+'</strong> · '+banners[k]+'</div>').join("");
 let body=heading("Liber II  ·   "+term("Книга кланов"),term(name),d.epithet.split(" • ").map(term).join(" • "));
 body+='<figure class="nx-effigy"><img src="'+portraits(i)+'" alt="'+d.portrait+'" loading="lazy" width="480" height="720"><figcaption>'+d.portrait+'</figcaption></figure>';
 body+='<div class="nx-lead">'+par(d.lead)+'</div>'+part("История и положение",d.history)+part("Кого обращают",d.embrace)+part("Уклад и убежища",d.court);
 body+='<div class="nx-clear"><h3>'+term(i===5?"Клановые Дисциплины · визири":"Клановые Дисциплины")+'</h3>'+arts(ids)+'</div>';
 body+='<div class="nx-curse">'+part(i===5?"Слабость визирей":"Слабость крови",curse)+par("<em>В игре. "+example+"</em>")+'</div>';
 if(i===5){
  body+='<h3>'+term("Воины")+'</h3>'+arts([0,7,17])+par("<strong>Weakness (Слабость).</strong> Сверхъестественная проверка на диаблери всегда показывает вину воина, даже если он никогда не пил крови каинита.");
  body+='<h3>'+term("Чародеи")+'</h3>'+arts([3,0])+par("Dur-An-Ki (Ассамитское чародейство). Родственная традиция — "+tag("arts",14,term(names[14]),interactive)+". У неё свои пути и ритуалы.")+par("<strong>Weakness (Слабость).</strong> Сложность обнаружения магии на чародее и вокруг него снижена на 2. При противодействии определяющая сила считается на две ступени выше.")+par("В генераторе представлен визирь. Другие касты описаны для ручной настройки.");
 }
 return shell(body+part("Дороги",d.road)+part("На пороге ночи",d.hook));
}
function source(page) {
 const range=page.replace("-", "–");
 return '<a class="nx-book-page" href="#noctis-da20-'+page+'" title="Vampire 20th Anniversary Edition — The Dark Ages · Открыть в своём EPUB">DA20 · с. '+range+'</a>';
}
function art(i,interactive){
 const name=names[i],d=traditions[name];
 const links=kin.flatMap(([,c],k)=>c[1].includes(i)||k===5&&[0,7,14,17].includes(i)?[tag("clans",k,term(clanName(k))+(k===5?({0:" · воины и чародеи",7:" · воины",17:" · воины",14:" · чародеи",3:" · визири и чародеи"}[i]??" · визири"):""),interactive)]:[]);
 let body=heading("Liber III  ·   "+term("Дисциплины"),term(name),i===10?term(banners[i]):i===14?"Potestas Vitae (Власть над кровью)":banners[i])+'<div class="nx-lead">'+par(d.lead)+'</div>';
 body+='<div class="nx-kin"><strong>Clans (Кланы)</strong> '+links.join(" · ")+'</div>';
 body+='<div class="nx-book-ref"><cite>Vampire 20th Anniversary Edition: The Dark Ages</cite> · Chapter Five: Gifts of the Blood (Дары крови) · '+source(d.page)+'</div>';
 body+=part("Применение",ruleText(d.practice));
 if(i===14||i===10)body+=par("Blood Sorcery (Кровавая магия) · "+source("271"));
 if(i===16)body+=par("Quietus (Квиетус) · "+source("244"));
 if(i>=16)body+=par("Другая ветвь · "+tag("arts",33-i,term(names[33-i]),interactive));
 const cumulative=[0,1,5].includes(i);
 body+='<div class="nx-rubric nx-ladder">'+(cumulative?"Ratings (Рейтинги)":"Powers (Способности)")+' · I — V</div>';
 if(cumulative)body+=par("Каждая строка показывает весь эффект указанного рейтинга. Прибавки разных строк не суммируются.");
 d.powers.forEach(({name:title,page,effect,system},j)=>{
  const label=cumulative?term(name)+" "+(j+1):term(title);
  body+='<div class="nx-rank"><h3><span class="nx-pips">'+dots(j+1)+'</span> '+label+'</h3>'+par(effect)
    +'<p class="nx-use"><strong>System (Механика)</strong> · '+ruleText(system)+'</p>'
    +'<div class="nx-page-ref">'+source(page)+'</div></div>';
 });
 return shell(body);
}
export function folios(pack){
 const clanBook=pack==="clans";
 return (clanBook?kin:names).map((_,i)=>{
  const name=clanBook?clanName(i):names[i],draw=clanBook?clan:art;
  return {name:term(name),pages:[[term(name),draw(i,true)]],html:draw(i,false)};
 });
}
