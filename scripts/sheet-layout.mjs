// Exercise the actual character sheet modules without connecting to a world.
import {chromium} from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"chrome",headless:true});
try {
  const page=await browser.newPage();
  const problems=[];
  page.on("pageerror",err=>problems.push(err.message));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    const rel=url.pathname.replace(/^\/(systems\/noctis\/)?/,"");
    if(url.hostname!=="noctis.test"||rel.includes(".."))return route.abort();
    if(!rel)return route.fulfill({contentType:"text/html",body:'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/noctis.css"><style>body{margin:0;height:100vh}*{box-sizing:border-box}</style><main class="nx-sheet"></main>'});
    if(!fs.existsSync(rel))return route.abort();
    return route.fulfill({path:path.resolve(rel),...(rel.endsWith(".mjs")?{contentType:"text/javascript"}:{})});
  });
  await page.goto("https://noctis.test/");
  await page.evaluate(async()=>{
    const {attach,makeState,card,equipmentEditor}=await import("/sheet.mjs");
    const {generate,example}=await import("/engine.mjs");
    const g=example("dietrich");
    const candidate=generate({clan:"lasombra",role:"guard",road:"human"});
    const state=makeState();
    const root=document.querySelector("main");
    const io={read:()=>({...g,img:"/assets/dietrich.png"}),asset:key=>"/assets/"+key+".png"};
    window.showTab=n=>{
      state.tab=n; state.generated=candidate; state.opts.clan="lasombra";
      attach(root,state,io);
    };
    window.equipment=()=>equipmentEditor(root,{name:"Longbow (Длинный лук)",kind:"weapon",qty:1,power:4,skill:11,damage:"lethal",note:""},()=>{});
    window.dice=()=>root.innerHTML=card({label:"Dexterity (Ловкость)",dice:[1,4,7,9],diff:6,report:{total:1,ones:1}});
    window.showTab(0);await document.fonts.ready;
  });
  for(const width of [400,760,1024]){
    await page.setViewportSize({width,height:960});
    for(let i=0;i<7;i++){
      const audit=await page.evaluate(async(i)=>{
        window.showTab(i);await document.fonts.ready;
        await Promise.all([...document.images].filter(el=>el.loading!=="lazy").map(el=>el.decode()));
        const view=document.querySelector(".nx-scroll");
        const clipped=[...view.querySelectorAll(".nx-stat")].filter(s=>s.clientWidth&&s.scrollWidth-s.clientWidth>2);
        return {overflow:view.scrollWidth-view.clientWidth,clipped:clipped.map(s=>s.innerText),text:view.innerText};
      },i);
      assert(!audit.text.includes("undefined"));
      assert.equal(audit.clipped.length,0,JSON.stringify(audit.clipped));
      assert(audit.overflow<4,"overflow "+audit.overflow+"px in "+i+" at "+width);
      assert(audit.text.includes(["Dexterity","Obtenebration","Initiative","Sire","Lasombra","Disciplines","Lexicon"][i]),"Missing label on tab "+i);
      if(i===4&&width===1024)await page.screenshot({path:"docs/generator.jpg",quality:92});
      if(i===0&&width===1024)await page.screenshot({path:"docs/character.jpg",quality:92});
    }
  }
  const search=page.locator("[data-lex-search]");
  for(const q of ["Diablerie","диаблери","диаблэри","диа́блэри","ДИАБЛЕРИ"]){
    await search.fill(q);
    assert.equal(await page.locator(".nx-entry strong").first().innerText(),"Diablerie");
  }
  await search.fill("несуществующийтермин");
  assert.equal(await page.locator(".nx-entry").count(),0);
  await search.fill("");
  await page.locator("[data-lex-topic]").selectOption({label:"Powers (Способности)"});
  assert.equal(await page.locator(".nx-entry").count(),90);
  await page.locator("[data-lex-topic]").selectOption({label:"Hunger & Bonds (Голод и узы)"});
  await page.screenshot({path:"docs/lexicon.jpg",quality:92});
  await page.evaluate(()=>window.showTab(5));
  for(const query of ["Shadow Play","Игра теней","Lasombra","Ласомбра"]){
    await page.locator("[data-search]").fill(query);
    assert(await page.locator("details[open]:visible").count()>0,query);
  }
  await page.setViewportSize({width:470,height:660});
  await page.evaluate(()=>window.equipment());
  assert.equal(await page.locator(".nx-equipment").count(),1);
  assert(await page.locator(".nx-equipment").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:"docs/equipment.jpg",quality:92});
  await page.evaluate(()=>window.dice());
  assert.equal(await page.locator(".nx-card .win").count(),2);
  assert.equal(await page.locator(".nx-card .miss").count(),1);
  await page.locator(".nx-card").screenshot({path:"docs/roll.jpg",quality:92});
  assert.deepEqual(problems,[]);
  console.log("Bilingual sheet, all seven tabs at 3 widths and EN/RU search OK");
} finally {await browser.close()}
