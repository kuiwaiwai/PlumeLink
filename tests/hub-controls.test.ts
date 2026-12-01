import { afterEach,expect,it,vi } from "vitest";
import { effectScope,nextTick,ref } from "vue";
import { useHub } from "../apps/mobile/hub/useHub";
import { defaultHub } from "../shared/hub/model";
import type { AndroidBridge } from "../apps/mobile/native/bridge";
import type { NativeActions } from "../apps/mobile/native/actions";
import {bindScreenActions,dispatchNativeAction} from '../apps/mobile/native/actions';
import {newWidget,normalizeHub} from '../shared/hub/model';
afterEach(()=>vi.unstubAllGlobals());
function setup(online=false,allowed=false){const window=new EventTarget();vi.stubGlobal("window",window);let landscape=false;const first=defaultHub(),second=defaultHub();second.pages[0].widgets[0].title="Different";
 const library={version:1,revision:1,plans:[{id:"1111111111111111",name:"One",document:first},{id:"2222222222222222",name:"Two",document:second}]};
 const bridge={getHubEnabled:()=>true,isHubLandscape:()=>landscape,getHubCatalog:()=>JSON.stringify({library,selected:library.plans[0].id,migrated:true}),saveHubCatalog:vi.fn(()=>true)} as unknown as AndroidBridge;
 const remote={api:vi.fn(),send:vi.fn(async()=>{})},managing=ref(false),scope=effectScope(),hub=scope.run(()=>useHub(bridge,{...remote,apiBytes:vi.fn()},{managing,finish:vi.fn(),visible:ref(true),foreground:ref(true),online:ref(online),monitorAllowed:ref(true),allowed:()=>allowed,latency:()=>null,open:vi.fn(),close:vi.fn(),notice:vi.fn()}))!;
 const actions:NativeActions=new Map();return {hub,scope,managing,bridge,remote,actions,render:()=>{actions.clear();return hub.render(actions);},rotate:async()=>{landscape=!landscape;window.dispatchEvent(new Event("plumelink-appearance"));await nextTick();}};
}
it("keeps the dashboard free of editor controls",()=>{const s=setup();expect(s.render().controls.map(c=>c.kind)).toEqual(["hub-grid"]);expect(s.render().controls[0]).toMatchObject({columns:4,rows:8,fill:true});expect(s.actions.has("hub-add")).toBe(false);s.scope.stop();});
it('renders actual media text and honors the active player control capabilities',()=>{const s=setup(true,true);s.hub.av.state.value={version:1,media:{state:'ready',session:'a'.repeat(32),app:'Player',title:'Actual track',artist:'Artist',album:'Album',playing:true,positionMs:10000,durationMs:100000,artwork:null,controls:{playpause:true,previous:false,next:true}},volume:{state:'unavailable'}};const media=s.render().controls[0].children!.find(c=>c.status==='media')!;expect(media.secondary).toContain('Actual track');expect(media.secondary).toContain('Artist');expect(media.children![0].enabled).toBe(false);expect(media.children![1]).toMatchObject({enabled:true,icon:'pause',label:'暂停'});expect(media.children![2].enabled).toBe(true);s.scope.stop();});
it('scopes slider events to the current native screen and preserves mute state',async()=>{const s=setup(true,true),widget=newWidget('volume','Volume','volume-strip');const plan=s.hub.catalog.library.value.plans[0];plan.document.mode="auto";plan.document.pages[0].widgets=[widget];plan.document=normalizeHub(plan.document,true)!;s.hub.catalog.select(plan.id);s.hub.av.state.value={version:1,media:{state:'empty'},volume:{state:'ready',level:32,muted:true,endpoint:'b'.repeat(32)}};const view=s.render();const volume=view.controls[0].children!.find(c=>c.status==='volume')!;expect(volume.slider).toMatchObject({value:32,enabled:true,detail:'b'.repeat(32)});expect(volume.children).toHaveLength(1);expect(volume.children![0]).toMatchObject({selected:true,label:'取消静音'});bindScreenActions(s.actions,view.controls,42);const event={id:volume.slider!.actionId,value:{phase:'begin',gesture:1,endpoint:'b'.repeat(32),level:48}};expect(dispatchNativeAction(s.actions,event,0,false,41)).toBe(false);expect(dispatchNativeAction(s.actions,event,0,false,42)).toBe(true);await Promise.resolve();expect(s.remote.send).toHaveBeenCalledWith({type:'volume-set',endpoint:'b'.repeat(32),level:48});s.scope.stop();});
it("shows only layout selection and syncing on the phone",()=>{const s=setup();s.managing.value=true;const view=s.render();expect(view.controls.some(c=>c.kind==="hub-grid")).toBe(false);expect(view.controls.filter(c=>c.id.startsWith("hub-plan-"))).toHaveLength(2);expect(s.actions.has("hub-mode")).toBe(false);expect(s.actions.has("hub-add")).toBe(false);s.actions.get("hub-plan-2222222222222222")!(null);s.managing.value=false;expect(s.render().controls[0].children![0].label).toBe("Different");expect(s.bridge.saveHubCatalog).toHaveBeenCalledTimes(1);s.scope.stop();});
it("retains local selection if native saving fails",()=>{const s=setup();s.managing.value=true;vi.mocked(s.bridge.saveHubCatalog!).mockReturnValue(false);s.render();s.actions.get("hub-plan-2222222222222222")!(null);expect(s.hub.catalog.selected.value).toBe("1111111111111111");expect(s.render().controls.some(c=>c.id==="hub-sync-error")).toBe(true);s.scope.stop();});
it("rotates cached layouts without writing them",async()=>{const s=setup();await s.rotate();expect(s.render().controls[0]).toMatchObject({columns:8,rows:4});await s.rotate();expect(s.render().controls[0]).toMatchObject({columns:4,rows:8});expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();s.scope.stop();});
it('keeps telemetry changes out of clocks and control panels',()=>{const s=setup(true);s.hub.runtime.values.value={cpu:75};s.hub.runtime.history.value={cpu:[25,75]};const tiles=s.render().controls[0].children!;for(const tile of tiles.filter(c=>c.status!=='metric')){expect(tile.value).toBeUndefined();expect(tile.history).toEqual([]);expect(tile.warning).toBe(false);}expect(tiles.find(c=>c.status==='metric')!.value).toBe(75);s.scope.stop();});

it('invalidates queued native slider events after a failed write and restores the computer reading',async()=>{
 const s=setup(true,true);
 try{
  const plan=s.hub.catalog.library.value.plans[0],widget=newWidget('volume','Output','volume-strip');
  plan.document=normalizeHub({...plan.document,mode:'auto',pages:[{...plan.document.pages[0],widgets:[widget],portrait:[],landscape:[]}]},true)!;
  s.hub.catalog.select(plan.id);
  await nextTick();await Promise.resolve();await nextTick();
  const endpoint='d'.repeat(32);
  s.hub.av.state.value={version:1,media:{state:'empty'},volume:{state:'ready',endpoint,muted:false,level:27}};
  const render=()=>{
   const view=s.render();bindScreenActions(s.actions,view.controls,7);
   return view.controls[0].children![0].slider!;
  };
  const first=render().actionId!;
  const send=(id:string,phase:string,gesture:number,level:number)=>dispatchNativeAction(s.actions,{id,value:{phase,gesture,level,endpoint}},0,false,7);
  s.remote.send.mockRejectedValueOnce(new Error('no acknowledgement'));
  expect(send(first,'begin',1,64)).toBe(true);await Promise.resolve();await nextTick();
  const next=render();
  expect(next).toMatchObject({value:27,reportedValue:27,enabled:true});
  expect(next.actionId).not.toBe(first);expect(send(first,'move',1,88)).toBe(false);expect(send(first,'begin',1,88)).toBe(false);
  expect(s.remote.send).toHaveBeenCalledTimes(1);
  expect(send(next.actionId!,'begin',2,30)).toBe(true);expect(s.hub.volume.draft.value?.level).toBe(30);
 }finally{s.scope.stop();}
});

it('sends sampled history only to charts that draw it and keeps action definitions on the client',()=>{
 const s=setup(true,true);
 try{
  const metrics=(['value','history','bar','ring'] as const).map(presentation=>({...newWidget('metric',presentation),presentation,size:'1x1' as const}));
  const plan=s.hub.catalog.library.value.plans[0];
  plan.document=normalizeHub({...plan.document,mode:'auto',pages:[{...plan.document.pages[0],widgets:metrics,portrait:[],landscape:[]}]},true)!;
  s.hub.catalog.select(plan.id);
  s.hub.runtime.values.value={cpu:30};s.hub.runtime.history.value={cpu:[0,15,30]};
  const tiles=s.render().controls[0].children!;
  expect(tiles).toHaveLength(4);
  for(const tile of tiles){
   expect(tile.history).toEqual(tile.presentation==='history'?[0,15,30]:[]);
   expect(tile.value).toBe(30);
   for(const property of ['actionKeys','launchItems','checklist','metricFields'])expect(tile.options).not.toHaveProperty(property);
  }
 }finally{s.scope.stop();}
});

it('keeps custom metric typography, surface and plot settings in Android snapshots',()=>{
 const s=setup(true,true);
 try{
  const w=newWidget('metric','Monitor','metric-spark');
  const style={variant:'metric-spark',cornerRadius:8,padding:6,surface:'outline' as const,
   fontFamily:'mono' as const,fontWeight:700 as const,titleFontSize:13,valueFontSize:34,
   verticalAlign:'bottom' as const,showIcon:false,accentColor:'#00CC55',backgroundColor:'#202020',
   textColor:'#EEEEEE',mutedColor:'#CCCCCC',chartGrid:false,chartHeight:52,chartStroke:3,chartFill:18};
  w.options={...style,subtitle:'Custom caption',showUnit:false,warningEnabled:false};
  const plan=s.hub.catalog.library.value.plans[0];
  plan.document=normalizeHub({...plan.document,mode:'auto',pages:[{...plan.document.pages[0],widgets:[w],portrait:[],landscape:[]}]},true)!;
  s.hub.catalog.select(plan.id);
  s.hub.runtime.values.value={cpu:100};
  const tile=s.render().controls[0].children![0];
  expect(tile.options).toEqual(style);
  expect(tile).toMatchObject({detail:'100',unit:'',secondary:'Custom caption',warning:false});
 }finally{s.scope.stop();}
});

it('ignores stale checklist and timer taps after switching to a copy, and accepts current taps offline',()=>{
 const s=setup();
 try{
  const plans=s.hub.catalog.library.value.plans,doc=defaultHub(),check=newWidget('text','Tasks','text-checklist'),timer=newWidget('timer','Focus');
  check.options={...check.options,checklist:[{id:'task',text:'Read',done:false}]};
  doc.mode='auto';doc.pages[0].widgets=[timer,check];doc.pages[0].portrait=[];doc.pages[0].landscape=[];
  const normalized=normalizeHub(doc,false)!;
  for(const plan of plans)plan.document=normalized;
  s.hub.catalog.select(plans[0].id);
  const buttons=()=>{
   const view=s.render();bindScreenActions(s.actions,view.controls,17);
   return view.controls[0].children!.map(tile=>({tile,child:tile.children![0]}));
  };
  const first=buttons(),oldCallbacks=first.map(({child})=>s.actions.get(child.actionId!)!);
  s.hub.catalog.select(plans[1].id);
  const current=buttons();
  for(const {child} of first)expect(dispatchNativeAction(s.actions,{id:child.actionId},0,false,17)).toBe(false);
  for(const cb of oldCallbacks)cb(null);
  for(const {child,tile} of current){
   if(tile.status==='timer')expect(tile.timer?.running).toBe(false);
   else expect(child.selected).toBe(false);
   const tap=s.actions.get(child.actionId!)!;tap(null);tap(null);
  }
  for(const {child,tile} of buttons()){
   if(tile.status==='timer')expect(tile.timer?.running).toBe(true);
   else expect(child.selected).toBe(true);
  }
  s.hub.catalog.select(plans[0].id);
  for(const {child,tile} of buttons()){
   if(tile.status==='timer')expect(tile.timer?.running).toBe(false);
   else expect(child.selected).toBe(false);
  }
 }finally{s.scope.stop();}
});

it('shows masked layout IDs without clipboard actions or selection changes',()=>{
 const s=setup();
 try{
  s.managing.value=true;const rows=s.render().controls.filter(c=>c.id.startsWith('hub-plan-'));
  expect(rows).toHaveLength(2);
  for(const row of rows){const id=row.id.slice('hub-plan-'.length);expect(row.detail).toContain(id.slice(0,4)+'******'+id.slice(-6));expect(row).not.toHaveProperty('copyValue');expect(row.detail).not.toContain(id);}
  expect(s.hub.catalog.selected.value).toBe('1111111111111111');
 }finally{s.scope.stop();}
});
