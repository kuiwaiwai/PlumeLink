import {bindScreenActions,dispatchNativeAction} from '../apps/mobile/native/actions';
import {reconnectIntent,type ReconnectIntent} from '../shared/hub/connection-card';
import {afterEach,expect,it,vi} from 'vitest';
import {computed,effectScope,nextTick,ref} from 'vue';
import {defaultHub,normalizeHub,newWidget,parseHub} from '../shared/hub/model';
import {widgetOptions} from '../shared/hub/options';
import {useHub} from '../apps/mobile/hub/useHub';
import {languagePreference} from '../shared/i18n';
import english from '../shared/locales/en.json';
import {useHubLocal} from '../apps/mobile/hub/local';
import type {AndroidBridge} from '../apps/mobile/native/bridge';
import type {NativeActions} from '../apps/mobile/native/actions';
import {area,validGrid,portraitGrid} from '../shared/hub/grid';
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
it('creates the approved eight-widget composition with separate full orientations',()=>{const doc=defaultHub();expect(doc.version).toBe(8);expect(doc.mode).toBe('separate');expect(doc.pages[0].widgets.map(w=>w.kind)).toEqual(['clock','system','media','metric','metric','volume','action','launcher']);for(const [positions,grid] of [[doc.pages[0].portrait,portraitGrid],[doc.pages[0].landscape,{columns:8,rows:4}]] as const){expect(validGrid(positions,grid)).toBe(true);expect(positions.reduce((n,p)=>n+area(p.size),0)).toBe(32);}expect(widgetOptions(doc.pages[0].widgets[2]).variant).toBe('media-editorial');expect(widgetOptions(doc.pages[0].widgets[7]).launchItems.every(item=>!item.application)).toBe(true);});
function setup(){vi.stubGlobal('window',new EventTarget());const doc=defaultHub(),plan={id:'a'.repeat(16),name:'Board',document:doc},bridge={getHubEnabled:()=>true,isHubLandscape:()=>false,getHubCatalog:()=>JSON.stringify({library:{version:1,revision:1,plans:[plan]},selected:plan.id,migrated:true}),saveHubCatalog:()=>true} as unknown as AndroidBridge;const remote={api:vi.fn(async(_path:string,_init?:RequestInit)=>new Response(JSON.stringify({accepted:true}))),send:vi.fn(async()=>{})},scope=effectScope(),visible=ref(true),online=ref(true),monitorAllowed=ref(true),notice=vi.fn(),retry=ref<ReconnectIntent>("restart"),activate=vi.fn();const hub=scope.run(()=>useHub(bridge,{...remote,apiBytes:vi.fn()},{managing:ref(false),finish:vi.fn(),visible,foreground:ref(true),online,monitorAllowed,allowed:()=>true,connection:{status:computed(()=>online.value?'已连接':'正在重连…'),transport:'LAN',retry:()=>retry.value,activate},latency:()=>8,open:vi.fn(),close:vi.fn(),notice}))!;const actions:NativeActions=new Map();const render=()=>{actions.clear();return hub.render(actions).controls[0].children!;};return {hub,scope,remote,visible,online,monitorAllowed,notice,actions,render,retry,activate};}
it('passes per-widget border overrides through every native tile, including filtered monitor options',()=>{
 const s=setup(),plan=s.hub.catalog.library.value.plans[0];
 for(const widget of plan.document.pages[0].widgets)widget.options={...widget.options,showBorder:false};
 s.hub.catalog.select(plan.id);expect(s.render().every(tile=>tile.options?.showBorder===false)).toBe(true);
 const monitor=plan.document.pages[0].widgets.find(widget=>widget.kind==='metric')!;monitor.options={...monitor.options,showBorder:true};
 const tiles=s.render();expect(tiles.find(tile=>tile.id==='hub-widget-'+monitor.id)?.options?.showBorder).toBe(true);
 expect(tiles.filter(tile=>tile.id!=='hub-widget-'+monitor.id).every(tile=>tile.options?.showBorder===false)).toBe(true);s.scope.stop();
});
it('targets the PC session shown by the media widget and never emits phone playback commands',async()=>{const s=setup();s.hub.av.state.value={version:1,media:{state:'ready',session:'b'.repeat(32),app:'PC player',title:'Real PC track',artist:'Artist',album:'Album',playing:true,positionMs:10,durationMs:100,artwork:null,controls:{playpause:true,previous:false,next:true}},volume:{state:'unavailable'}};const tile=s.render().find(c=>c.status==='media')!;expect(tile.children![0].enabled).toBe(false);s.remote.api.mockClear();await s.actions.get(tile.children![1].id)!(null);expect(s.remote.api).toHaveBeenCalledWith('/api/hub/media',expect.objectContaining({method:'POST',body:JSON.stringify({session:'b'.repeat(32),action:'pause'})}),1024);expect(s.remote.send).not.toHaveBeenCalled();s.scope.stop();});
it('retains an unavailable volume slider without sending commands or showing a fabricated level',()=>{
 const s=setup();
 s.hub.av.state.value={version:1,media:{state:'empty'},volume:{state:'unavailable'}};
 const tile=s.render().find(c=>c.status==='volume')!;
 expect(tile.slider?.enabled).toBe(false);
 expect(tile.slider?.value).toBeUndefined();
 expect(tile.children).toHaveLength(1);
 expect(tile.children![0].enabled).toBe(false);
 expect(s.actions.has(tile.slider!.id)).toBe(false);
 s.scope.stop();
});
it('keeps unconfigured PC app shortcuts disabled and binds key actions independently',async()=>{const s=setup();let tiles=s.render();const launcher=tiles.find(c=>c.status==='launcher')!;expect(launcher.children!.every(c=>!c.enabled)).toBe(true);const group=tiles.find(c=>c.status==='action')!;await s.actions.get(group.children![0].actionId!)!(null);await nextTick();expect(s.remote.send).toHaveBeenCalledWith({type:'combo',key:'s',modifiers:['win','shift']});expect(s.remote.send).not.toHaveBeenCalledWith({type:'desktop'});s.scope.stop();});
it('shows the active group key as a stop action while its next step waits',async()=>{vi.useFakeTimers();const s=setup(),plan=s.hub.catalog.library.value.plans[0],group=plan.document.pages[0].widgets.find(w=>w.kind==='action')!;group.options={...group.options,actionKeys:widgetOptions(group).actionKeys.map((key,index)=>index===0?{...key,steps:[{command:{type:'key',key:'a'},delay:0},{command:{type:'key',key:'b'},delay:1000}]}:key)};s.hub.catalog.select(plan.id);const tile=s.render().find(c=>c.status==='action')!,task=s.actions.get(tile.children![0].actionId!)!(null);await nextTick();await vi.advanceTimersByTimeAsync(1);const active=s.render().find(c=>c.status==='action')!.children![0];expect(active).toMatchObject({enabled:true,icon:'stop',guarded:false});s.actions.get(active.actionId!)!(null);await vi.advanceTimersByTimeAsync(1100);await task;expect(s.remote.send).toHaveBeenCalledTimes(1);s.scope.stop();});
it('keeps the shortcut name and rejects a delayed activation from its previous run',async()=>{
 const s=setup();
 try{
  const key=()=>s.render().find(c=>c.status==='action')!.children![0];
  const initial=key(),start=s.actions.get(initial.actionId!)!;
  await start(null);
  const done=key();
  expect(done.id).toBe(initial.id);expect(done.label).toBe(initial.label);
  expect(done.detail).toBe('已完成');expect(done.actionId).not.toBe(initial.actionId);
  await start(null);expect(s.remote.send).toHaveBeenCalledTimes(1);
 }finally{s.scope.stop();}
});
it('migrates v7 without replacing its widgets or layout mode',()=>{const current=defaultHub(),old=newWidget('metric','Preserved');current.mode='auto';delete current.pages[0].compact;current.appearance=undefined;current.pages[0].widgets=[old];const source=normalizeHub(current,true)!;const v7={...source,version:7};const saved=parseHub(JSON.stringify(v7))!;expect(saved).toEqual({...source,version:8});});
it('keeps timer time across leaving the board and restarting, without starting network activity',async()=>{vi.useFakeTimers();vi.setSystemTime(new Date('2026-11-27T08:00:00Z'));const values=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(key:string)=>values.get(key)||null,setItem:(key:string,v:string)=>values.set(key,v)});const visible=ref(true),scope=effectScope(),local=scope.run(()=>useHubLocal('test-pc',visible))!,options=widgetOptions(newWidget('timer','Timer'));local.toggleTimer('timer',options);visible.value=false;await nextTick();await vi.advanceTimersByTimeAsync(120000);visible.value=true;await nextTick();expect(local.timer('timer',options).remaining).toBe(23*60000);scope.stop();const second=effectScope(),restored=second.run(()=>useHubLocal('test-pc',visible))!;expect(restored.timer('timer',options).remaining).toBe(23*60000);restored.toggle('list',{id:'one',text:'Task',done:false});expect(restored.checked('list',{id:'one',text:'Task',done:false})).toBe(true);expect(restored.checked('list',{id:'one',text:'Changed',done:false})).toBe(true);second.stop();});

it('translates the default action and launcher headings with the phone language',()=>{languagePreference.value='en';const s=setup();try{const tiles=s.render();expect(tiles.find(t=>t.status==='action')!.label).toBe(english['快捷操作']);expect(tiles.find(t=>t.status==='launcher')!.label).toBe(english['快捷启动']);}finally{s.scope.stop();languagePreference.value='system';}});

it('removes stale field gauges as soon as the dashboard cannot monitor the PC',()=>{const s=setup();try{const plan=s.hub.catalog.library.value.plans[0],system=plan.document.pages[0].widgets.find(w=>w.kind==='system')!;system.options={...system.options,metricFields:['cpu','networkIn']};s.hub.runtime.values.value={cpu:68,networkIn:8283750};let fields=s.render().find(c=>c.status==='system')!.fields!;expect(fields[0]).toMatchObject({value:'68',unit:'%',percent:68});expect(fields[1].percent).toBeUndefined();s.visible.value=false;fields=s.render().find(c=>c.status==='system')!.fields!;expect(fields.every(f=>f.value==='—'&&f.unit===''&&f.percent===undefined)).toBe(true);}finally{s.scope.stop();}});

it('hides link details while offline and keeps the connection action available',()=>{const s=setup();try{const p=s.hub.catalog.library.value.plans[0],w=newWidget('connection','My PC');p.document=normalizeHub({...p.document,mode:'auto',pages:[{...p.document.pages[0],widgets:[w],portrait:[],landscape:[]}]},false)!;s.hub.catalog.select(p.id);let tile=s.render()[0];expect(tile.connected).toBe(true);expect(tile.secondary).toContain('LAN');expect(tile.secondary).toContain('8 ms');s.online.value=false;tile=s.render()[0];expect(tile.connected).toBe(false);expect(tile.secondary).not.toMatch(/LAN|USB|ms/);expect(tile.enabled).toBe(true);expect(s.actions.has(tile.actionId!)).toBe(true);expect(tile.hint).not.toBe('');}finally{s.scope.stop();}});
it('uses the same capacity context in composite monitoring and hides unauthorized gauges',()=>{const s=setup();try{const p=s.hub.catalog.library.value.plans[0],w=p.document.pages[0].widgets.find(w=>w.kind==='system')!;w.options={...w.options,metricFields:['memory','disk']};s.hub.catalog.select(p.id);s.hub.runtime.values.value={memory:50,memoryUsed:8*1024**3,memoryTotal:16*1024**3,disk:75,diskFree:256*1024**3,cpu:90};let tile=s.render().find(c=>c.status==='system')!;expect(tile.fields![0].secondary).toContain('8.0 / 16.0 GiB');expect(tile.fields![1].secondary).toContain('256.0 GiB');s.monitorAllowed.value=false;tile=s.render().find(c=>c.status==='system')!;expect(tile.fields!.every(f=>f.value==='—'&&f.secondary==='无遥控权限'&&f.percent===undefined)).toBe(true);const metric=s.render().find(c=>c.status==='metric')!;expect(metric.value).toBeUndefined();expect(metric.history).toEqual([]);expect(metric.warning).toBe(false);}finally{s.scope.stop();}});

it('drops delayed player actions on session changes, pause changes, revocation and session loss',()=>{
 const s=setup();
 try{
  const media={state:'ready' as const,session:'a'.repeat(32),app:'Player',title:'One',artist:'',album:'',playing:true,positionMs:null,durationMs:null,artwork:null,controls:{playpause:true,previous:true,next:true}};
  const state=(value:typeof media)=>{s.hub.av.state.value={version:1,media:value,volume:{state:'unavailable'}};};
  state(media);
  const tile=()=>s.render().find(c=>c.status==='media')!;
  const pauseId=tile().children![1].id,pause=s.actions.get(pauseId)!;
  s.remote.api.mockClear();
  state({...media,session:'b'.repeat(32)});
  expect(tile().children![1].id).not.toBe(pauseId);
  pause(null);
  state({...media,playing:false});
  expect(tile().children![1].id).not.toBe(pauseId);
  pause(null);
  state(media);
  s.monitorAllowed.value=false;
  expect(tile().media?.state).toBe('unavailable');
  pause(null);
  s.monitorAllowed.value=true;
  s.hub.av.state.value={version:1,media:{state:'empty'},volume:{state:'unavailable'}};
  pause(null);
  for(const [path,init] of s.remote.api.mock.calls){
    expect(['/api/hub/status','/api/hub/av']).toContain(path);
    expect(init?.method??'GET').toBe('GET');
  }
  expect(s.remote.send).not.toHaveBeenCalled();
 }finally{s.scope.stop();}
});

it('distinguishes network warmup, unavailable counters, and zero throughput within a composite card',()=>{
 const s=setup();
 try{
  const p=s.hub.catalog.library.value.plans[0],widget=p.document.pages[0].widgets.find(w=>w.kind==='system')!;
  widget.options={...widget.options,metricFields:['memory','networkIn']};s.hub.catalog.select(p.id);
  const fields=()=>s.render().find(c=>c.status==='system')!.fields!;
  s.hub.runtime.sampleCount.value=1;
  expect(fields().map(f=>f.secondary)).toEqual(['数据暂不可用','等待数据']);
  s.hub.runtime.sampleCount.value=2;
  expect(fields()[1].secondary).toBe('数据暂不可用');
  s.hub.runtime.values.value={networkIn:0};
  expect(fields()[1].value).toMatch(/^0([.]0+)?$/);
  expect(fields()[1].secondary).toBe('');
  s.online.value=false;
  expect(fields().map(f=>f.secondary)).toEqual(['电脑离线','电脑离线']);
 }finally{s.scope.stop();}
});

it('keeps a connection card in place and rejects a late reconnect after switching to pairing or details',()=>{
 const s=setup();
 try{
  const p=s.hub.catalog.library.value.plans[0],w=newWidget('connection','PC','connection-detail');
  w.options={...w.options,connectionAction:'reconnect'};
  p.document=normalizeHub({...p.document,mode:'auto',pages:[{...p.document.pages[0],widgets:[w],portrait:[],landscape:[]}]},false)!;
  s.hub.catalog.select(p.id);
  const render=()=>{const tiles=s.render();bindScreenActions(s.actions,tiles,25);return tiles[0];};
  const tap=(id:string)=>dispatchNativeAction(s.actions,{id},0,false,25);
  const online=render();expect(online.fields?.map(f=>f.value)).toEqual(['LAN','8 ms']);
  const restart=online.actionId!;
  s.retry.value='details';tap(restart);expect(s.activate).not.toHaveBeenCalled();
  s.online.value=false;s.retry.value='pair';
  const offline=render();expect(offline.id).toBe(online.id);expect(offline.actionId).not.toBe(restart);
  expect(offline.link).toMatchObject({status:'正在重连…',route:'',delay:''});expect(offline.fields).toEqual([]);
  expect(tap(restart)).toBe(false);expect(tap(offline.actionId!)).toBe(true);expect(s.activate).toHaveBeenCalledExactlyOnceWith('pair');
 }finally{s.scope.stop();}
});
it('routes reconnect requests according to the active session and pending work',()=>{
 expect(reconnectIntent('offline',true,false,true)).toBe('details');
 expect(reconnectIntent('unpaired',false,false,false)).toBe('pair');
 expect(reconnectIntent('offline',false,false,true)).toBe('find');
 expect(reconnectIntent('offline',false,false,false)).toBe('resume');
 expect(reconnectIntent('connecting',false,false,false)).toBe('details');
 expect(reconnectIntent('connected',false,true,false)).toBe('details');
 expect(reconnectIntent('connected',false,false,false)).toBe('restart');
});

it('rejects a release from an earlier track and keeps controls stable across progress and artwork changes',async()=>{
 const s=setup();
 try{
  const base={state:'ready' as const,session:'a'.repeat(32),app:'Player',title:'One',artist:'Artist',album:'Album',playing:true,positionMs:0,durationMs:90000,artwork:null,controls:{playpause:true,previous:true,next:true}};
  const show=(media:Omit<typeof base,'artwork'> & {item?:string;artwork:string|null})=>{s.hub.av.state.value={version:1,media,volume:{state:'unavailable'}};return s.render().find(tile=>tile.status==='media')!.children![2].id;};
  const old=show(base),release=s.actions.get(old)!;
  const next=show({...base,title:'Two'});
  s.remote.api.mockClear();release(null);
  expect(s.remote.api).not.toHaveBeenCalled();expect(next).not.toBe(old);
  const item='e'.repeat(32),key=show({...base,title:'Two',item});
  expect(show({...base,title:'Two',item,positionMs:13000,artwork:'c'.repeat(32)})).toBe(key);
  s.remote.api.mockResolvedValueOnce(new Response(null,{status:412}));
  await s.actions.get(key)!(null);
  expect(s.remote.api.mock.calls.map(call=>call[0])).toEqual(['/api/hub/media','/api/hub/av']);
  expect(s.remote.api).toHaveBeenNthCalledWith(1,'/api/hub/media',expect.objectContaining({headers:{'Content-Type':'application/json','X-PlumeLink-Media-Item':item}}),1024);
  expect(s.notice).toHaveBeenCalledWith('播放内容已切换，请重新操作。');
 }finally{s.scope.stop();}
});

it('uses the PC playback state for an untitled session and respects hidden metadata in the accessible label',()=>{
 const s=setup();
 try{
  const plan=s.hub.catalog.library.value.plans[0];
  const player=plan.document.pages[0].widgets.find(widget=>widget.kind==='media')!;
  player.options={...player.options,mediaSource:false,mediaArtist:false,mediaAlbum:true,subtitle:'Studio'};
  s.hub.catalog.select(plan.id);
  const media={state:'ready' as const,session:'a'.repeat(32),app:'Desktop player',title:'',artist:'Hidden artist',album:'Visible album',playing:true,positionMs:null,durationMs:null,artwork:null,controls:{previous:false,next:false,playpause:true}};
  for(const [playing,label] of [[true,'正在播放'],[false,'已暂停']] as const){
   s.hub.av.state.value={version:1,media:{...media,playing},volume:{state:'unavailable'}};
   const tile=s.render().find(c=>c.status==='media')!;
   expect(tile.detail).toBe(label);
   expect(tile.accessibilityLabel?.split(label)).toHaveLength(2);
   expect(tile.accessibilityLabel).toContain('Visible album');
   expect(tile.accessibilityLabel).toContain('Studio');
   expect(tile.accessibilityLabel).not.toMatch(/Desktop player|Hidden artist/);
  }
 }finally{s.scope.stop();}
});
