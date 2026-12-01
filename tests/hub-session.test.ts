import {afterEach,expect,it,vi} from 'vitest';
import {effectScope,nextTick,ref} from 'vue';
import {useHubLocal} from '../apps/mobile/hub/local';
import {useHub} from '../apps/mobile/hub/useHub';
import {defaultHub,newWidget,normalizeHub} from '../shared/hub/model';
import {languagePreference} from '../shared/i18n';
import {widgetOptions} from '../shared/hub/options';
import type {AndroidBridge} from '../apps/mobile/native/bridge';
import type {NativeActions} from '../apps/mobile/native/actions';
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
function localSetup(){vi.useFakeTimers();const stored=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>stored.get(key)??null,setItem:(key:string,value:string)=>stored.set(key,value)});const visible=ref(true),scope=effectScope(),local=scope.run(()=>useHubLocal('regression',visible))!,options=widgetOptions(newWidget('timer','Timer'));return {scope,local,options,stored,visible};}
it('pauses using the current instant, even between display ticks',async()=>{const s=localSetup();s.local.toggleTimer('timer',s.options);await vi.advanceTimersByTimeAsync(750);s.local.toggleTimer('timer',s.options);expect(s.local.timer('timer',s.options).remaining).toBe(1500000-750);s.scope.stop();});
it('keeps a running timer stable when the system clock changes',async()=>{const s=localSetup();s.local.toggleTimer('timer',s.options);await vi.advanceTimersByTimeAsync(5000);vi.setSystemTime(Date.now()+600000);expect(s.local.timer('timer',s.options).remaining).toBe(1495000);s.scope.stop();const scope=effectScope(),restored=scope.run(()=>useHubLocal('regression',ref(true)))!;expect(restored.timer('timer',s.options).remaining).toBe(1495000);scope.stop();});
it('keeps checklist identity through edits and isolates copied plans',()=>{const s=localSetup(),item={id:'one',text:'Old text',done:false};s.local.toggle('plan-a:widget',item);expect(s.local.checked('plan-a:widget',{...item,text:'Edited'})).toBe(true);expect(s.local.checked('plan-b:widget',item)).toBe(false);s.scope.stop();});
it('retains more than 128 active timer states without eviction',()=>{const s=localSetup();for(let i=0;i<200;i++){s.local.resetTimer('plan:timer-'+i,s.options);s.local.toggleTimer('plan:timer-'+i,s.options);}expect(s.local.timer('plan:timer-0',s.options).running).toBe(true);s.scope.stop();const scope=effectScope(),restored=scope.run(()=>useHubLocal('regression',ref(true)))!;expect(restored.timer('plan:timer-0',s.options).running).toBe(true);scope.stop();});
it('migrates completion identity and prunes deleted tasks without dropping live tasks',()=>{vi.useFakeTimers();const widget='a'.repeat(16),plan='b'.repeat(16),scope=effectScope();vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({done:{[widget+':task:Old wording']:true},timers:{}}),setItem:()=>{}});const local=scope.run(()=>useHubLocal('migration',ref(true)))!;local.retain(new Set([plan+':'+widget]),new Map([[plan+':'+widget,new Set(['task'])]]));expect(local.checked(plan+':'+widget,{id:'task',text:'New wording',done:false})).toBe(true);local.retain(new Set([plan+':'+widget]),new Map([[plan+':'+widget,new Set<string>()]]));expect(local.checked(plan+':'+widget,{id:'task',text:'New wording',done:false})).toBe(false);scope.stop();});
function setup(syncCatalog=false){
 vi.useFakeTimers();vi.stubGlobal('window',new EventTarget());vi.stubGlobal('localStorage',{getItem:()=>null,setItem:()=>{}});
 const doc=defaultHub();doc.mode='auto';const action=newWidget('action','Action');action.confirm=true;doc.pages[0].widgets=[action,newWidget('media','Media')];const document=normalizeHub(doc,true)!;
 const library={version:1,revision:1,plans:[{id:'1111111111111111',name:'Layout',document}]},notice=vi.fn();
 let landscape=true;const android={getHubEnabled:()=>true,isHubLandscape:()=>landscape,getHubCatalog:()=>JSON.stringify({library,selected:library.plans[0].id,migrated:true}),saveHubCatalog:()=>true} as unknown as AndroidBridge;
 const remote={send:vi.fn(async()=>{}),api:vi.fn(async(path:string,_init?:RequestInit)=>path.endsWith('/layouts')?(syncCatalog?Response.json(library):new Response(null,{status:304})):Response.json({version:1,media:{state:'empty'},volume:{state:'unavailable'}}))};
 const visible=ref(true),allowed=ref(true),monitorAllowed=ref(true),scope=effectScope(),hub=scope.run(()=>useHub(android,{...remote,apiBytes:vi.fn()},{managing:ref(false),finish:()=>{},visible,foreground:ref(true),online:ref(true),monitorAllowed,allowed:()=>allowed.value,latency:()=>2,open:()=>{visible.value=false;},close:()=>{visible.value=true;},notice}))!;
 const actions:NativeActions=new Map();return {hub,scope,remote,notice,actions,visible,allowed,monitorAllowed,rotate:async()=>{landscape=!landscape;window.dispatchEvent(new Event('plumelink-appearance'));await nextTick();},render:()=>{actions.clear();return hub.render(actions);}};
}
it('invalidates a confirmation when the published action changes',async()=>{const s=setup();const card=s.render().controls[0].children!.find(c=>c.status==='action')!;s.actions.get(card.actionId!)!(null);expect(s.hub.stage.value).toBe('confirm');const next=JSON.parse(JSON.stringify(s.hub.catalog.document.value));next.pages[0].widgets[0].title='Changed';s.hub.catalog.document.value=next;await nextTick();expect(s.hub.stage.value).toBe('');expect(s.notice).toHaveBeenCalled();expect(s.remote.send).not.toHaveBeenCalled();s.scope.stop();});
it('reports the current page and does not mistake a page number for a direction',()=>{const s=setup();const page=s.hub.page.value.id,grid=s.render().controls[0];expect(grid.pageIndex).toBe(0);s.actions.get(grid.actionId||grid.id)!({page:27});expect(s.hub.page.value.id).toBe(page);s.scope.stop();});
it('shows a completion state rather than a running phase at zero',async()=>{const s=setup();const doc=defaultHub();doc.mode='auto';const timer=newWidget('timer','Timer');timer.options={...timer.options,timerMinutes:1};doc.pages[0].widgets=[timer];s.hub.catalog.document.value=normalizeHub(doc,true)!;await nextTick();let tile=s.render().controls[0].children![0];s.actions.get(tile.children![0].actionId!)!(null);await vi.advanceTimersByTimeAsync(60001);tile=s.render().controls[0].children![0];expect(tile.timer?.running).toBe(false);expect(tile.secondary).toBe('已结束');s.scope.stop();});
it('keeps local latency readable inside a composite without monitoring permission',async()=>{const s=setup();s.monitorAllowed.value=false;const doc=defaultHub();doc.mode='auto';const widget=newWidget('system','Status');widget.options={...widget.options,metricFields:['latency','cpu']};doc.pages[0].widgets=[widget];s.hub.catalog.document.value=normalizeHub(doc,true)!;await nextTick();const fields=s.render().controls[0].children![0].fields!;expect(fields[0].value).toBe('2');expect(fields[1].value).toBe('—');s.scope.stop();});
it('disables ordinary actions during media requests and reports their timeouts',async()=>{const s=setup();await vi.advanceTimersByTimeAsync(1);const media={state:'ready' as const,session:'a'.repeat(32),app:'Player',title:'Track',artist:'',album:'',playing:false,positionMs:0,durationMs:10000,artwork:null,controls:{playpause:true,previous:true,next:true}};s.hub.av.state.value={version:1,media,volume:{state:'unavailable'}};s.remote.api.mockImplementation(async(path,init)=>{if(path==='/api/hub/media')return new Promise<Response>((_resolve,reject)=>init?.signal?.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError'))));return path.endsWith('/layouts')?new Response(null,{status:304}):Response.json({version:1,media,volume:{state:'unavailable'}});});const tile=s.render().controls[0].children!.find(c=>c.status==='media')!;s.actions.get(tile.children![1].id)!(null);expect(s.render().controls[0].children!.find(c=>c.status==='action')!.enabled).toBe(false);await vi.advanceTimersByTimeAsync(4001);expect(s.notice).toHaveBeenCalledWith('媒体操作未能完成，请检查电脑当前播放器。');s.scope.stop();});

it('shows why media cannot be read and removes controls on a server-side permission change',async()=>{
 const s=setup();let status=403;
 try{
  const doc=defaultHub();doc.mode='auto';doc.pages[0].widgets=[newWidget('media','Player'),newWidget('volume','Output','volume-rocker')];
  s.hub.catalog.document.value=normalizeHub(doc,true)!;
  s.remote.api.mockImplementation(async(path)=>path.endsWith('/av')?new Response(null,{status}):new Response(null,{status:304}));
  s.hub.av.reset();await vi.advanceTimersByTimeAsync(1);
  const tiles=()=>s.render().controls[0].children!;
  expect(tiles().map(tile=>tile.secondary)).toEqual(['无遥控权限','无遥控权限']);
  expect(tiles().every(tile=>tile.children!.every(child=>!child.enabled))).toBe(true);
  status=404;await vi.advanceTimersByTimeAsync(4000);
  expect(tiles()[0].secondary).toBe('请更新电脑端以使用系统媒体控制');
  s.hub.av.issue.value='';s.hub.av.state.value={version:1,media:{state:'unsupported'},volume:{state:'unavailable'}};
  expect(tiles()[0].secondary).toBe('当前 Windows 系统不支持读取媒体信息');
 }finally{s.scope.stop();}
});

it('continues to sync the PC plan while an action confirmation covers the board',async()=>{
  const s=setup(true);
  try{
    await vi.advanceTimersByTimeAsync(1);
    const card=s.render().controls[0].children!.find(tile=>tile.status==='action')!;
    s.actions.get(card.actionId!)!(null);
    const confirm=s.render().footer[0];
    const oldConfirm=s.actions.get(confirm.id)!;
    expect(s.visible.value).toBe(false);
    const library=JSON.parse(JSON.stringify(s.hub.catalog.library.value));
    library.revision++;
    library.plans[0].document.pages[0].widgets[0].steps=[{command:{type:'key',key:'tab'},delay:0}];
    s.remote.api.mockImplementation(async path=>path.endsWith('/layouts')?Response.json(library):new Response(null,{status:404}));
    await vi.advanceTimersByTimeAsync(3100);
    expect(s.hub.stage.value).toBe('');
    expect(s.visible.value).toBe(true);
    await oldConfirm(null);
    expect(s.remote.send).not.toHaveBeenCalled();
    const replacement=s.render().controls[0].children!.find(tile=>tile.id===card.id)!;
    expect(replacement.actionId).not.toBe(card.actionId);
    s.actions.get(replacement.actionId!)!(null);
    s.render();
    await s.actions.get('hub-run-confirm')!(null);
    expect(s.remote.send.mock.calls).toEqual([[{type:'key',key:'tab'}]]);
  }finally{s.scope.stop();}
});
it('rejects a queued shortcut after permissions are revoked and restored, including during a step delay',async()=>{
  const s=setup();
  try{
    const doc=defaultHub(),action=newWidget('action','Delayed');
    action.steps=[{command:{type:'desktop'},delay:500}];doc.mode='auto';doc.pages[0].widgets=[action];
    s.hub.catalog.document.value=normalizeHub(doc,true)!;
    const oldId=s.render().controls[0].children![0].actionId!;
    const oldTap=s.actions.get(oldId)!;
    s.allowed.value=false;s.allowed.value=true;
    await oldTap(null);
    const id=s.render().controls[0].children![0].actionId!;
    expect(id).not.toBe(oldId);
    const pending=s.actions.get(id)!(null);
    await nextTick();
    expect(s.hub.runtime.busy.value).toBe(true);
    s.allowed.value=false;s.allowed.value=true;
    await pending;
    await vi.advanceTimersByTimeAsync(550);
    expect(s.remote.send).not.toHaveBeenCalled();
    const fresh=s.render().controls[0].children![0].actionId!;
    const next=s.actions.get(fresh)!(null);
    await vi.advanceTimersByTimeAsync(550);await next;
    expect(s.remote.send.mock.calls).toEqual([[{type:'desktop'}]]);
  }finally{s.scope.stop();}
});

it('names visible pages in the active language and ignores repeat events from the previous page',()=>{
 const s=setup(),previous=languagePreference.value;
 try{
  const doc=defaultHub();
  doc.mode='auto';
  doc.pages=['Mix','Empty','Studio','Controls'].map((title,i)=>({
    ...doc.pages[0],id:String(i+1).repeat(16),title,widgets:i===1?[]:[newWidget('metric',title)],portrait:[],landscape:[],
  }));
  s.hub.catalog.document.value=normalizeHub(doc,true)!;
  for(const [language,position] of [['en','Page 1 of 3'],['zh-CN','第 1 页，共 3 页'],['zh-TW','第 1 頁，共 3 頁']] as const){
   languagePreference.value=language;
   expect(s.render().controls[0].label).toBe('Mix · '+position);
  }
  const grid=s.render().controls[0],turn=s.actions.get(grid.actionId||grid.id)!;
  turn({page:-1});expect(s.hub.page.value.title).toBe('Mix');
  turn({page:1});turn({page:1});expect(s.hub.page.value.title).toBe('Studio');
  const second=s.render().controls[0];expect(second.pageIndex).toBe(1);
  s.actions.get(second.actionId||second.id)!({page:1});expect(s.hub.page.value.title).toBe('Controls');
  const last=s.render().controls[0];s.actions.get(last.actionId||last.id)!({page:1});expect(s.hub.page.value.title).toBe('Controls');
 }finally{languagePreference.value=previous;s.scope.stop();}
});

it('only schedules ticks for running timers on the visible page and stops on disposal',async()=>{
 vi.useFakeTimers();vi.stubGlobal('localStorage',{getItem:()=>null,setItem:()=>{}});
 const visible=ref(true),ids=ref(['desk:a']),scope=effectScope();
 const local=scope.run(()=>useHubLocal('page',visible,undefined,ids))!,o=widgetOptions(newWidget('timer','Focus'));
 expect(vi.getTimerCount()).toBe(0);
 local.toggleTimer('desk:b',o);expect(vi.getTimerCount()).toBe(0);
 await vi.advanceTimersByTimeAsync(2250);ids.value=['desk:b'];await nextTick();
 expect(local.timer('desk:b',o).remaining).toBe(o.timerMinutes*60000-2250);
 expect(vi.getTimerCount()).toBe(1);await vi.advanceTimersByTimeAsync(750);
 expect(local.timer('desk:b',o).remaining).toBe(o.timerMinutes*60000-3000);
 local.toggleTimer('desk:b',o);expect(vi.getTimerCount()).toBe(0);
 local.toggleTimer('desk:b',o);visible.value=false;await nextTick();expect(vi.getTimerCount()).toBe(0);
 visible.value=true;await nextTick();expect(vi.getTimerCount()).toBe(1);
 scope.stop();expect(vi.getTimerCount()).toBe(0);
});
it('keeps the original break deadline across a background shutdown and restart',async()=>{
 const s=localSetup(),o={...s.options,timerMinutes:1,timerAutoBreak:true,timerBreakMinutes:5};
 s.local.toggleTimer('work',o);s.visible.value=false;await nextTick();
 await vi.advanceTimersByTimeAsync(93000);
 s.scope.stop();
 const restored=effectScope();const local=restored.run(()=>useHubLocal('regression',ref(true)))!;
 expect(local.timer('work',o)).toMatchObject({remaining:267000,rest:true,running:true});
 await nextTick();restored.stop();
});

it('closes confirmation and rejects its old callback across an orientation round trip',async()=>{
 const s=setup();try{
  const action=s.render().controls[0].children!.find(c=>c.status==='action')!;s.actions.get(action.actionId!)!(null);expect(s.hub.stage.value).toBe('confirm');
  s.render();const confirm=s.actions.get('hub-run-confirm')!;await s.rotate();expect(s.hub.stage.value).toBe('');await s.rotate();await confirm(null);expect(s.remote.send).not.toHaveBeenCalled();
  const fresh=s.render().controls[0].children!.find(c=>c.status==='action')!;s.actions.get(fresh.actionId!)!(null);expect(s.hub.stage.value).toBe('confirm');
 }finally{s.scope.stop();}
});
it('stops a delayed action sequence when the board orientation changes',async()=>{
 const s=setup();try{
  const doc=defaultHub(),w=newWidget('action','Delayed');w.steps=[{command:{type:'desktop'},delay:500}];doc.mode='auto';doc.pages[0].widgets=[w];s.hub.catalog.document.value=normalizeHub(doc,true)!;
  const tile=s.render().controls[0].children![0],pending=s.actions.get(tile.actionId!)!(null);await nextTick();expect(s.hub.runtime.busy.value).toBe(true);await s.rotate();await vi.advanceTimersByTimeAsync(550);await pending;expect(s.remote.send).not.toHaveBeenCalled();expect(s.hub.runtime.busy.value).toBe(false);
 }finally{s.scope.stop();}
});
it('rejects old local controls and page swipes after orientation changes',async()=>{
 const s=setup();try{
  const doc=defaultHub();doc.mode='auto';doc.pages=[{...doc.pages[0],widgets:[newWidget('timer','Timer')]},{...doc.pages[0],id:'c'.repeat(16),widgets:[newWidget('metric','Next')]}];s.hub.catalog.document.value=normalizeHub(doc,true)!;
  const old=s.render(),first=old.controls[0],tap=s.actions.get(first.children![0].children![0].actionId!)!,swipe=s.actions.get(first.actionId||first.id)!;await s.rotate();tap(null);expect(s.render().controls[0].children![0].timer?.running).toBe(false);swipe({page:1});expect(s.hub.page.value.id).toBe(doc.pages[0].id);
  const fresh=s.render().controls[0];s.actions.get(fresh.children![0].children![0].actionId!)!(null);expect(s.render().controls[0].children![0].timer?.running).toBe(true);s.actions.get(fresh.actionId||fresh.id)!({page:1});expect(s.hub.page.value.title).toBe('HuB');expect(s.hub.page.value.id).toBe('c'.repeat(16));
 }finally{s.scope.stop();}
});
it('does not dispatch an old media button after rotating the board',async()=>{
 const s=setup();try{
  await vi.advanceTimersByTimeAsync(0);const media={state:'ready' as const,session:'a'.repeat(32),app:'Player',title:'Track',artist:'Artist',album:'',playing:false,positionMs:0,durationMs:60000,artwork:null,controls:{previous:true,next:true,playpause:true}};
  s.hub.av.state.value={version:1,media,volume:{state:'unavailable'}};const tile=s.render().controls[0].children!.find(c=>c.status==='media')!,old=s.actions.get(tile.children![1].id)!;await s.rotate();s.remote.api.mockClear();old(null);await nextTick();expect(s.remote.api.mock.calls.filter(([path])=>path==='/api/hub/media')).toHaveLength(0);
  const fresh=s.render().controls[0].children!.find(c=>c.status==='media')!;s.actions.get(fresh.children![1].id)!(null);expect(s.remote.api.mock.calls.filter(([path])=>path==='/api/hub/media')).toHaveLength(1);
 }finally{s.scope.stop();}
});
