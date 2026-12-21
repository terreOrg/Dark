// Layout smoke tests on the journal contents in headless Chrome. No licensed Foundry runtime is used.
import {chromium} from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {books} from "../codex.mjs";
import assert from "node:assert/strict";
const out="docs";
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:true});
try {
  const page=await browser.newPage({viewport:{width:720,height:1050}});
  const file=path.resolve("folio-test.html");
  const content=[...books.clans,...books.arts].map(doc=>doc.pages[0][1]
    .replaceAll("systems/noctis/","./")
    .replaceAll('loading="lazy"','loading="eager"')
    .replace(/@UUID\[[^\]]+\]\{([^}]+)\}/g,'<a class="content-link">$1</a>')
  ).join("");
  fs.writeFileSync(file,'<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><link rel="stylesheet" href="noctis.css"><style>body{margin:0;background:#24191a;padding:12px} *{box-sizing:border-box}</style><body>'+content+'</body></html>');
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode()))});
  for(const width of [320,480,720]){
    await page.setViewportSize({width,height:1050});
    const result=await page.evaluate(()=>[...document.querySelectorAll(".nx-folio")].map(f=>{
      const img=f.querySelector("img");
      return {title:f.querySelector("h2").innerText,overflow:f.scrollWidth-f.clientWidth,
        ranks:f.querySelectorAll(".nx-rank").length, portrait:img?.naturalWidth, height:f.offsetHeight};
    }));
    assert.equal(result.length,31);
    for(const [i,r] of result.entries()){
      assert(r.overflow<2 && r.height>450,JSON.stringify(r));
      if(i<13)assert.equal(r.portrait,360);else assert.equal(r.ranks,5);
    }
    console.log("31 folios at",width,"px, all within bounds");
  }
  for(const [n,name] of [[1,"lasombra"],[13+9,"obtenebration"]]){
    await page.locator(".nx-folio").nth(n).screenshot({path:out+"/"+name+".jpg",quality:91});
  }
  fs.unlinkSync(file);
} finally {await browser.close()}
