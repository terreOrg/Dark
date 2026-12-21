import {execFileSync as exec} from "node:child_process";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {extractPack} from "@foundryvtt/foundryvtt-cli";
import {books} from "../codex.mjs";

const manifest=JSON.parse(fs.readFileSync("system.json"));
const zip="dist/noctis-"+manifest.version+".zip";
const report=JSON.parse(fs.readFileSync(zip+".json"));
assert.equal(report.version,manifest.version);
assert.equal(createHash("sha256").update(fs.readFileSync(zip)).digest("hex"),report.sha256);
const scratch=fs.mkdtempSync(path.join(tmpdir(),"installed-"));
const root=scratch+"/noctis";
exec("unzip",["-q",zip,"-d",root]);
for(const filename of fs.readdirSync(root,{recursive:true})){
  const file=path.join(root,filename);
  if(!fs.statSync(file).isFile())continue;
  assert(fs.readFileSync(file).equals(fs.readFileSync(filename)),filename+" differs between GitHub and ZIP");
}
for(const {name,type} of manifest.packs){
  const dir=scratch+"/"+name;
  await extractPack(root+"/packs/"+name,dir,{documentType:type});
  const data=fs.readdirSync(dir).filter(f=>f.endsWith(".json")).map(f=>JSON.parse(fs.readFileSync(dir+"/"+f)));
  assert.equal(data.length,report.packs[name]);
  if(name==="heroes")continue;
  for(const d of data) assert(/[a-z]/i.test(d.name) && d.name.includes("("),d.name);
  if(name==="equipment")continue;
  assert.equal(data.length,books[name].length);
  for(const entry of books[name]){
    const doc=data.find(d=>d.name===entry.name);
    assert(doc,"Missing "+entry.name);
    assert.deepEqual(doc.pages.map(p=>p.name),entry.pages.map(p=>p[0]));
    if(name==="arts"||name==="clans"||name==="lexicon"){
      assert.equal(doc.pages.length,1);
      assert.equal(doc.pages[0].text.content,entry.pages[0][1]);
    }
  }
}
console.log("Distribution verified",manifest.version,report.sha256);
