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
mkdir("assets/clans");
const hashes=new Set();
for(const [i,name] of Object.keys(clans).entries()){
  const source=i===0?"assets/agata.png":i<=6?"assets/clans-west.png":"assets/clans-east.png";
  const picture=sharp(source);
  if(i){
    const {width,height}=await picture.metadata();
    const col=(i-1)%3,row=Math.floor(((i-1)%6)/3);
    const w=Math.floor(width/3),h=Math.floor(height/2);
    picture.extract({left:w*col+7,top:h*row+8,width:w-14,height:h-16});
  }
  const bytes=await picture.resize(360,520,{fit:"cover",position:"centre"}).webp({quality:90}).toBuffer();
  hashes.add(hash(bytes));
  fs.writeFileSync("assets/clans/"+name+".webp",bytes);
}
assert.equal(hashes.size,13);
const sources=new Map();
for(const pack of ["clans","arts"]){
  const before=await unpack("packs/"+pack,"original-"+pack);
  const documents=books[pack];
  assert.equal(documents.length,pack==="clans"?13:18);
  const src=tmp+"/src-"+pack;
  mkdir(src);
  for(const [i,e] of documents.entries()){
    const _id=key(pack,i),id=pageKey(pack,i),content=e.pages[0][1];
    assert.equal(e.pages.length,1);
    assert(!content.includes("undefined"));
    if(pack==="arts"){
      assert.equal((content.match(/class="nx-rank"/g)||[]).length,5);
      for(let j=1;j<=5;j++)assert(content.includes("●".repeat(j)+"○".repeat(5-j)));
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
for(const p of manifest.packs.filter(p=>!["arts","clans","heroes"].includes(p.name))){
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
    if(["clans","arts"].includes(p.name)){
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
assert.equal(sources.size,173);assert.equal(docs,175);assert.equal(pages,158);assert(links>=80);
Object.assign(report,{bilingualEntries:sources.size,docs,pages,links,portraits:hashes.size,levels:books.arts.length*5});
fs.writeFileSync(zip+".json",JSON.stringify(report,null,2)+"\n");
console.log(report);
