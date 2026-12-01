import { z } from "zod";
import { parseHub, type HubDocument } from "./model";

export const libraryLimit=1024000;
export type HubPlan={id:string;name:string;document:HubDocument};
export type HubSync={epoch:string;fullRevision:number;updated:string[]};
export type HubLibrary={version:1;revision:number;plans:HubPlan[];sync?:HubSync};
export function displayHubPlanId(id:string):string{return id.slice(0,4)+'******'+id.slice(-6);}
const planId=z.string().regex(/^(?:[a-f0-9]{16}|[a-f0-9]{32})$/);
const schema=z.object({version:z.literal(1),revision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),sync:z.object({epoch:z.string().regex(/^[a-f0-9]{16}$/),fullRevision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),updated:z.array(planId).max(16)}).strict().optional(),plans:z.array(z.object({id:planId,name:z.string().trim().min(1).max(48).refine(s=>!/[\x00-\x1f\x7f]/.test(s)),document:z.unknown()}).strict()).max(16)}).strict();
export function newHubPlanId(existing:Iterable<string>=[]):string{
 const used=new Set(existing);
 for(let attempt=0;attempt<16;attempt++){
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  const id=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  if(!used.has(id))return id;
 }
 throw new Error('Unable to generate a unique HuB layout ID.');
}
export function parseLibrary(text:string):HubLibrary|null {
  if(new TextEncoder().encode(text).length>libraryLimit)return null;
  try{
    const value=schema.parse(JSON.parse(text));if(new Set(value.plans.map(p=>p.id)).size!==value.plans.length)return null;
    if(value.sync&&(value.sync.fullRevision>value.revision||new Set(value.sync.updated).size!==value.sync.updated.length||value.sync.updated.some(id=>!value.plans.some(p=>p.id===id))))return null;
    const plans:HubPlan[]=[];
    for(const plan of value.plans){const document=parseHub(JSON.stringify(plan.document));if(!document)return null;plans.push({...plan,document});}
    return {...value,plans};
  }catch{return null;}
}
export function applyHubSync(local:HubLibrary,incoming:HubLibrary):HubLibrary|null{
 const sync=incoming.sync;
 if(!sync)return incoming;
 const sameEpoch=local.sync?.epoch===sync.epoch;
 if(sync.fullRevision>0&&(!sameEpoch||local.revision<sync.fullRevision))return incoming;
 const updates=new Map(incoming.plans.filter(plan=>sync.updated.includes(plan.id)).map(plan=>[plan.id,plan]));
 const plans=local.plans.map(plan=>{const next=updates.get(plan.id);updates.delete(plan.id);return next??plan;});
 plans.push(...updates.values());
 return parseLibrary(JSON.stringify({...incoming,plans}));
}
