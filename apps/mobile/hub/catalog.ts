import { computed, onScopeDispose, ref, watch, type Ref } from "vue";
import { readResponseBytes } from "../limited-response";
import { t } from "../../../shared/i18n";
import { defaultHub, parseHub, type HubDocument } from "./model";
import { parseLibrary, applyHubSync, libraryLimit, type HubLibrary } from "../../../shared/hub/library";
import type { AndroidBridge } from "../native/bridge";

type Cache={library:HubLibrary;selected:string;migrated:boolean};
export function readCatalog(raw:string):Cache|null {
  try{const data=JSON.parse(raw),library=parseLibrary(JSON.stringify(data.library));if(!library||typeof data.migrated!=="boolean"||typeof data.selected!=="string"||(data.selected&&!library.plans.some(p=>p.id===data.selected)))return null;return {library,selected:data.selected,migrated:data.migrated};}catch{return null;}
}
function emptyHub(){const document=defaultHub();document.pages[0].widgets=[];document.pages[0].portrait=[];document.pages[0].landscape=[];return document;}
export function useHubCatalog(android:AndroidBridge|undefined,remote:{api(path:string,init?:RequestInit,maximum?:number):Promise<Response>},active:Readonly<Ref<boolean>>,hold:Readonly<Ref<boolean>>) {
  const legacy=android?.getHubDocument?.()||"",cached=readCatalog(android?.getHubCatalog?.()||"");
  const library=ref<HubLibrary>(cached?.library||{version:1,revision:0,plans:[]}),selected=ref(cached?.selected||"");
  const migrated=ref(cached?.migrated||false),issue=ref(""),syncing=ref(false);
  const initial=cached?cached.library.plans.find(p=>p.id===cached.selected)?.document:parseHub(legacy);
  const document=ref<HubDocument>(initial|| (cached?emptyHub():defaultHub()));
  const name=computed(()=>library.value.plans.find(p=>p.id===selected.value)?.name||t("本机方案"));
  let timer:ReturnType<typeof setTimeout>|undefined,abort:AbortController|undefined,epoch=0,closed=false,failures=0;
  let pending:Cache|undefined,verifiedRevision:number|undefined;
  function applyPending(){
    if(!pending||hold.value)return;
    const cache=pending;
    const selectedDocument=cache.library.plans.find(p=>p.id===cache.selected)?.document;
    const sameDocument=!selectedDocument||selectedDocument===document.value||JSON.stringify(selectedDocument)===JSON.stringify(document.value);
    const unchanged=sameDocument&&cache.selected===selected.value&&cache.migrated===migrated.value&&
      cache.library.revision===library.value.revision&&JSON.stringify(cache.library)===JSON.stringify(library.value);
    if(!unchanged){
      if(android?.saveHubCatalog&&!android.saveHubCatalog(JSON.stringify(cache))){
        issue.value=t("保存失败，请重试；当前配置仍保留。");
        return;
      }
      const next=selectedDocument||emptyHub();
      library.value=cache.library;selected.value=cache.selected;migrated.value=cache.migrated;
      if(!selectedDocument||!sameDocument)document.value=next;
    }
    pending=undefined;issue.value="";
  }
  watch(hold,value=>{if(!value)applyPending();});
  let manualSelection=cached?.selected||"";
  function select(id:string){
    const cache=pending??{library:library.value,selected:selected.value,migrated:migrated.value};
    if(!cache.library.plans.some(p=>p.id===id))return;
    manualSelection=id;
    pending={...cache,selected:id};applyPending();
  }
  async function responseText(response:Response,limit:number){
    try{return new TextDecoder("utf-8",{fatal:true}).decode(await readResponseBytes(response,limit));}
    catch(error){if(error instanceof Error&&error.name==="AbortError")throw error;throw new Error(t("HuB 方案超出限制或包含无效内容"));}
  }
  async function sync(){
    if(closed||!active.value||syncing.value)return;
    const mark=epoch;syncing.value=true;abort=new AbortController();const controller=abort;const deadline=setTimeout(()=>controller.abort(),4500);
    try{
      const candidate=pending?.library??library.value;
      const conditional=verifiedRevision===candidate.revision&&(pending?.migrated??migrated.value);
      const response=await remote.api("/api/hub/layouts",{signal:controller.signal,headers:conditional?{"If-None-Match":'"hub-'+candidate.revision+'"'}:{}},libraryLimit);
      if(mark!==epoch||controller.signal.aborted)return;
      if(response.status===304){
        if(!conditional)throw new Error(t("方案同步失败，正在使用本地保存的方案。"));
        if(pending)applyPending();else issue.value="";
        failures=pending&&!hold.value?failures+1:0;
        return;
      }
      if(response.status===404)throw new Error(t("请更新电脑端以管理 HuB 方案。"));
      if(!response.ok)throw new Error(t("方案同步失败，正在使用本地保存的方案。"));
      let next=parseLibrary(await responseText(response,libraryLimit)),choice=pending?.selected??selected.value;
      if(mark!==epoch||controller.signal.aborted)return;
      if(!next)throw new Error(t("HuB 方案超出限制或包含无效内容"));
      if(!(pending?.migrated??migrated.value)&&legacy){
        const old=parseHub(legacy);if(!old)throw new Error(t("HuB 配置无法读取，保存前不会覆盖原配置。"));
        let name=t("手机方案");const device=android?.getDeviceName?.()?.trim();if(device){const prefix=name+" · ";name=prefix;for(const char of device){if((name+char).length>48)break;name+=char;}}
        const result=await remote.api("/api/hub/layouts/import",{method:"POST",signal:controller.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({name,document:old})},libraryLimit+1024);
        if(!result.ok)throw new Error(t("原有手机方案尚未同步，请在电脑端检查方案数量和可用空间。"));
        const body=await responseText(result,libraryLimit+256);
        const data=JSON.parse(body),parsed=parseLibrary(JSON.stringify(data.library));if(!parsed||!parsed.plans.some(p=>p.id===data.selected))throw new Error(t("HuB 方案超出限制或包含无效内容"));
        next=parsed;choice=parsed.plans.some(plan=>plan.id===manualSelection)?manualSelection:data.selected;
      }
      if(mark!==epoch||controller.signal.aborted)return;
      const merged=applyHubSync(candidate,next);if(!merged)throw new Error(t("手机方案空间不足，请在电脑端选择全量覆盖同步。"));next=merged;
      if(!next.plans.some(p=>p.id===choice))choice=next.plans[0]?.id||"";
      verifiedRevision=next.revision;
      pending={library:next,selected:choice,migrated:true};applyPending();
      failures=pending&&!hold.value?failures+1:0;
    }catch(error){if(mark===epoch){issue.value=error instanceof Error&&error.name!=="AbortError"?error.message:t("方案同步失败，正在使用本地保存的方案。");failures++;}}
    finally{clearTimeout(deadline);if(abort===controller)abort=undefined;if(mark===epoch)syncing.value=false;if(!closed&&mark===epoch&&active.value)timer=setTimeout(()=>void sync(),Math.min(30000,failures?5000*2**Math.min(3,failures):3000));}
  }
  watch(active,value=>{verifiedRevision=undefined;epoch++;clearTimeout(timer);abort?.abort();syncing.value=false;if(value)void sync();},{immediate:true,flush:"sync"});
  onScopeDispose(()=>{closed=true;epoch++;clearTimeout(timer);abort?.abort();});
  return {document,library,selected,name,issue,syncing,select,sync:()=>{clearTimeout(timer);return sync();}};
}
