import {validDate} from "../../../shared/hub/calendar";
import {petLibraryAssetReferences} from './usePetLibrary';
import {widgetColorKeys,widgetOptions} from "../../../shared/hub/options";
import type {HubAppearance} from "../../../shared/hub/design";
import { computed, ref, watch } from "vue";
import { invokeWithTimeout as invoke } from "../bridge";
import { t } from "../../../shared/i18n";
import { newHubPlanId, parseLibrary, type HubLibrary } from "../../../shared/hub/library";
import { defaultHub, hubId, hubLimits, newWidget, normalizeHub, parseHub, setHubMode, viewHub, type HubWidget, type HubDocument } from "../../../shared/hub/model";
import { relocateWidgets, supportedSizes, turnedSize, area, cellMask, widgetSizes } from "../../../shared/hub/grid";
import {layoutDefinition} from "../../../shared/hub/styles";
import {hubStepsSchema} from "../../../shared/hub/actions";
import {transferWidget} from "../../../shared/hub/independent-pages";
import { mergeHubPlans } from "../hub-plan-merge";
import {independentComponents} from '../../../shared/hub/independent-components';
const revisionConflict="方案已在其它位置更新，请重新读取后再保存";
const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value));
type EditorLocation={selected:string;pageId:string;wide:boolean;widget?:string};
type EditorSnapshot=EditorLocation & {plans:string;draft?:string};
export function useHubEditor({independentOrientations=false}={}){
  const library=ref<HubLibrary>({version:1,revision:0,plans:[]}),baseline=ref(JSON.stringify({version:1,revision:0,plans:[]})),selected=ref(""),pageId=ref(""),wide=ref(false),draft=ref<HubWidget>(),busy=ref(false),error=ref(""),notice=ref("");
  const conflict=ref(false),mergeNotice=ref("");
  const plan=computed(()=>library.value.plans.find(p=>p.id===selected.value));
  const view=computed(()=>plan.value?viewHub(plan.value.document,wide.value):undefined);
  const page=computed(()=>view.value?.pages.find(p=>p.id===pageId.value)||view.value?.pages[0]);
  const pendingDraft=computed(()=>!!draft.value&&JSON.stringify(draft.value)!==JSON.stringify(page.value?.widgets.find(w=>w.id===draft.value?.id)));
  const dirty=computed(()=>JSON.stringify(library.value)!==baseline.value||pendingDraft.value);
  const occupied=computed(()=>page.value?.widgets.reduce((sum,w)=>sum+area(w.size),0)||0);
  const past=ref<EditorSnapshot[]>([]),future=ref<EditorSnapshot[]>([]);
  let restoring=false,appearanceEditing=false,appearanceRecorded=false;
  const canUndo=computed(()=>{
    if(pendingDraft.value)return true;
    if(!past.value.length)return false;
    const current=JSON.stringify(library.value.plans);
    return past.value.some(entry=>entry.plans!==current);
  });
  const canRedo=computed(()=>future.value.length>0);
  let locationBeforeBrowsing: EditorLocation | undefined;
  function location():EditorLocation {
    return {selected:selected.value,pageId:page.value?.id||"",wide:wide.value,widget:draft.value?.id};
  }
  function rememberLocation(){locationBeforeBrowsing ??= location();}
  function snapshot(includeDraft=false,at?:EditorLocation):EditorSnapshot {
    return {...(at??location()),plans:JSON.stringify(library.value.plans),
      draft:includeDraft&&!at&&pendingDraft.value?JSON.stringify(draft.value):undefined};
  }
  function trimHistory(){
    while(past.value.length+future.value.length>30||[...past.value,...future.value].reduce((sum,entry)=>sum+2*(entry.plans.length+(entry.draft?.length||0)),0)>4*1024*1024){
      if(past.value.length)past.value.shift();else future.value.shift();
    }
  }
  function checkpoint(){recordCheckpoint(false);}
  function recordCheckpoint(keepDraft:boolean){if(busy.value)return;const entry=snapshot(keepDraft);if(past.value.at(-1)?.plans!==entry.plans)past.value.push(entry);else past.value[past.value.length-1]=entry;}
  function changed(){locationBeforeBrowsing=undefined;future.value=[];trimHistory();notice.value="";mergeNotice.value="";}
  watch(draft,()=>{if(!restoring&&pendingDraft.value)changed();},{deep:true,flush:"sync"});
  function restore(entry:EditorSnapshot){
    mergeNotice.value="";locationBeforeBrowsing=undefined;restoring=true;
    try{library.value.plans=JSON.parse(entry.plans);selected.value=entry.selected;pageId.value=entry.pageId;wide.value=entry.wide;const widget=page.value?.widgets.find(w=>w.id===entry.widget);draft.value=entry.draft?JSON.parse(entry.draft):widget?clone(widget):undefined;error.value="";notice.value="";}finally{restoring=false;}
  }
  function undo(){
    if(busy.value||!canUndo.value)return;
    const current=snapshot(true,locationBeforeBrowsing);
    if(pendingDraft.value){future.value.push(current);const widget=page.value?.widgets.find(w=>w.id===draft.value?.id);restoring=true;draft.value=widget?clone(widget):undefined;restoring=false;error.value="";notice.value="";}
    else{let entry=past.value.pop();while(entry?.plans===current.plans)entry=past.value.pop();if(!entry)return;future.value.push(current);restore(entry);}
    trimHistory();
  }
  function redo(){if(busy.value||!canRedo.value)return;const entry=future.value.pop()!;past.value.push(snapshot(true,locationBeforeBrowsing));restore(entry);trimHistory();}
  function fail(){error.value=t("页面空间不足，请调整组件尺寸或使用新页面。");return false;}
  function uniquePlanName(name:string){
    const base=name.trim(),names=new Set(library.value.plans.map(plan=>plan.name));
    let candidate=base;
    for(let index=2;names.has(candidate);index++){
      const suffix=' '+index;
      candidate=base.slice(0,48-suffix.length).replace(/[\uD800-\uDBFF]$/,'')+suffix;
    }
    return candidate;
  }
  function nextPageTitle(){const base=t('新页面'),names=new Set(plan.value?.document.pages.map(page=>page.title));let title=base;for(let n=2;names.has(title);n++)title=base+' '+n;return title;}
  function document(next:HubDocument,remember=true,keepDraft=false){if(busy.value||!plan.value)return false;const parsed=parseHub(JSON.stringify(next));if(!parsed){error.value=t("HuB 配置超出限制或包含无效内容。");return false;}if(JSON.stringify(parsed)!==JSON.stringify(plan.value.document)){if(remember)recordCheckpoint(keepDraft);changed();plan.value.document=parsed;}error.value="";notice.value="";return true;}
  function beginAppearance(){appearanceEditing=true;appearanceRecorded=false;}
  function endAppearance(){appearanceEditing=false;appearanceRecorded=false;}
  function appearance(value:HubAppearance|undefined){
    if(!applyWidget()||!plan.value)return false;
    const next=clone(plan.value.document),before=JSON.stringify(next);
    if(independentOrientations){
      next.appearances??={portrait:next.appearance?{...next.appearance}:null,landscape:next.appearance?{...next.appearance}:null};
      next.appearances[wide.value?'landscape':'portrait']=value??null;delete next.appearance;
    }else next.appearance=value;
    const result=document(next,!appearanceEditing||!appearanceRecorded);
    if(result&&before!==JSON.stringify(plan.value.document))appearanceRecorded=true;return result;
  }
  function unifyColors(){
    if(!plan.value||!applyWidget())return false;
    const next=clone(plan.value.document);
    for(const page of [...next.pages,...(next.backup?.pages??[])]){
      const ids=independentOrientations?new Set(page[wide.value?'landscape':'portrait'].map(p=>p.id)):undefined;
      for(const widget of page.widgets){
        if(ids&&!ids.has(widget.id))continue;
        widget.tone="neutral";
        widget.options={...widget.options,followBoardColors:true};
        for(const key of widgetColorKeys)delete widget.options[key];
      }
    }
    if(!document(next))return false;
    selectWidget(draft.value?.id);
    return true;
  }
  function applyView(next=clone(view.value!),keepDraft=false){if(!plan.value)return false;if(new TextEncoder().encode(JSON.stringify(next)).length>hubLimits.bytes){error.value=t("方案素材超过容量限制，请减少自定义素材或拆分为多个方案。");return false;}const fitted=normalizeHub(next,wide.value,plan.value.document);return fitted?document(fitted,true,keepDraft):fail();}
  function draftError(){
    if(!draft.value)return "";
    if(draft.value.kind==='countdown'&&!validDate(widgetOptions(draft.value).countdownDate))return t("请输入 1900–2199 年内的有效日期。");
    if(!draft.value.title.trim()||draft.value.title.trim().length>48||/[\x00-\x1f\x7f]/.test(draft.value.title))return t("名称需为 1–48 个可见字符。");
    if(draft.value.steps.reduce((sum,step)=>sum+step.delay,0)>5000)return t("所有步骤的等待时间合计不能超过 5 秒。");
    const actions=draft.value.kind==='action'
      ? [{title:draft.value.title,steps:draft.value.steps},...(draft.value.options?.actionKeys??[])] : draft.value.kind==='dpad'?widgetOptions(draft.value).actionKeys: [];
    for(const action of actions){
      let message='';
      if(action.steps.some(step=>step.command.type==='launch'&&!step.command.id))message=t('请选择电脑快捷入口后再保存。');
      else if(action.steps.some(step=>step.command.type==='text'&&!step.command.text.length))message=t('请输入要发送的文字。');
      else if(action.steps.reduce((sum,step)=>sum+step.delay,0)>5000)message=t('所有步骤的等待时间合计不能超过 5 秒。');
      else if(!hubStepsSchema.safeParse(action.steps).success)message=t('操作步骤配置无效，请检查后重试。');
      if(message)return t('操作“{0}”：{1}',action.title,message);
    }
    return "";
  }
  function applyWidget(){
    if(busy.value)return false;
    if(!draft.value||!page.value||!pendingDraft.value)return true;
    const message=draftError();if(message){error.value=message;return false;}
    const next=clone(view.value!),target=next.pages.find(p=>p.id===page.value!.id)!;
    const index=target.widgets.findIndex(w=>w.id===draft.value!.id);if(index<0)return false;target.widgets[index]=clone(draft.value);
    if(!applyView(next))return false;draft.value=clone(page.value!.widgets.find(w=>w.id===draft.value!.id)!);return true;
  }
  function selectWidget(id:string|undefined){
    const widget=page.value?.widgets.find(w=>w.id===id);
    draft.value=widget?clone(widget):undefined;
  }
  function edit(widget:HubWidget){
    if(busy.value||!page.value?.widgets.some(w=>w.id===widget.id))return false;
    if(draft.value?.id===widget.id)return true;
    if(!applyWidget())return false;
    rememberLocation();selectWidget(widget.id);
    return true;
  }
  function clearSelection(){
    if(busy.value||!applyWidget())return false;
    if(draft.value){rememberLocation();draft.value=undefined;}
    return true;
  }
  function choose(id:string){
    if(selected.value===id)return true;
    if(!library.value.plans.some(p=>p.id===id)||!applyWidget())return false;
    rememberLocation();selected.value=id;pageId.value="";draft.value=undefined;error.value="";return true;
  }
  function orient(value:boolean){
    if(wide.value===value)return true;
    if(!applyWidget())return false;
    const id=draft.value?.id;
    endAppearance();rememberLocation();wide.value=value;selectWidget(id);error.value="";return true;
  }
  function choosePage(id:string){
    if(page.value?.id===id)return true;
    if(!view.value?.pages.some(p=>p.id===id)||!applyWidget())return false;
    rememberLocation();pageId.value=id;draft.value=undefined;error.value="";return true;
  }
  function importPlans(incoming:{name:string;document:HubDocument}[]){
    if(busy.value||!applyWidget())return false;
    if(!incoming.length||library.value.plans.length+incoming.length>16){error.value=t("最多保存 16 个 HuB 方案");return false;}
    const next=clone(library.value),names=new Set(next.plans.map(p=>p.name));
    for(const item of incoming){
      let document=parseHub(JSON.stringify(item.document));if(independentOrientations&&document)document=independentComponents(document);
      if(!document||!item.name.trim()||item.name.length>48||/[\x00-\x1f\x7f]/.test(item.name)){error.value=t("HuB 配置超出限制或包含无效内容。");return false;}
      const base=item.name.trim();let name=base;for(let suffix=2;names.has(name);suffix++){const tail=' '+suffix;name=base.slice(0,48-tail.length).replace(/[\uD800-\uDBFF]$/,'')+tail;}names.add(name);
      let id:string;try{id=newHubPlanId(next.plans.map(p=>p.id));}catch{error.value=t('方案 ID 无法生成，请重试。');return false;}
      next.plans.push({id,name,document});
    }
    if(!parseLibrary(JSON.stringify({version:1,revision:next.revision,plans:next.plans}))){error.value=t("HuB 方案超出限制或包含无效内容");return false;}
    checkpoint();changed();library.value=next;selected.value=next.plans.at(-1)!.id;pageId.value='';draft.value=undefined;error.value='';return true;
  }
  function addPlan(name=t("新方案"),value=defaultHub()){
    if(!applyWidget())return false;if(library.value.plans.length>=16){error.value=t("最多保存 16 个 HuB 方案");return false;}
    if(!name.trim()||name.trim().length>48||/[\x00-\x1f\x7f]/.test(name)){error.value=t("名称需为 1–48 个可见字符。");return false;}
    name=uniquePlanName(name);
    if(independentOrientations){const separated=independentComponents(value);if(!separated){error.value=t('HuB 配置超出限制或包含无效内容。');return false;}value=separated;}
    let id:string;try{id=newHubPlanId(library.value.plans.map(p=>p.id));}catch{error.value=t('方案 ID 无法生成，请重试。');return false;}
    checkpoint();changed();library.value.plans.push({id,name,document:clone(value)});selected.value=id;pageId.value="";draft.value=undefined;error.value="";return true;
  }
  function duplicatePlan(){
    if(!plan.value||!applyWidget())return false;
    const suffix=" "+t("副本");
    return addPlan(plan.value.name.slice(0,48-suffix.length).replace(/[\uD800-\uDBFF]$/,'')+suffix,plan.value.document);
  }
  function removePlan(){if(busy.value||!plan.value)return;recordCheckpoint(pendingDraft.value);changed();library.value.plans=library.value.plans.filter(p=>p.id!==selected.value);selected.value=library.value.plans[0]?.id||"";pageId.value="";draft.value=undefined;error.value="";}
  function moveWidgetToPage(targetId?:string){
    const widget=draft.value,origin=page.value,working=plan.value;
    if(!widget||!origin||!working||busy.value||targetId===origin.id)return false;
    const message=draftError();if(message){error.value=message;return false;}
    const next=clone(working.document),source=next.pages.find(p=>p.id===origin.id)!;
    let target=next.pages.find(p=>p.id===targetId);
    if(!target){
      if(targetId!==undefined)return false;
      if(next.pages.length>=hubLimits.pages)return fail();
      target={id:hubId(),title:nextPageTitle(),compact:true,interval:1,widgets:[],portrait:[],landscape:[]};
      next.pages.push(target);
    }
    const direction=wide.value?'landscape':'portrait';
    const current=source[direction].find(p=>p.id===widget.id);
    if(!current)return false;
    const blocked=transferWidget(source,target,widget,{direction,automatic:next.mode==='auto',resized:current.size!==widget.size});
    if(blocked){
      error.value=t(blocked==='portrait'?'目标页的竖屏布局放不下这个组件。':'目标页的横屏布局放不下这个组件。');return false;
    }
    const archived=next.backup?.pages.find(p=>p.id===source.id);
    const original=archived?.widgets.find(w=>w.id===widget.id);
    if(archived&&original&&next.backup){
      let destination=next.backup.pages.find(p=>p.id===target.id);
      if(!destination){
        destination={...target,widgets:[],portrait:[],landscape:[]};
        next.backup.pages.push(destination);
      }
      if(transferWidget(archived,destination,original)){
        error.value=t('目标页保存的独立布局空间不足。请在分别配置中调整后再移动。');return false;
      }
    }
    if(!document(next,true,pendingDraft.value))return false;
    pageId.value=target.id;selectWidget(widget.id);return true;
  }
  function duplicateWidget(newPage=false,targetId?:string){
    if(!draft.value||!applyWidget()||!page.value||!plan.value)return false;
    if(plan.value.document.pages.reduce((sum,p)=>sum+p.widgets.length,0)>=hubLimits.widgets)return fail();
    const widget={...clone(draft.value!),id:hubId(),x:0,y:0},next=clone(view.value!);
    const suffix=" "+t("副本");widget.title=widget.title.slice(0,48-suffix.length).replace(/[\uD800-\uDBFF]$/,'')+suffix;
    let target=next.pages.find(p=>p.id===(targetId||page.value!.id));if(!target)return fail();
    if(newPage){if(next.pages.length>=96)return fail();target={id:hubId(),title:nextPageTitle(),compact:true as const,interval:1 as const,widgets:[],portrait:[],landscape:[]};next.pages.push(target);}
    const grid=wide.value?{columns:8,rows:4}:{columns:4,rows:8};let occupied=0;for(const current of target.widgets)occupied|=cellMask(current.size,current.x,current.y,grid);
    const position=Array.from({length:32},(_,cell)=>({x:cell%grid.columns,y:Math.floor(cell/grid.columns)})).find(p=>{const mask=cellMask(widget.size,p.x,p.y,grid);return mask!==0&&(occupied&mask)===0;});if(!position)return fail();
    target.widgets.push({...widget,...position});
    if(!applyView(next))return false;pageId.value=target.id;draft.value=clone(page.value!.widgets.find(w=>w.id===widget.id)!);return true;
  }
  function addWidget(kind:HubWidget['kind'],name:string,styleId?:string,options:{position?:{x:number;y:number};newPage?:boolean}={}){
    if(!page.value||!applyWidget())return false;
    if(plan.value!.document.pages.reduce((n,p)=>n+p.widgets.length,0)>=hubLimits.widgets||options.newPage&&view.value!.pages.length>=96)return fail();
    const widget=newWidget(kind,name,styleId);
    const grid=wide.value?{columns:8,rows:4}:{columns:4,rows:8};
    const preferred=widget.size,[w,h]=widgetSizes[preferred];
    const recommended=layoutDefinition(widget)?.recommendedSizes||[];
    const sizes=supportedSizes(kind).filter(size=>area(size)<=area(preferred)).sort((a,b)=>{
      const rank=(size:typeof a)=>size===preferred?0:recommended.includes(size)?1:2;
      const ratio=(size:typeof a)=>Math.abs(Math.log(widgetSizes[size][0]*h/(widgetSizes[size][1]*w)));
      return rank(a)-rank(b)||area(b)-area(a)||ratio(a)-ratio(b);
    });
    const next=clone(view.value!);
    let target=next.pages.find(p=>p.id===page.value!.id)!;
    if(options.newPage){target={id:hubId(),title:nextPageTitle(),compact:true as const,interval:1,widgets:[],portrait:[],landscape:[]};next.pages.push(target);}
    let occupied=0;for(const current of target.widgets)occupied|=cellMask(current.size,current.x,current.y,grid);
    const anchor=options.newPage?undefined:options.position;
    const cells=Array.from({length:32},(_,cell)=>({x:cell%grid.columns,y:Math.floor(cell/grid.columns)}));
    const groups=anchor?[[anchor],cells.filter(p=>p.x<=anchor.x&&p.y<=anchor.y&&(p.x!==anchor.x||p.y!==anchor.y)).reverse()]:[cells];
    for(const positions of groups)for(const size of sizes){
      const [width,height]=widgetSizes[size];
      const position=positions.find(p=>{
        if(anchor&&(anchor.x>=p.x+width||anchor.y>=p.y+height))return false;
        const mask=cellMask(size,p.x,p.y,grid);
        return mask!==0&&(occupied&mask)===0;
      });
      if(!position)continue;
      target.widgets.push({...widget,size,...position});
      const fitted=normalizeHub(next,wide.value,plan.value!.document);
      if(fitted&&document(fitted)){pageId.value=target.id;selectWidget(widget.id);return true;}
      target.widgets.pop();
    }
    return fail();
  }
  function includeWidget(id:string){
    const widget=plan.value?.document.pages.find(p=>p.id===page.value?.id)?.widgets.find(w=>w.id===id);if(!widget||!applyWidget())return false;
    const copyId=independentOrientations?hubId():id;
    const preferred=wide.value?widget.size:turnedSize(widget.kind,widget.size),grid=wide.value?{columns:8,rows:4}:{columns:4,rows:8};
    const sizes=[...new Set([preferred,...supportedSizes(widget.kind).filter(size=>area(size)===area(widget.size)),...supportedSizes(widget.kind)])];
    for(const size of sizes){
      const next=clone(view.value!),target=next.pages.find(p=>p.id===page.value!.id)!;let occupied=0;for(const current of target.widgets)occupied|=cellMask(current.size,current.x,current.y,grid);
      const position=Array.from({length:32},(_,cell)=>({x:cell%grid.columns,y:Math.floor(cell/grid.columns)})).find(p=>{const mask=cellMask(size,p.x,p.y,grid);return mask!==0&&(occupied&mask)===0;});if(!position)continue;
      target.widgets.push({...clone(widget),id:copyId,size,...position});const fitted=normalizeHub(next,wide.value,plan.value!.document);if(fitted&&document(fitted)){draft.value=clone(page.value!.widgets.find(w=>w.id===copyId)!);return true;}
    }
    return fail();
  }
  function removeWidget(){if(!draft.value)return;const id=draft.value.id,next=clone(view.value!);next.pages.find(p=>p.id===page.value!.id)!.widgets=page.value!.widgets.filter(w=>w.id!==id);if(applyView(next,pendingDraft.value))draft.value=undefined;}
  const movePlanner=computed(()=>{
    const current=page.value,original=plan.value?.document,landscape=wide.value;
    if(!current||!original||busy.value||draftError())return;
    const index=original.pages.findIndex(p=>p.id===current.id);
    if(index<0)return;
    const previous={version:8 as const,mode:original.mode,pages:[original.pages[index]]};
    const edit=pendingDraft.value&&draft.value?clone(draft.value):undefined;
    const widgets=edit?current.widgets.map(w=>w.id===edit.id?edit:w):current.widgets;
    const grid=landscape?{columns:8,rows:4}:{columns:4,rows:8};
    const encoder=new TextEncoder();
    // A one-byte placeholder keeps the document overhead constant across hover targets.
    const otherPages=original.pages.map((p,i)=>i===index?0:p);
    const fixedBytes=encoder.encode(JSON.stringify({...original,pages:otherPages})).length-1;
    type Candidate={placed:HubWidget[];page:HubDocument['pages'][number]};
    const cells=new Map<number,Candidate|null>();
    let source='';
    return (id:string,x:number,y:number,size?:HubWidget['size'])=>{
      if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=grid.columns||y<0||y>=grid.rows)return null;
      const binding=id+(size??'');
      if(source!==binding){
        const widget=widgets.find(w=>w.id===id);
        if(!widget||size!==undefined&&!supportedSizes(widget.kind).includes(size))return null;
        source=binding;cells.clear();
      }
      const cell=y*grid.columns+x;
      if(cells.has(cell))return cells.get(cell);
      const resized=size?widgets.map(w=>w.id===id?{...w,size}:w):widgets;
      const placed=relocateWidgets(resized,id,x,y,grid);
      let candidate:Candidate|null=null;
      if(placed){
        const fitted=normalizeHub({...previous,pages:[{...current,widgets:placed}]},landscape,previous);
        const changedPage=fitted?.pages[0];
        if(changedPage&&fixedBytes+encoder.encode(JSON.stringify(changedPage)).length<=hubLimits.bytes)
          candidate={placed,page:changedPage};
      }
      cells.set(cell,candidate);
      return candidate;
    };
  });
  function previewMove(id:string,x:number,y:number,size?:HubWidget['size']){
    return movePlanner.value?.(id,x,y,size)?.placed||null;
  }
  function move(id:string,x:number,y:number,size?:HubWidget['size']){
    const original=plan.value?.document,current=page.value;
    if(!current||!original||busy.value)return false;
    const message=draftError();if(message){error.value=message;return false;}
    const candidate=movePlanner.value?.(id,x,y,size);
    if(!candidate)return fail();
    const pages=original.pages.map(p=>p.id===current.id?candidate.page:p);
    if(!document({...original,pages},true,pendingDraft.value))return false;
    const selected=page.value?.widgets.find(w=>w.id===draft.value?.id);
    if(selected)draft.value=clone(selected);
    return true;
  }
  function addPage(){if(!applyWidget()||!plan.value)return;const next=clone(view.value!);if(next.pages.length>=96)return fail();const page={id:hubId(),title:nextPageTitle(),compact:true as const,interval:1 as const,widgets:[],portrait:[],landscape:[]};next.pages.push(page);if(applyView(next)){pageId.value=page.id;draft.value=undefined;}}
  function removePage(){if(!page.value||!view.value||view.value.pages.length<2)return;const next=clone(view.value);next.pages=next.pages.filter(p=>p.id!==page.value!.id);if(applyView(next,pendingDraft.value)){pageId.value="";draft.value=undefined;}}
  function renamePage(title:string,interval:number,compact=page.value?.compact===true){
    if(!page.value||!plan.value)return false;
    if(!title.trim()||title.trim().length>48||/[\x00-\x1f\x7f]/.test(title)){error.value=t('名称需为 1–48 个可见字符。');return false;}
    if(!applyWidget())return false;
    const next=clone(view.value!),target=next.pages.find(p=>p.id===page.value!.id)!;
    if(compact)target.compact=true;else delete target.compact;
    target.title=title.trim();target.interval=interval as typeof target.interval;return applyView(next);
  }
  function mode(value:"auto"|"separate",basis=wide.value){if(independentOrientations&&value!=="separate")return false;if(!plan.value||!applyWidget())return false;const next=setHubMode(plan.value.document,value,basis);if(!next)return fail();if(!document(next))return false;draft.value=undefined;return true;}
  async function readLatest(){
    const result=await invoke<unknown>("hub_action",{action:"list"});
    const data=parseLibrary(JSON.stringify(result));
    if(!data)throw new Error(t("HuB 方案超出限制或包含无效内容"));
    if(independentOrientations)for(const plan of data.plans){const separated=independentComponents(plan.document);if(!separated)throw new Error(t('HuB 配置超出限制或包含无效内容。'));plan.document=separated;}
    return data;
  }
  async function load(preserveContext=false){
    if(busy.value||preserveContext&&dirty.value)return;
    busy.value=true;error.value="";
    try{
      const data=await readLatest();
      const saved=JSON.stringify(data);
      if(preserveContext&&saved===baseline.value)return;
      const samePlan=data.plans.some(p=>p.id===selected.value);
      const previousPage=preserveContext&&samePlan?page.value?.id:undefined;
      const previousWidget=preserveContext&&samePlan?draft.value?.id:undefined;
      library.value=data;baseline.value=saved;conflict.value=false;mergeNotice.value="";
      if(!samePlan)selected.value=data.plans[0]?.id||"";
      pageId.value=view.value?.pages.some(p=>p.id===previousPage)?previousPage!:"";
      selectWidget(previousPage===page.value?.id?previousWidget:undefined);
      locationBeforeBrowsing=undefined;past.value=[];future.value=[];notice.value="";
    }
    catch(reason){error.value=typeof reason==="string"?reason:reason instanceof Error?reason.message:t("HuB 操作未能完成");}finally{busy.value=false;}
  }
  async function mergeLatest(){
    if(!conflict.value||busy.value||!applyWidget())return false;
    const local=parseLibrary(JSON.stringify(library.value));
    if(!local){error.value=t("HuB 方案超出限制或包含无效内容");return false;}
    busy.value=true;error.value="";
    try{
      const latest=await readLatest(),at=location();
      const {plans,copies,keptDeletions}=mergeHubPlans(JSON.parse(baseline.value),local,latest);
      const merged=parseLibrary(JSON.stringify({...latest,plans}));
      if(!merged)throw new Error(t("合并后超出方案限制。可先导出本地方案，或精简后再试。"));
      const latestPlans=JSON.stringify(latest.plans);
      library.value=merged;baseline.value=JSON.stringify(latest);
      const id=copies.get(at.selected)??at.selected;
      selected.value=plans.some(p=>p.id===id)?id:(plans[0]?.id??"");
      pageId.value=at.pageId;selectWidget(selected.value===id?at.widget:undefined);
      locationBeforeBrowsing=undefined;future.value=[];past.value=[];
      if(dirty.value){
        past.value.push({...at,selected:latest.plans.some(p=>p.id===at.selected)?at.selected:(latest.plans[0]?.id??""),plans:latestPlans});
        trimHistory();
      }
      conflict.value=false;
      mergeNotice.value=[copies.size?t("已为冲突的方案保留本地副本。"):"",
        keptDeletions?t("已保留在其它位置修改过的待删除方案。"):"",
        t(dirty.value?"合并完成，请检查后保存。":"当前方案已与最新版本一致。")].filter(Boolean).join(" ");
      return true;
    }catch(reason){error.value=typeof reason==="string"?reason:reason instanceof Error?reason.message:t("HuB 操作未能完成");return false;}
    finally{busy.value=false;}
  }
  function assetReferences(){
    const references=new Map<string,{kind:string;id:string}>();
    for(const asset of petLibraryAssetReferences())references.set('pet:'+asset.id,asset);
    const scan=(value:unknown):void=>{if(!value||typeof value!=='object')return;if(Array.isArray(value)){for(const item of value)scan(item);return;}for(const[key,item]of Object.entries(value)){if((key==='petAsset'||key==='imageAsset')&&typeof item==='string'&&/^[a-f0-9]{64}$/.test(item)){const kind=key==='petAsset'?'pet':'image';references.set(kind+':'+item,{kind,id:item});}else scan(item);}};
    scan(library.value.plans);scan(draft.value);for(const entry of [...past.value,...future.value]){scan(JSON.parse(entry.plans));if(entry.draft)scan(JSON.parse(entry.draft));}return [...references.values()];
  }
  async function save(scope:"all"|"current"|"local"="all"){
    if(scope==="local"&&!dirty.value)return true;
    if(busy.value||!applyWidget())return false;
    if((scope==="current"?library.value.plans.filter(p=>p.id===selected.value):library.value.plans).some(plan=>!plan.name.trim()||plan.name.trim().length>48||/[\x00-\x1f\x7f]/.test(plan.name))){error.value=t("名称需为 1–48 个可见字符。");return false;}
    if(scope==="current"&&!plan.value){error.value=t("请先选择需要同步的方案");return false;}
    const local=clone(library.value);const valid=parseLibrary(JSON.stringify({version:1,revision:local.revision,plans:scope==="current"?local.plans.filter(p=>p.id===selected.value):local.plans}));if(!valid){error.value=t("HuB 方案超出限制或包含无效内容");return false;}
    busy.value=true;error.value="";
    const references=assetReferences();
    try{const result=await invoke<unknown>("hub_action",{action:scope==="local"?"save-local":"save",revision:valid.revision,plans:valid.plans,...(scope==="current"?{current:selected.value}:{}),...(references.length?{protected:references}: {})}),data=parseLibrary(JSON.stringify(result));if(!data)throw new Error(t("HuB 操作未能完成"));const id=draft.value?.id;baseline.value=JSON.stringify(data);library.value=scope==="current"?{...data,plans:local.plans.map(p=>p.id===selected.value?data.plans.find(next=>next.id===p.id)!:p)}:data;const widget=page.value?.widgets.find(w=>w.id===id);draft.value=widget?clone(widget):undefined;conflict.value=false;mergeNotice.value="";notice.value=t(scope==="local"?"已保存到电脑，未同步至手机。":scope==="current"&&dirty.value?"当前方案已同步，其他修改仍未保存。":"已保存，手机连接后会自动同步。");return true;}
    catch(reason){
      const message=typeof reason==="string"?reason:reason instanceof Error?reason.message:t("HuB 操作未能完成");
      if(message===revisionConflict)conflict.value=true;
      error.value=message===revisionConflict?"":message;return false;
    }finally{busy.value=false;}
  }
  return {conflict,mergeNotice,mergeLatest,library,plan,view,page,wide,draft,busy,error,notice,dirty,selected,occupied,canUndo,canRedo,undo,redo,checkpoint,changed,load,save,assetReferences,importPlans,choose,orient,clearSelection,choosePage,addPlan,duplicatePlan,removePlan,moveWidgetToPage,duplicateWidget,addWidget,includeWidget,removeWidget,move,previewMove,edit,applyWidget,addPage,removePage,renamePage,mode,document,appearance,unifyColors,beginAppearance,endAppearance};
}
