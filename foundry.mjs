import {lexicon} from "./lore/lexicon.mjs";
import "./lore/reader.mjs";
import {id,defaults,gearDefaults,derive,example,generate,clans,roads} from "./engine.mjs";
import {makeState,attach} from "./sheet.mjs";
const F=foundry.data.fields, A=foundry.applications, D=foundry.documents;
const asset=name=>`systems/${id}/assets/${name}.png`;
function schema(obj){
 return Object.fromEntries(Object.entries(obj).map(([k,v])=>{
  const o={required:true,nullable:false,initial:v};
  if(Array.isArray(v))return [k,new F.ArrayField(new F.NumberField({integer:true,min:0,max:6,nullable:false}),{...o,initial:()=>v.slice(),validate:a=>a.length===v.length})];
  if(typeof v==="object")return [k,new F.SchemaField(schema(v))];
  if(typeof v==="string")return [k,new F.StringField({...o,blank:true,...(k==="clan"?{choices:Object.keys(clans)}:k==="road"?{choices:Object.keys(roads)}:{})})];
  if(typeof v==="boolean")return [k,new F.BooleanField(o)];
  return [k,new F.NumberField({...o,integer:true,min:0})];
 }));
}
class Vampire extends foundry.abstract.TypeDataModel {
 static defineSchema(){return schema(defaults())}
}
class Equipment extends foundry.abstract.TypeDataModel {
 static defineSchema(){return schema(gearDefaults())}
}
class NoctisActor extends D.Actor {
 getRollData(){return {...super.getRollData(),initiative:derive(this.system).init}}
}
const confirm=content=>A.api.DialogV2.confirm({window:{title:"Noctis"},content,rejectClose:false,modal:true});
const asActor=g=>({name:g.name,type:"vampire",system:g.system,...(g.art?{img:asset(g.art),prototypeToken:{texture:{src:asset(g.art)},actorLink:true}}:{prototypeToken:{actorLink:true}})});
async function create(g){
 const a=await CONFIG.Actor.documentClass.create(asActor(g));if(a)await a.sheet.render({force:true});return a
}
class Codex extends A.sheets.ActorSheetV2 {
 static DEFAULT_OPTIONS={classes:["nx-app"],tag:"div",position:{width:980,height:850},window:{resizable:true,icon:"fa-solid fa-book-open"}};
 nxState=makeState();
 async _renderHTML(){return document.createElement("section")}
 _replaceHTML(root,content){
  const actor=this.document, state=this.nxState;
  const top=state.resetScroll?0:(content.querySelector(".nx-scroll")?.scrollTop||0);state.resetScroll=false;
  if(!state.loaded&&!actor.system.concept&&!actor.system.audit&&actor.isOwner)state.tab=4;
  state.loaded=true;
  const before=actor.system.toObject();
  root.className="nx-sheet";content.replaceChildren(root);
  attach(root,state,{
   asset,read:()=>({name:actor.name,system:structuredClone(before),img:actor.img||"icons/svg/mystery-man.svg",editable:this.isEditable,
    items:Array.from(actor.items).filter(i=>i.type==="relic").map(i=>({id:i.id,name:i.name,...i.system.toObject()}))}),
   save:async patch=>{
    const delta=patch.system?foundry.utils.diffObject(before,patch.system):{};
    await actor.update({...patch,system:delta});
   },
   confirm,create:async(g,clone)=>{
    if(clone)return create(g);
    state.resetScroll=true;
    await actor.update({name:g.name,system:g.system,...(g.art?{img:asset(g.art)}:{})});
    if(root.isConnected)await this.render();
   },
   portrait:()=>new A.apps.FilePicker({type:"image",current:actor.img,callback:path=>actor.update({img:path})}).render({force:true}),
   warn:m=>ui.notifications.warn(m),
   dice:async n=>{const raw=await new foundry.dice.Roll(n+"d10").evaluate();return {raw,dice:raw.dice[0].results.map(x=>x.result)}},
   post:async(raw,content)=>{
    const data={speaker:D.ChatMessage.getSpeaker({actor,token:this.token}),rolls:[raw],content};
    D.ChatMessage.applyMode(data);await D.ChatMessage.create(data);return !data.blind||game.user.isGM;
   },
   item:async(op,key)=>{
    if(op==="newItem"){
     const [item]=await actor.createEmbeddedDocuments("Item",[{type:"relic",name:"Новый предмет"}]);return item?.sheet.render({force:true})
    }
    const item=actor.items.get(key);if(!item)return;
    if(op==="open")return item.sheet.render({force:true});
    if(op==="wear")return item.update({"system.worn":!item.system.worn});
    if(op==="drop"&&await confirm("Удалить предмет из инвентаря?"))return item.delete();
   }
  });
  root.querySelector(".nx-scroll").scrollTop=top;
 }
}
class Relic extends A.sheets.ItemSheetV2 {
 static DEFAULT_OPTIONS={classes:["nx-app"],tag:"div",position:{width:470,height:570},window:{resizable:true}};
 async _renderHTML(){return document.createElement("section")}
 _replaceHTML(root,content){
  const doc=this.document;root.className="nx-sheet";content.replaceChildren(root);
  equipmentEditor(root,{...doc.system.toObject(),name:doc.name},async({name,...system})=>{if(this.isEditable){await doc.update({name,system});await this.close()}});
 }
}
import {equipmentEditor} from "./sheet.mjs";
Hooks.once("init",()=>{
 CONFIG.Actor.documentClass=NoctisActor;
 CONFIG.Actor.dataModels.vampire=Vampire;
 CONFIG.Item.dataModels.relic=Equipment;
 CONFIG.Combat.initiative={formula:"1d10 + @initiative",decimals:0};
 for(const [doc,sheet,type,label] of [[D.Actor,Codex,"vampire","Noctis • Cainite (Каинит)"],[D.Item,Relic,"relic","Noctis • Equipment (Снаряжение)"]]){
  A.apps.DocumentSheetConfig.registerSheet(doc,id,sheet,{types:[type],label,makeDefault:true});
 }
 game.noctis={check:checkPacks,generate:opts=>create(generate(opts)),example:key=>create(example(key)),derive};
});


// Диагностика только читает встроенные сборники.
async function checkPacks(){
 const result=[];
 for(const [name,count] of Object.entries({rules:15,clans:13,arts:18,roads:7,traits:51,nature:14,heroes:2,equipment:22,gifts:24,rites:9,lexicon:lexicon.length})){
  try{
   const pack=game.packs.get("noctis."+name),docs=await pack.getDocuments();
   const pages=docs.reduce((n,x)=>n+(x.pages?.size||0),0);
   result.push({name,count:docs.length,pages,ok:docs.length===count&&(["equipment","heroes"].includes(name)||(["clans","arts","lexicon"].includes(name)?docs.every(d=>d.pages?.size===1):pages>=count))});
  }catch(e){result.push({name,ok:false,error:e.message})}
 }
 console.table(result);
 if(result.every(r=>r.ok)&&result.reduce((v,r)=>v+r.pages,0)===158+lexicon.length)ui.notifications.info("Noctis • Доступны все 11 сборников. Записей — "+(175+lexicon.length)+", страниц — "+(158+lexicon.length)+".");
 else ui.notifications.warn("Noctis • Проверьте сборники и права. Подробности в консоли.");
 return result;
}
