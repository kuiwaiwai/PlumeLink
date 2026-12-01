import { t } from "../../shared/i18n";
import { newHubPlanId, type HubLibrary, type HubPlan } from "../../shared/hub/library";

export function mergeHubPlans(base:HubLibrary,local:HubLibrary,latest:HubLibrary){
  const plans=[...latest.plans], copies=new Map<string,string>();
  const ids=new Set([...plans,...local.plans].map(plan=>plan.id));
  const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
  function keepCopy(plan:HubPlan){
    const id=newHubPlanId(ids);
    ids.add(id);
    const suffix=" · "+t("本地副本");
    const name=plan.name.slice(0,48-suffix.length).replace(/[\uD800-\uDBFF]$/,"").trimEnd()+suffix;
    plans.push({...plan,id,name});copies.set(plan.id,id);
  }
  let keptDeletions=0;
  for(const original of base.plans){
    if(local.plans.some(plan=>plan.id===original.id))continue;
    const index=plans.findIndex(plan=>plan.id===original.id);
    if(index<0)continue;
    if(same(original,plans[index]))plans.splice(index,1);
    else keptDeletions++;
  }
  for(const edit of local.plans){
    const original=base.plans.find(plan=>plan.id===edit.id);
    if(same(edit,original))continue;
    const index=plans.findIndex(plan=>plan.id===edit.id),remote=plans[index];
    if(same(edit,remote))continue;
    if(!original&&!remote){plans.push(edit);continue;}
    if(!original||!remote){keepCopy(edit);continue;}
    const renamed=edit.name!==original.name,redesigned=!same(edit.document,original.document);
    const nameConflict=renamed&&remote.name!==original.name&&remote.name!==edit.name;
    const layoutConflict=redesigned&&!same(remote.document,original.document)&&!same(remote.document,edit.document);
    if(nameConflict||layoutConflict){keepCopy(edit);continue;}
    plans[index]={...remote,name:renamed?edit.name:remote.name,document:redesigned?edit.document:remote.document};
  }
  return {plans,copies,keptDeletions};
}
