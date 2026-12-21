// Layout smoke tests on the journal contents in headless Chrome. No licensed Foundry runtime is used.
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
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
      if(i<13)assert.equal(r.portrait,480);else assert.equal(r.ranks,5);
    }
    console.log("31 folios at",width,"px, all within bounds");
  }
  for(const [n,name] of [[1,"lasombra"],[13+9,"obtenebration"]]){
    await page.locator(".nx-folio").nth(n).screenshot({path:out+"/"+name+".jpg",quality:91});
  }
  // Synthetic pages only: never put a player's book in CI or the distribution.
  const source=fs.mkdtempSync(path.join(tmpdir(),"reader-"));
  const dir=path.join(source,"EPUB");
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir,"content.opf"),"<id>vampire-the-dark-ages-20th-anniversary-edition</id>");
  fs.writeFileSync(path.join(dir,"page_191.html"),"<p>index</p>");
  fs.writeFileSync(path.join(dir,"page_279.html"),"<p>OCR fallback <img src='nope'/>"+("test ".repeat(120))+"</p>");
  fs.writeFileSync(path.join(dir,"image_0280_00.jpeg"),await page.screenshot({type:"jpeg",clip:{x:0,y:0,width:200,height:240}}));
  execFileSync("zip",["-q","-r","test.epub","EPUB"],{cwd:source});
  await page.addScriptTag({path:"lore/reader.mjs"});
  const link=page.locator('a[href="#noctis-da20-279-280"]').first();
  const dialog=page.locator(".nx-reader");
  await link.click({timeout:3000});
  assert(await dialog.isVisible());
  const input=dialog.locator("input");
  await input.setInputFiles({name:"broken.epub",mimeType:"application/epub+zip",buffer:Buffer.from("broken")});
  await page.waitForFunction(()=>document.querySelector(".nx-reader .nx-notice").textContent.includes("DRM"),null,{timeout:3000});
  await input.setInputFiles(path.join(source,"test.epub"));
  await dialog.locator(".nx-paper p").waitFor({timeout:4000});
  assert.equal(await dialog.locator(".nx-paper img").count(),0);
  assert.match(await dialog.innerText(),/OCR fallback/);
  await dialog.locator('[aria-label="Следующая страница"]').click();
  await dialog.locator("img").waitFor({timeout:4000});
  assert(await dialog.locator("img").evaluate(el=>el.naturalWidth>0));
  await dialog.locator('[aria-label="Закрыть"]').click();
  await dialog.waitFor({state:"detached"});
  await link.click();
  await dialog.locator(".nx-paper p").waitFor({timeout:3000});
  await page.keyboard.press("Escape");
  await dialog.waitFor({state:"detached"});
  fs.rmSync(source,{recursive:true});
  console.log("EPUB: invalid file, OCR, scan, navigation, session and close OK");
  fs.unlinkSync(file);
} finally {await browser.close()}
