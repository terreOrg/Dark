import {term} from "../lore/terms.mjs";
// Run in a clean GitHub Actions checkout. Never open a pack in the source tree for reading.
import fs from "node:fs";
import path from "node:path";
import {execFileSync as exec} from "node:child_process";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {compilePack,extractPack} from "@foundryvtt/foundryvtt-cli";
import {books} from "../codex.mjs";
import {clans} from "../engine.mjs";
import {key,pageKey} from "../lore/folio.mjs";

const manifest=JSON.parse(fs.readFileSync("system.json"));
const zip="dist/noctis-"+manifest.version+".zip";
const base="https://raw.githubusercontent.com/terreOrg/Dark/main/";
assert.equal(manifest.id,"noctis");
assert.equal(manifest.manifest,base+"system.json");
assert.equal(manifest.download,base+zip);
const tmp=fs.mkdtempSync(path.join(process.env.RUNNER_TEMP||"/tmp","noctis-"));
const mkdir=p=>fs.mkdirSync(p,{recursive:true});
const json=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const read=d=>fs.readdirSync(d).filter(f=>f.endsWith(".json")).map(f=>json(d+"/"+f));
async function unpack(dir,out,documentType="JournalEntry"){
  const safe=tmp+"/read-"+out;
  fs.cpSync(dir,safe,{recursive:true});
  await extractPack(safe,tmp+"/"+out,{documentType});
  return read(tmp+"/"+out);
}
const hash=b=>createHash("sha256").update(b).digest("hex");
fs.rmSync("assets/clans",{recursive:true,force:true});
mkdir("assets/clans");
// Preserve the two existing actor and token paths, including in imported copies.
const house="artwork/house.png";
const dims=await sharp(house).metadata();
assert.equal(dims.width,1536);
assert.equal(dims.height,1024);
for(const [i,name] of ["agata","dietrich"].entries()){
  await sharp(house).extract({left:6+i*768,top:4,width:754,height:754})
    .toColourspace("b-w").png({compressionLevel:9}).toFile("assets/"+name+".png");
}
const sky=await sharp(house).extract({left:4,top:769,width:1528,height:251}).greyscale().raw().toBuffer();
await sharp(sky,{raw:{width:1528,height:251,channels:1}}).webp({lossless:true}).toFile("assets/nocturne.webp");
const hashes=new Set(),proof=[];
const quadrants=["brujah","lasombra","nosferatu","gangrel","cappadocian","assamite","malkavian","ravnos","setite","toreador","tremere","tzimisce","ventrue"];
assert.deepEqual(Object.keys(clans).sort(),[...quadrants].sort());
for(const [i,name] of quadrants.entries()){
  const picture=sharp("artwork/clans-"+(1+Math.floor(i/4))+".png");
  const {width,height}=await picture.metadata();
  if(i<12){
    const w=Math.floor(width/2),h=Math.floor(height/2);
    picture.extract({left:w*(i%2)+9,top:h*(i%4>>1)+10,width:w-18,height:h-20});
  }
  const mono=await picture.resize(480,720,{fit:"fill"}).greyscale().raw().toBuffer();
  const bytes=await sharp(mono,{raw:{width:480,height:720,channels:1}}).webp({lossless:true}).toBuffer();
  hashes.add(hash(bytes));
  const pixels=await sharp(bytes).removeAlpha().raw().toBuffer();
  for(let j=0;j<pixels.length;j+=3)assert(pixels[j]===pixels[j+1]&&pixels[j]===pixels[j+2],name);
  fs.writeFileSync("assets/clans/ink-"+name+".webp",bytes);
  const x=12+(i%5)*180+(i>9?180:0),y=12+Math.floor(i/5)*288;
  proof.push({input:await sharp(bytes).resize(168,252).png().toBuffer(),left:x,top:y});
  proof.push({input:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="168" height="28"><text x="84" text-anchor="middle" y="19" font-family="serif" font-size="13" fill="#ffffff">'+name.toUpperCase()+'</text></svg>'),left:x,top:y+252});
}
mkdir("docs");
await sharp({create:{width:912,height:876,channels:3,background:"#111111"}}).composite(proof).jpeg({quality:93}).toFile("docs/clans.jpg");
assert.equal(hashes.size,13);
const sources=new Map();
for(const pack of ["clans","arts","lexicon"]){
  const before=pack==="lexicon"?[]:await unpack("packs/"+pack,"original-"+pack);
  const documents=books[pack];
  if(pack!=="lexicon")assert.equal(documents.length,pack==="clans"?13:18);
  const src=tmp+"/src-"+pack;
  mkdir(src);
  for(const [i,e] of documents.entries()){
    const stable=kind=>hash("lexicon/"+kind+"/"+e.name.split(" (")[0]).slice(0,16);
    const _id=pack==="lexicon"?stable("entry"):key(pack,i);
    const id=pack==="lexicon"?stable("page"):pageKey(pack,i),content=e.pages[0][1];
    assert(!sources.has(pack+"."+_id),e.name);
    assert.equal(e.pages.length,1);
    assert(!content.includes("undefined"));
    if(pack==="arts"){
      assert.equal((content.match(/class="nx-rank"/g)||[]).length,5);
      for(let j=1;j<=5;j++)assert(content.includes("●".repeat(j)+"○".repeat(5-j)));
    }else if(pack==="lexicon"){
      assert(content.includes("nx-sound"));
    }else{
      assert(content.includes("Слабость"));
      assert(content.includes("Клановые Дисциплины"));
      assert((content.match(/Compendium.noctis.arts/g)||[]).length>=3);
      assert(fs.existsSync(content.match(/src="systems\/noctis\/([^"]+)"/)[1]));
    }
    const page={_id:id,_key:"!journal.pages!"+_id+"."+id,name:e.name,type:"text",title:{show:false,level:1},
      text:{format:1,content},sort:0,flags:{},ownership:{default:-1}};
    const doc={_id,_key:"!journal!"+_id,name:e.name,ownership:{default:2},flags:{},folder:null,sort:i*1000,pages:[page]};
    sources.set(pack+"."+_id,doc);
    fs.writeFileSync(src+"/"+_id+".json",JSON.stringify(doc));
  }
  for(const old of before){
    const next=sources.get(pack+"."+old._id);
    assert(next,"Missing old document "+old.name);
    assert.equal(next.name,term(old.name));
    assert.equal(next.pages[0]._id,old.pages[0]._id);
  }
  const dest="packs/"+pack;
  fs.rmSync(dest,{recursive:true,force:true});
  await compilePack(src,dest);
  // A read from a disposable build compacts the initial write log.
  await extractPack(dest,tmp+"/compact-"+pack,{documentType:"JournalEntry"});
  for(const f of ["LOCK","LOG","LOG.old"])fs.rmSync(dest+"/"+f,{force:true});
}

// Rebuild all remaining journals with the same IDs and sorting. Preserve cross-references.
const bilingual=s=>/^[^А-Яа-яЁё]*[A-Za-z][^А-Яа-яЁё]*\([^)]*[А-Яа-яЁё]/u.test(s);
for(const p of manifest.packs.filter(p=>!["arts","clans","heroes","lexicon"].includes(p.name))){
  const before=await unpack(p.path,"original-"+p.name,p.type);
  const src=tmp+"/src-"+p.name;
  mkdir(src);
  for(const doc of before){
    if(p.type==="Item"){
      console.log("Armory",doc.name);
      doc.name=term(doc.name);
    }else{
      const i=books[p.name].findIndex((_,j)=>key(p.name,j)===doc._id);
      assert(i>=0,"Unmapped "+p.name+" "+doc._id);
      const entry=books[p.name][i];
      doc.name=entry.name;
      assert.equal(doc.pages.length,entry.pages.length);
      for(const [j,page] of doc.pages.entries()){
        const [title,...lines]=entry.pages[j];
        page.name=title;
        const refs=[...page.text.content.matchAll(/@UUID\[Compendium\.noctis\.(\w+)\.JournalEntry\.(\w+)\]\{[^}]*\}/g)].map(([,pack,id])=>{
          const index=books[pack].findIndex((_,n)=>key(pack,n)===id);
          assert(index>=0);
          return "@UUID[Compendium.noctis."+pack+".JournalEntry."+id+"]{"+books[pack][index].name+"}";
        });
        page.text.content='<section class="nx-journal"><h4>NOCTIS　✦　'+doc.name+'</h4>'+lines.map(x=>'<p>'+x+'</p>').join("")+(refs.length?"<hr><p>"+refs.join(" · ")+"</p>":"")+'</section>';
      }
    }
    assert(bilingual(doc.name),"Untranslated document "+doc.name);
    sources.set(p.name+"."+doc._id,doc);
    fs.writeFileSync(src+"/"+doc._id+".json",JSON.stringify(doc));
  }
  fs.rmSync(p.path,{recursive:true,force:true});
  await compilePack(src,p.path);
  await extractPack(p.path,tmp+"/compact-"+p.name,{documentType:p.type});
  for(const f of ["LOCK","LOG","LOG.old"])fs.rmSync(p.path+"/"+f,{force:true});
}
const stage=tmp+"/stage",check=tmp+"/installed";
mkdir(stage); mkdir("dist");
for(const name of ["system.json","README.md","noctis.css","foundry.mjs","sheet.mjs","codex.mjs","engine.mjs","lang","lore","tests","assets","packs"]){
  fs.cpSync(name,stage+"/"+name,{recursive:true,filter:f=>!["clans-west.png","clans-east.png","LOCK","LOG","LOG.old"].includes(path.basename(f))});
}
// Theme source colours and vector assets must be neutral too, including token fallbacks.
function assertPalette(file){
  for(const [,value] of fs.readFileSync(file,"utf8").matchAll(/#([a-f0-9]{3,8})\b/gi)){
    const c=value.length<=4?value.split(""):value.match(/../g);
    assert(c[0]===c[1]&&c[1]===c[2],"Colour #"+value+" in "+file);
  }
}
assertPalette(stage+"/noctis.css");
for(const name of fs.readdirSync(stage+"/assets",{recursive:true})){
  if(name.endsWith(".svg"))assertPalette(stage+"/assets/"+name);
  if(!/\.(?:png|webp|jpe?g)$/i.test(name))continue;
  const pixels=await sharp(stage+"/assets/"+name).toColourspace("srgb").removeAlpha().raw().toBuffer();
  for(let i=0;i<pixels.length;i+=3)assert(pixels[i]===pixels[i+1]&&pixels[i+1]===pixels[i+2],"Colour pixel in "+name);
}
const absolute=path.resolve(zip);
fs.rmSync(absolute,{force:true});
exec("zip",["-q","-X","-r",absolute,"."],{cwd:stage});
exec("unzip",["-q",absolute,"-d",check]);
assert.deepEqual(json(check+"/system.json"),manifest);
exec(process.execPath,["tests/rules.mjs"],{cwd:check,stdio:"inherit"});
let docs=0,pages=0,links=0;
const report={version:manifest.version,sha256:hash(fs.readFileSync(absolute)),packs:{}};
for(const p of manifest.packs){
  const data=await unpack(check+"/"+p.path,"installed-"+p.name,p.type);
  report.packs[p.name]=data.length;
  assert(data.length>0);
  docs+=data.length;
  for(const d of data){
    pages+=d.pages?.length||0;
    if(p.name!=="heroes"){
      const expected=sources.get(p.name+"."+d._id);
      assert.equal(d.name,expected.name);
      assert(bilingual(d.name),d.name);
      if(d.pages)assert.deepEqual(d.pages.map(q=>q._id),expected.pages.map(q=>q._id));
    }
    if(["clans","arts","lexicon"].includes(p.name)){
      const source=sources.get(p.name+"."+d._id);
      assert.equal(d.pages.length,1);
      assert.equal(d.pages[0].text.content,source.pages[0].text.content);
      assert.equal(d.pages[0]._id,source.pages[0]._id);
      for(const m of d.pages[0].text.content.matchAll(/@UUID\[Compendium\.noctis\.(\w+)\.JournalEntry\.(\w+)\]/g)){
        assert(sources.has(m[1]+"."+m[2]),m[0]); links++;
      }
    }
  }
}
const words=books.lexicon.length;
assert.equal(sources.size,173+words);assert.equal(docs,175+words);assert.equal(pages,158+words);assert(links>=80);
Object.assign(report,{bilingualEntries:sources.size,docs,pages,links,portraits:hashes.size,levels:books.arts.length*5});
fs.writeFileSync(zip+".json",JSON.stringify(report,null,2)+"\n");
console.log(report);
