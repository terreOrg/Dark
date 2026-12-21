import assert from "node:assert/strict";
import {generate,derive,score,roles,clans,roads,example,normalize,harm,pool,sum} from "../engine.mjs";
import {books} from "../codex.mjs";
let count=0;
for(const clan in clans)for(const road in roads)for(const role in roles)for(const mode of ["balanced","varied"])for(let rank=0;rank<=5;rank++){
 const {system:s,base:b,roll}=generate({clan,role,rank,road,mode});
 const d=derive(s);
 assert.equal(sum(b.attr),clan==="nosferatu"?23:24);
 assert.equal(sum(b.ability),27);
 assert.equal(sum(s.ability),30);
 assert.equal(sum(s.disc),4);assert.equal(sum(s.bg),5);assert.equal(sum(s.virtue),10);
 assert.deepEqual([0,1,2].map(n=>sum(b.ability.slice(n*10,n*10+10))),roles[role][2]);
 assert.deepEqual([0,1,2].map(n=>sum(b.attr.slice(n*3,n*3+3))-3+(n===1&&clan==="nosferatu"?1:0)),roles[role][1]);
 assert.equal((sum(s.attr)-sum(b.attr))*5+(sum(s.ability)-sum(b.ability))*2+s.will.max-b.virtue[2],15);
 assert.ok(Math.max(...b.ability)<=3&&Math.max(...s.attr)<=5);
 assert.equal(d.gen,12-rank);assert.equal(s.blood.value,Math.min(d.capacity,roll+s.bg[4]+s.bg[5]));assert.equal(s.path,s.virtue[0]+s.virtue[1]);assert.equal(s.attr[5]===0,clan==="nosferatu");
 assert.equal(sum(clans[clan][1].map(i=>s.disc[i])),4);
 count++
}
assert.equal(score([1,1,7]).botch,false);assert.equal(score([1,4,3]).botch,true);assert.equal(score([1,10],6,true).total,1);
assert.equal(score([1,1,5],6,false,1).total,1);
let a=example("agata").system;assert.equal(derive(a).init,8);assert.equal(derive(example("dietrich").system).init,4);
assert.equal(pool(a,{a:1,b:3,mod:0}).dice,8);assert.throws(()=>pool(a,{a:1,b:29,mod:0}));
harm(a,1);harm(a,3);assert.equal(a.injury[0],3);assert.equal(derive(a).penalty,1);
assert.equal(books.arts.length,18);
console.log(count,"generated builds OK");

import {levels} from "../lore/levels.mjs";
import {term,ruleText} from "../lore/terms.mjs";
assert.equal(books.clans[1].name,"Lasombra (Ласомбра)");
assert.equal(books.arts[9].name,"Obtenebration (Власть над Тенью)");
assert.equal(ruleText("Ловкость + Драка"),"Dexterity (Ловкость) + Brawl (Драка)");
for(const [i,group] of levels.entries())for(const item of group){
  const ru=item.split("|")[0];
  assert.notEqual(term(ru),ru);
  if(![0,1,5].includes(i))assert(books.arts[i].html.includes(term(ru)));
}
for(const list of Object.values(books))for(const entry of list){
  assert(/[a-z]/i.test(entry.name) && entry.name.includes("("),entry.name);
  assert(!entry.name.includes("undefined"));
}

import {traditions} from "../lore/arts.mjs";
assert.equal(Object.keys(traditions).length,18);
assert.equal(term("Внушение"),"Mesmerize (Внушение)");
for(const [i,d] of Object.values(traditions).entries()){
 const entry=books.arts[i];
 assert.equal(d.powers.length,5);
 assert.equal(entry.pages.length,1);
 for(const html of [entry.pages[0][1],entry.html]){
  assert(html.includes('Gifts of the Blood'));
  assert(html.includes(d.lead));
  assert.equal((html.match(/class="nx-rank"/g)||[]).length,5);
  assert.equal((html.match(/System \(Механика\)/g)||[]).length,5);
  for(const power of d.powers){
   assert(power.effect.length>50 && power.system.length>45,power.name);
   assert(html.includes(power.effect) && html.includes(ruleText(power.system)),power.name);
   assert(html.includes('href="#noctis-da20-'+power.page+'"'));
   assert(/^\d{3}(-\d{3})?$/.test(power.page));
  }
 }
}
console.log("18 DA20 articles • 90 effects, rules and page links");

const pageSets=[
 "202 202 202 202 202","234 234 234 234 234","235-236 236 237 237 237-238",
 "195 195-196 196-197 197 197-198","217-218 218-219 219 219 219","221 221 221 221 221",
 "191 191-192 192 192 192-193","225 225 225-226 226 226-227","240 240 240-241 241-242 242",
 "228 228-229 229 229-230 230","279 279-280 280 280 280","213 213 213-215 214-215 215",
 "204 204 204 204-205 205","252 252 252 252-253 253","301 301-302 302 302 302",
 "268 268 268 268-269 269","248 248 249 249 249","244 244-246 246 246 246-247"
];
for (const [i,doc] of books.arts.entries()){
 const refs=Array.from(doc.html.matchAll(/class="nx-page-ref"><a [^>]+href="#noctis-da20-([0-9-]+)"/g),m=>m[1]);
 assert.equal(refs.join(" "),pageSets[i],doc.name);
}

import {lexicon,search,loreCount} from "../lore/lexicon.mjs";
import {glossary as labels} from "../lore/terms.mjs";
assert.equal(lexicon.length,651);
assert.equal(loreCount,254);
assert.equal(books.lexicon.length,lexicon.length);
for(const en of Object.values(labels))assert(lexicon.some(e=>e.en===en),en);
for(const e of lexicon){
  assert(e.ru&&/[а-яё]/i.test(e.ru),e.en);
  assert(e.sound&&/[ё́]/u.test(e.sound)&&!/[a-z]/i.test(e.sound),e.en+" "+e.sound);
}
for(const [query,en] of [["Rotschreck","Rötschreck"],["ретшрэк","Rötschreck"],["Blood Bond","Blood Bond"],["сайэр","Sire"],["Цимисхи","Tzimisce"],["витэ","Vitae"],["Childer","Childer"],["квиетус воинов","Quietus Cruscitus"]]){
  assert.equal(search(query)[0]?.en,en,query);
}
assert.equal(lexicon.filter(e=>e.ref).length,121);
console.log("Verified",lexicon.length,"words and",loreCount,"lore entries");
