import {traditions} from "./arts.mjs";
import {discs} from "../engine.mjs";

// Keep the original API used by codex.mjs and macros. One source for the sheet and the pack.
export const levels=[...discs,"Квиетус • Cruscitus"].map(name=>
  traditions[name].powers.map(({name,system})=>name+"|"+system)
);
