import { afterEach, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { useHubCatalog, readCatalog } from "../apps/mobile/hub/catalog";
import { defaultHub, parseHub } from "../shared/hub/model";
import { parseLibrary } from "../shared/hub/library";
import cases from "../shared/hub/cases.json";
import type { AndroidBridge } from "../apps/mobile/native/bridge";
afterEach(()=>{vi.useRealTimers();});
it.each(cases)("shares document validation with the PC: $name",item=>expect(!!parseHub(JSON.stringify(item.document))).toBe(item.valid));
function library(revision=1){return {version:1 as const,revision,plans:[{id:"1111111111111111",name:"Layout",document:defaultHub()}]};}
function setup(options:{legacy?:string;cache?:ReturnType<typeof readCatalog>;response?:(path:string,init?:RequestInit)=>Promise<Response>;save?:boolean}={}){
  vi.useFakeTimers();const active=ref(false),hold=ref(false),scope=effectScope();
  const bridge={getHubDocument:()=>options.legacy||"",getHubCatalog:()=>JSON.stringify(options.cache||null),saveHubCatalog:vi.fn(()=>options.save??true)} as unknown as AndroidBridge;
  const api=vi.fn(options.response||(async()=>Response.json(library())));const catalog=scope.run(()=>useHubCatalog(bridge,{api},active,hold))!;
  return {catalog,scope,active,hold,bridge,api,start:async()=>{active.value=true;await nextTick();await vi.advanceTimersByTimeAsync(1);}};
}
it("downloads published layouts and uses conditional reads afterwards",async()=>{const fresh=library();const s=setup({response:async(_path,init)=>init?.headers&&"If-None-Match" in init.headers?new Response(null,{status:304}):Response.json(fresh)});await s.start();expect(s.catalog.document.value).toEqual(fresh.plans[0].document);expect(s.bridge.saveHubCatalog).toHaveBeenCalledTimes(1);await vi.advanceTimersByTimeAsync(3000);expect(s.api).toHaveBeenCalledTimes(2);expect(s.bridge.saveHubCatalog).toHaveBeenCalledTimes(1);s.scope.stop();});
it("imports an existing phone layout before replacing its local copy",async()=>{const original=defaultHub(),fresh=library();const s=setup({legacy:JSON.stringify(original),response:async path=>path.endsWith("import")?Response.json({library:fresh,selected:fresh.plans[0].id}):Response.json({version:1,revision:0,plans:[]})});await s.start();expect(s.api).toHaveBeenCalledTimes(2);expect(JSON.parse(s.api.mock.calls[1][1]!.body as string).document).toEqual(original);expect(s.catalog.selected.value).toBe(fresh.plans[0].id);expect(s.bridge.saveHubCatalog).toHaveBeenCalledTimes(1);s.scope.stop();});
it("keeps the previous phone layout when migration fails",async()=>{const original=defaultHub();const s=setup({legacy:JSON.stringify(original),response:async path=>path.endsWith("import")?new Response(null,{status:409}):Response.json(library())});await s.start();expect(s.catalog.document.value).toEqual(original);expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();expect(s.catalog.issue.value).not.toBe("");s.scope.stop();});
it("defers received changes until an action sequence finishes",async()=>{const old=library(),fresh=library(2);const s=setup({cache:{library:old,selected:old.plans[0].id,migrated:true},response:async()=>Response.json(fresh)});s.hold.value=true;await s.start();expect(s.catalog.document.value).toEqual(old.plans[0].document);expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();s.hold.value=false;await nextTick();expect(s.catalog.document.value).toEqual(fresh.plans[0].document);s.scope.stop();});
it("does not apply late responses after leaving the page",async()=>{let finish!:(response:Response)=>void;const s=setup({response:()=>new Promise(resolve=>finish=resolve)});await s.start();s.active.value=false;await nextTick();finish(Response.json(library()));await vi.advanceTimersByTimeAsync(1);expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();expect(s.catalog.syncing.value).toBe(false);s.scope.stop();});
it("retains cached layouts on unsupported PCs and saves no broken responses",async()=>{const old=library();const s=setup({cache:{library:old,selected:old.plans[0].id,migrated:true},response:async()=>new Response(null,{status:404})});await s.start();expect(s.catalog.document.value).toEqual(old.plans[0].document);expect(s.catalog.issue.value).not.toBe("");expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();s.scope.stop();});
it("validates library size, duplicate IDs and cached selections",()=>{const value=library();value.plans.push(value.plans[0]);expect(parseLibrary(JSON.stringify(value))).toBeNull();expect(parseLibrary(" ".repeat(512001))).toBeNull();expect(readCatalog(JSON.stringify({library:library(),selected:"missing",migrated:true}))).toBeNull();});
it('preserves a manual selection made while received layouts are deferred',async()=>{const old=library();old.plans.push({...old.plans[0],id:'2222222222222222',name:'Second'});let finish!:(response:Response)=>void;const s=setup({cache:{library:old,selected:old.plans[0].id,migrated:true},response:()=>new Promise(resolve=>finish=resolve)});s.hold.value=true;await s.start();s.catalog.select(old.plans[1].id);finish(Response.json({...old,revision:2}));await vi.advanceTimersByTimeAsync(1);s.hold.value=false;await nextTick();expect(s.catalog.selected.value).toBe(old.plans[1].id);s.scope.stop();});

function twoPlans() {
  const data=library();
  data.plans.push({...data.plans[0],id:"2222222222222222",name:"Second",document:defaultHub()});
  return data;
}

it('persists distinct same-name layouts, updates by ID and restores the selected ID after restart',async()=>{
 const before=twoPlans();before.plans[0].id='abcd'+'1'.repeat(22)+'123abc';before.plans[1].id='abcd'+'2'.repeat(22)+'123abc';
 before.plans.forEach(p=>p.name='Shared');
 const initial={...before,sync:{epoch:'a'.repeat(16),fullRevision:1,updated:[] as string[]}};
 let server=structuredClone(initial);
 const s=setup({cache:{library:initial,selected:initial.plans[1].id,migrated:true},response:async()=>Response.json(server)});
 try{
  await s.start();server.revision=2;server.sync.updated=[server.plans[0].id];
  server.plans[0].name='Renamed';server.plans[0].document.pages[0].title='First updated';
  await s.catalog.sync();expect(s.catalog.selected.value).toBe(initial.plans[1].id);
  expect(s.catalog.document.value).toEqual(initial.plans[1].document);
  expect(s.catalog.library.value.plans.map(p=>p.name)).toEqual(['Renamed','Shared']);
  s.catalog.select(initial.plans[0].id);expect(s.catalog.document.value.pages[0].title).toBe('First updated');
  server.revision=3;server.sync.updated.push(server.plans[1].id);server.plans[1].document.pages[0].title='Second updated';
  await s.catalog.sync();expect(s.catalog.document.value.pages[0].title).toBe('First updated');
  s.catalog.select(initial.plans[1].id);expect(s.catalog.document.value.pages[0].title).toBe('Second updated');
  await s.catalog.sync();expect(s.catalog.library.value.plans).toHaveLength(2);
  const saved=readCatalog(vi.mocked(s.bridge.saveHubCatalog!).mock.calls.at(-1)![0])!;
  expect(saved.library.plans).toEqual(s.catalog.library.value.plans);s.scope.stop();
  const restored=setup({cache:saved});try{expect(restored.catalog.selected.value).toBe(initial.plans[1].id);expect(restored.catalog.document.value.pages[0].title).toBe('Second updated');}finally{restored.scope.stop();}
 }finally{s.scope.stop();}
});

it('preserves cached same-name layouts when storage rejects an incoming update',async()=>{
 const before=twoPlans();before.plans.forEach(p=>p.name='Same');const fresh=structuredClone(before);
 fresh.revision=2;fresh.plans[0].document.pages[0].title='New content';
 const s=setup({cache:{library:before,selected:before.plans[1].id,migrated:true},response:async()=>Response.json(fresh),save:false});
 try{await s.start();expect(s.catalog.library.value).toEqual(before);expect(s.catalog.selected.value).toBe(before.plans[1].id);expect(s.catalog.issue.value).not.toBe('');vi.mocked(s.bridge.saveHubCatalog!).mockReturnValue(true);await s.catalog.sync();expect(s.catalog.library.value.plans).toEqual(fresh.plans);expect(s.catalog.selected.value).toBe(before.plans[1].id);}finally{s.scope.stop();}
});
it("switches plans within the newest deferred publication once the active gesture ends",async()=>{
  const before=twoPlans(),after=structuredClone(before);
  after.revision++;after.plans[1].document.pages[0].title="Revised page";
  const s=setup({cache:{library:before,selected:before.plans[0].id,migrated:true},response:async()=>Response.json(after)});
  try{
    s.hold.value=true;await s.start();s.catalog.select(before.plans[1].id);
    expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();
    s.hold.value=false;await nextTick();
    expect(s.catalog.document.value.pages[0].title).toBe("Revised page");
    expect(s.bridge.saveHubCatalog).toHaveBeenLastCalledWith(JSON.stringify({
      library:parseLibrary(JSON.stringify(after)),selected:after.plans[1].id,migrated:true
    }));
  }finally{s.scope.stop();}
});
it("checks restored PC content after reconnect even when the revision did not change",async()=>{
  const before=twoPlans(),server=structuredClone(before),tags:(string|null)[]=[];
  const s=setup({cache:{library:before,selected:before.plans[1].id,migrated:true},response:async(_path,init)=>{
    const tag=new Headers(init?.headers).get("if-none-match");tags.push(tag);
    return tag?new Response(null,{status:304}):Response.json(server);
  }});
  try{
    await s.start();await s.catalog.sync();
    expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();
    s.active.value=false;await nextTick();server.plans[1].name="Restored PC layout";
    await s.start();await s.catalog.sync();
    expect(tags).toEqual([null,'"hub-1"',null,'"hub-1"']);
    expect(s.catalog.name.value).toBe("Restored PC layout");
    expect(s.catalog.selected.value).toBe(before.plans[1].id);
    expect(s.bridge.saveHubCatalog).toHaveBeenCalledTimes(1);
  }finally{s.scope.stop();}
});
it("retries an unsaved publication and manual selection on an unchanged server response",async()=>{
  const before=twoPlans(),server={...before,revision:2};
  const s=setup({cache:{library:before,selected:before.plans[0].id,migrated:true},response:async(_path,init)=>
    new Headers(init?.headers).has("if-none-match")?new Response(null,{status:304}):Response.json(server)});
  try{
    const save=vi.mocked(s.bridge.saveHubCatalog!);
    save.mockReturnValue(false);await s.start();s.catalog.select(before.plans[1].id);
    expect(s.catalog.issue.value).not.toBe("");expect(s.catalog.library.value.revision).toBe(1);
    expect(s.catalog.selected.value).toBe(before.plans[0].id);
    save.mockReturnValue(true);await s.catalog.sync();
    expect(s.catalog.issue.value).toBe("");expect(s.catalog.library.value.revision).toBe(2);
    expect(s.catalog.selected.value).toBe(before.plans[1].id);
    const writes=save.mock.calls.length;await s.catalog.sync();expect(save).toHaveBeenCalledTimes(writes);
  }finally{s.scope.stop();}
});
it("cancels a late migration before importing a previous session's layout",async()=>{
  let close!:()=>void;const data=new TextEncoder().encode(JSON.stringify(library()));
  const s=setup({legacy:JSON.stringify(defaultHub()),response:async()=>new Response(new ReadableStream({
    start(controller){close=()=>{controller.enqueue(data);controller.close();};}
  }))});
  try{
    await s.start();s.active.value=false;await nextTick();close();await vi.advanceTimersByTimeAsync(1);
    expect(s.api).toHaveBeenCalledTimes(1);expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();
  }finally{s.scope.stop();}
});

it("honors a phone selection made during an in-flight import and falls back if the PC has deleted it",async()=>{
 for(const removed of [false,true]){
  const before=twoPlans(),after=structuredClone(before);
  if(removed)after.plans.pop();
  const imported={...before.plans[0],id:'3333333333333333',name:'Imported'};
  after.plans.push(imported);
  let finish!:(response:Response)=>void;
  const s=setup({legacy:JSON.stringify(defaultHub()),cache:{library:before,selected:before.plans[0].id,migrated:false},
   response:async path=>path.endsWith("import")?new Promise<Response>(resolve=>finish=resolve):Response.json(before)});
  try{
   await s.start();s.catalog.select(before.plans[1].id);
   finish(Response.json({library:after,selected:imported.id}));await vi.advanceTimersByTimeAsync(1);
   expect(s.catalog.selected.value).toBe(removed?imported.id:before.plans[1].id);
  }finally{s.scope.stop();}
 }
});
it("invalidates the previous request immediately across a brief disconnect",async()=>{
 const fresh=twoPlans();let finish!:(response:Response)=>void;
 const s=setup({response:()=>new Promise<Response>(resolve=>finish=resolve)});
 try{
  await s.start();const previous=finish;s.active.value=false;s.active.value=true;
  previous(Response.json(library(7)));await vi.advanceTimersByTimeAsync(1);
  expect(s.bridge.saveHubCatalog).not.toHaveBeenCalled();
  finish(Response.json(fresh));await vi.advanceTimersByTimeAsync(1);
  expect(s.catalog.library.value.plans).toHaveLength(2);
 }finally{s.scope.stop();}
});

it("keeps the latest manual plan selection while a response body is still streaming",async()=>{
 const before=twoPlans(),fresh=structuredClone(before);fresh.revision++;
 fresh.plans[1].document.pages[0].title='Updated while receiving';
 let finish!:()=>void;
 const s=setup({cache:{library:before,selected:before.plans[0].id,migrated:true},response:async()=>new Response(new ReadableStream({
  start(controller){finish=()=>{controller.enqueue(new TextEncoder().encode(JSON.stringify(fresh)));controller.close();};}
 }))});
 try{
  await s.start();s.catalog.select(before.plans[1].id);finish();await vi.advanceTimersByTimeAsync(1);
  expect(s.catalog.selected.value).toBe(before.plans[1].id);
  expect(s.catalog.document.value.pages[0].title).toBe('Updated while receiving');
 }finally{s.scope.stop();}
});
