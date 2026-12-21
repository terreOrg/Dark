import {lineages} from "./clans.mjs";
import {traditions} from "./arts.mjs";
import {clans, discs} from "../engine.mjs";
import {levels} from "./levels.mjs";

const english=["Celerity","Potence","Presence","Auspex","Dominate","Fortitude","Animalism","Obfuscate","Protean","Obtenebration","Necromancy","Dementation","Chimerstry","Serpentis","Thaumaturgy","Vicissitude","Quietus Hematus","Quietus Cruscitus"];
const names=[...discs,"Квиетус • Cruscitus"];
const kin=Object.entries(clans);
const clanName=i=>i===5?"Ассамиты":kin[i][1][0];
const dots=n=>"●".repeat(n)+"○".repeat(5-n);
const banners=["Скорость","Физическая сила","Власть над чувствами","Сверхъестественное восприятие","Власть воли","Сопротивление урону","Власть над Зверем","Обман внимания","Облики хищника","Мрак Бездны","Путь Кости","Гуморы и видения","Иллюзии","Дары Сета","Путь Potestas Vitae","Ваяние плоти","Искусство визирей","Искусство воинов"];
export const key=(pack,j)=>("nx"+pack+"0".repeat(10)+String(j+1).padStart(3,"0")).slice(0,13)+String(j+1).padStart(3,"0");
export const pageKey=(pack,j)=>key(pack,j).slice(0,10)+String(j+1).padStart(3,"0")+"001";
const tag=(pack,i,label,interactive)=>interactive?"@UUID[Compendium.noctis."+pack+".JournalEntry."+key(pack,i)+"]{"+label+"}":label;
const portraits=i=>"systems/noctis/assets/clans/"+kin[i][0]+".webp";
const par=s=>"<p>"+s+"</p>";
const part=(t,s)=>"<h3>"+t+"</h3>"+par(s);
const heading=(cap,name,sub)=>'<div class="nx-rubric">'+cap+'</div><h2>'+name+'</h2><div class="nx-sub">'+sub+'</div>';
const shell=content=>'<section class="nx-journal nx-folio">'+content+'<div class="nx-fin">❦</div></section>';
function clan(i,interactive){
 const name=clanName(i),d=lineages[name], [,ids,curse,example]=kin[i][1];
 const arts=indices=>indices.map(k=>'<div class="nx-gift"><strong>'+tag("arts",k,names[k],interactive)+'</strong> · '+banners[k]+'</div>').join("");
 let body=heading("Liber II  ·   Книга кланов",name,d.epithet);
 body+='<figure class="nx-effigy"><img src="'+portraits(i)+'" alt="'+d.portrait+'" loading="lazy" width="360" height="520"><figcaption>'+d.portrait+'</figcaption></figure>';
 body+='<div class="nx-lead">'+par(d.lead)+'</div>'+part("История и положение",d.history)+part("Кого обращают",d.embrace)+part("Уклад и убежища",d.court);
 body+='<div class="nx-clear"><h3>Клановые Дисциплины'+(i===5?" · визири":"")+'</h3>'+arts(ids)+'</div>';
 body+='<div class="nx-curse">'+part(i===5?"Слабость визирей":"Слабость крови",curse)+par("<em>В игре. "+example+"</em>")+'</div>';
 if(i===5){
  body+='<h3>Воины</h3>'+arts([0,7,17])+par("<strong>Слабость.</strong> Сверхъестественная проверка на диаблери всегда показывает вину воина, даже если он никогда не пил крови каинита.");
  body+='<h3>Чародеи</h3>'+arts([3,0])+par("Ассамитское чародейство · Дур-Ан-Ки. Родственная традиция — "+tag("arts",14,names[14],interactive)+". У неё свои пути и ритуалы.")+par("<strong>Слабость.</strong> Сложность обнаружения магии на чародее и вокруг него снижена на 2. При противодействии определяющая сила считается на две ступени выше.")+par("В генераторе представлен визирь. Другие касты описаны для ручной настройки.");
 }
 return shell(body+part("Дороги",d.road)+part("На пороге ночи",d.hook));
}
function art(i,interactive){
 const name=names[i],d=traditions[name];
 const links=kin.flatMap(([,c],k)=>c[1].includes(i)||k===5&&[0,7,14,17].includes(i)?[tag("clans",k,clanName(k)+(k===5?({0:" · воины и чародеи",7:" · воины",17:" · воины",14:" · чародеи",3:" · визири и чародеи"}[i]??" · визири"):""),interactive)]:[]);
 let body=heading("Liber III  ·   "+english[i],name,banners[i])+'<div class="nx-lead">'+par(d.lead)+'</div>';
 body+='<div class="nx-kin"><strong>Кланы</strong> '+links.join(" · ")+'</div>';
 body+=part("Применение",d.practice)+par(d.limit);
 if(i>=16)body+=par("Другая ветвь · "+tag("arts",33-i,names[33-i],interactive));
 body+='<div class="nx-rubric nx-ladder">Ступени I — V</div>';
 levels[i].forEach((line,j)=>{
  const [title,rule]=line.split("|");
  body+='<div class="nx-rank"><h3><span class="nx-pips">'+dots(j+1)+'</span> '+title+'</h3>'+par(rule)+'<p class="nx-use"><em>'+d.uses[j]+'</em></p></div>';
 });
 return shell(body);
}
export function folios(pack){
 const clanBook=pack==="clans";
 return (clanBook?kin:names).map((_,i)=>{
  const name=clanBook?clanName(i):names[i],draw=clanBook?clan:art;
  return {name,pages:[[name,draw(i,true)]],html:draw(i,false)};
 });
}
