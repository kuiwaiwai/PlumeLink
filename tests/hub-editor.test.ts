import {widgetOptions} from "../shared/hub/options";
import {defaultHub,hubId,hubLimits,newWidget,parseHub} from "../shared/hub/model";
import {automaticHub} from './hub-legacy-fixture';
import { beforeEach, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { useHubEditor } from "../apps/desktop-ui/composables/useHubEditor";
import type { HubLibrary } from "../shared/hub/library";
vi.mock("@tauri-apps/api/core",()=>({invoke:vi.fn()}));
let persisted:HubLibrary;
beforeEach(()=>{persisted={version:1,revision:0,plans:[]};vi.mocked(invoke).mockReset();vi.mocked(invoke).mockImplementation(async(command,args)=>{
  if(command!=="hub_action")throw new Error("Unexpected native operation");const request=args as {action:string;revision:number;plans:HubLibrary["plans"]};
  if(request.action==="save"||request.action==="save-local"){if(request.revision!==persisted.revision)throw new Error("方案已在其它位置更新，请重新读取后再保存");const current=(args as {current?:string}).current;let plans=structuredClone(request.plans);if(current){const next=plans.find(p=>p.id===current)!;plans=persisted.plans.map(p=>p.id===current?next:p);if(!plans.some(p=>p.id===current))plans.push(next);}persisted={version:1,revision:persisted.revision+1,plans};}
  return structuredClone(persisted) as never;
});});
it('saves only the selected layout while retaining other unsaved drafts',async()=>{
 const e=useHubEditor();await e.load();e.addPlan('First');const first=e.selected.value;e.addPlan('Second');await e.save();e.choose(first);e.plan.value!.name='First edited';e.changed();e.choose(e.library.value.plans[1].id);e.plan.value!.name='Second edited';e.changed();expect(await e.save('current')).toBe(true);expect(persisted.plans.map(p=>p.name)).toEqual(['First','Second edited']);expect(e.library.value.plans.map(p=>p.name)).toEqual(['First edited','Second edited']);expect(e.dirty.value).toBe(true);expect(await e.save()).toBe(true);expect(e.dirty.value).toBe(false);
});
it('imports duplicate names with suffixes atomically and creates fresh identities',async()=>{const e=useHubEditor();await e.load();e.addPlan('Phone');const original=e.selected.value;expect(e.importPlans([{name:'Phone',document:defaultHub()},{name:'Phone',document:defaultHub()}])).toBe(true);expect(e.library.value.plans.map(p=>p.name)).toEqual(['Phone','Phone 2','Phone 3']);expect(new Set(e.library.value.plans.map(p=>p.id)).size).toBe(3);const before=JSON.stringify(e.library.value);expect(e.importPlans([{name:'Good',document:defaultHub()},{name:'Bad',document:{} as never}])).toBe(false);expect(JSON.stringify(e.library.value)).toBe(before);expect(e.library.value.plans[0].id).toBe(original);});
it("loads without creating or saving a layout until requested",async()=>{const e=useHubEditor();await e.load();expect(e.dirty.value).toBe(false);expect(e.library.value.plans).toEqual([]);expect(invoke).toHaveBeenCalledTimes(1);});
it('saves scheme changes and restores them through undo and redo without touching widget overrides',async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());e.edit(e.page.value!.widgets[0]);e.draft.value!.options={...e.draft.value!.options,cornerRadius:0};expect(e.applyWidget()).toBe(true);expect(e.appearance({preset:'paper',density:'compact'})).toBe(true);e.undo();expect(e.plan.value!.document.appearance?.preset).toBe('night');e.redo();expect(e.plan.value!.document.appearance?.preset).toBe('paper');expect(e.page.value!.widgets[0].options?.cornerRadius).toBe(0);expect(await e.save()).toBe(true);expect(persisted.plans[0].document.appearance?.preset).toBe('paper');});
it('groups one live color adjustment into one undo step and starts fresh after focus leaves',async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());e.beginAppearance();e.appearance({preset:'paper',density:'standard'});e.appearance({preset:'paper',density:'standard',accentColor:'#123456'});e.endAppearance();e.undo();expect(e.plan.value!.document.appearance).toEqual({preset:'night',density:'standard'});e.redo();expect(e.plan.value!.document.appearance?.accentColor).toBe('#123456');e.appearance({preset:'mono',density:'compact'});e.undo();expect(e.plan.value!.document.appearance?.accentColor).toBe('#123456');});
it("includes pending property edits when saving and clears the dirty state",async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());e.edit(e.page.value!.widgets[0]);e.draft.value!.title="Custom metric";expect(await e.save()).toBe(true);expect(persisted.plans[0].document.pages[0].widgets[0].title).toBe("Custom metric");expect(e.dirty.value).toBe(false);});
it("edits portrait independently and keeps landscape positions",async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());e.mode("separate");const old=JSON.parse(JSON.stringify(e.plan.value!.document.pages[0].landscape));e.edit(e.page.value!.widgets[0]);e.draft.value!.size="2x2";expect(e.applyWidget()).toBe(true);expect(e.plan.value!.document.pages[0].landscape).toEqual(old);e.orient(true);expect(e.page.value!.widgets[0].size).toBe("4x3");});
it("keeps the complete draft after a revision conflict",async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());persisted.revision=1;expect(await e.save()).toBe(false);expect(e.library.value.plans).toHaveLength(1);expect(e.dirty.value).toBe(true);expect(e.conflict.value).toBe(true);});
it("rejects invalid titles and unsafe command drafts before invoking native saving",async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());e.edit(e.page.value!.widgets[0]);e.draft.value!.title="";expect(await e.save()).toBe(false);expect(invoke).toHaveBeenCalledTimes(1);e.draft.value=undefined;e.addPage();e.addWidget("action","Action");e.draft.value!.steps=[{command:{type:"shutdown",confirmed:true} as never,delay:0}];expect(await e.save()).toBe(false);expect(invoke).toHaveBeenCalledTimes(1);});
it("removes only from the edited orientation and restores an existing widget",async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());e.mode("separate");const widget=e.page.value!.widgets[0];e.edit(widget);e.removeWidget();expect(e.page.value!.widgets).toHaveLength(5);e.orient(true);expect(e.page.value!.widgets).toHaveLength(6);e.orient(false);expect(e.includeWidget(widget.id)).toBe(true);expect(e.page.value!.widgets).toHaveLength(6);});
it("keeps the preview unchanged after an out-of-grid drop",async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());const before=JSON.stringify(e.plan.value!.document);expect(e.move(e.page.value!.widgets[0].id,3,3)).toBe(false);expect(JSON.stringify(e.plan.value!.document)).toBe(before);});
it("adds all kinds to new pages and never invokes control commands",async()=>{const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());for(const kind of ["clock","text","media","volume","action"] as const){e.addPage();expect(e.addWidget(kind,kind)).toBe(true);e.draft.value=undefined;}expect(await e.save()).toBe(true);expect(vi.mocked(invoke).mock.calls.every(([name])=>name==="hub_action")).toBe(true);});
it("keeps unapplied properties when selecting the same preview again",async()=>{
 const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());const widget=e.page.value!.widgets[0];e.edit(widget);e.draft.value!.title="Pending title";e.draft.value!.options={surface:"outline"};e.edit(widget);expect(e.draft.value!.title).toBe("Pending title");expect(e.draft.value!.options?.surface).toBe("outline");expect(widget.title).not.toBe("Pending title");
});
it("saves canonical names without leaving a stale property draft",async()=>{
 const e=useHubEditor();await e.load();e.addPlan("  Layout  ");e.edit(e.page.value!.widgets[0]);e.draft.value!.title="  Trimmed name  ";expect(await e.save()).toBe(true);expect(e.draft.value!.title).toBe("Trimmed name");expect(e.plan.value!.name).toBe("Layout");expect(e.dirty.value).toBe(false);
});
it("undoes draft, applied properties and deletion without rolling back saved revisions",async()=>{
 const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());await e.save();const original=e.page.value!.widgets[0];e.edit(original);e.draft.value!.title="Applied";e.applyWidget();await e.save();expect(e.library.value.revision).toBe(2);
 e.draft.value!.title="Pending";e.undo();expect(e.draft.value!.title).toBe("Applied");e.redo();expect(e.draft.value!.title).toBe("Pending");e.undo();e.undo();expect(e.page.value!.widgets[0].title).toBe(original.title);expect(e.library.value.revision).toBe(2);expect(e.dirty.value).toBe(true);e.redo();expect(e.draft.value!.title).toBe("Applied");
 e.removeWidget();expect(e.page.value!.widgets).toHaveLength(5);e.undo();expect(e.page.value!.widgets).toHaveLength(6);expect(await e.save()).toBe(true);expect(e.library.value.revision).toBe(3);
});
it("recovers deleted layouts and tracks plan name changes",async()=>{
 const e=useHubEditor();await e.load();e.addPlan("Original");await e.save();e.checkpoint();e.plan.value!.name="Renamed";e.changed();e.undo();expect(e.plan.value!.name).toBe("Original");e.redo();expect(e.plan.value!.name).toBe("Renamed");e.removePlan();expect(e.plan.value).toBeUndefined();e.undo();expect(e.plan.value!.name).toBe("Renamed");
});
it("duplicates settings with fresh identities, including onto a new page when full",async()=>{
 const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());e.edit(e.page.value!.widgets[0]);const id=e.draft.value!.id,before=JSON.stringify(e.plan.value!.document);expect(e.duplicateWidget()).toBe(false);expect(JSON.stringify(e.plan.value!.document)).toBe(before);expect(e.duplicateWidget(true)).toBe(true);expect(e.page.value!.widgets).toHaveLength(1);expect(e.draft.value!.id).not.toBe(id);expect(e.draft.value!.size).toBe("3x4");e.undo();expect(e.plan.value!.document.pages).toHaveLength(1);
 e.addPage();e.addWidget("action","Action");e.draft.value!.options={activation:"hold",subtitle:"Keep this"};e.draft.value!.steps=[{command:{type:"text",text:"one"},delay:100}];e.applyWidget();const source=structuredClone(JSON.parse(JSON.stringify(e.draft.value!)));expect(e.duplicateWidget()).toBe(true);expect(e.page.value!.widgets).toHaveLength(2);expect(e.draft.value!.id).not.toBe(source.id);expect(e.draft.value!.options).toEqual(source.options);expect(e.draft.value!.steps).toEqual(source.steps);e.draft.value!.steps[0].delay=500;expect(e.page.value!.widgets.find(w=>w.id===source.id)!.steps[0].delay).toBe(100);
});
it("keeps undo history bounded and drops redo only after a new edit",async()=>{
 const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());await e.save();for(let i=0;i<45;i++)e.renamePage("Page "+i,2);let count=0;while(e.canUndo.value){e.undo();count++;expect(count).toBeLessThanOrEqual(30);}expect(count).toBe(30);expect(e.canRedo.value).toBe(true);e.redo();e.edit(e.page.value!.widgets[0]);e.draft.value!.title="New branch";expect(e.canRedo.value).toBe(false);
});
it("does not discard history on failed loading or create history for rejected geometry",async()=>{
 const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());await e.save();const widget=e.page.value!.widgets[0];expect(e.move(widget.id,3,3)).toBe(false);expect(e.canUndo.value).toBe(true);vi.mocked(invoke).mockRejectedValueOnce(new Error("offline"));await e.load();e.undo();expect(e.library.value.plans).toHaveLength(0);e.redo();expect(e.library.value.plans).toHaveLength(1);await e.load();expect(e.canUndo.value).toBe(false);
});
it("explains excess waiting before sending a layout to native storage",async()=>{
 const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());e.addPage();e.addWidget("action","Action");e.draft.value!.steps=Array.from({length:6},()=>({command:{type:"desktop" as const},delay:1000}));expect(await e.save()).toBe(false);expect(e.error.value).toContain("5");expect(invoke).toHaveBeenCalledTimes(1);
});

it("restores the edited widget when a no-op checkpoint preceded selection",async()=>{
 const e=useHubEditor();await e.load();e.addPlan(undefined,automaticHub());await e.save();e.edit(e.page.value!.widgets[0]);e.checkpoint();const widget=e.page.value!.widgets[1];e.edit(widget);e.draft.value!.title="Second edited";e.applyWidget();e.undo();expect(e.draft.value!.id).toBe(widget.id);expect(e.draft.value!.title).toBe(widget.title);
});

it('adds into a chosen free slot without moving the existing widgets',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();e.addPage();expect(e.addWidget('metric','First','metric-value',{position:{x:0,y:0}})).toBe(true);const first=JSON.parse(JSON.stringify(e.page.value!.widgets[0]));expect(e.addWidget('metric','Second','metric-value',{position:{x:2,y:0}})).toBe(true);expect(e.page.value!.widgets.find(w=>w.id===first.id)).toEqual(first);expect(e.draft.value).toMatchObject({x:2,y:0});const before=JSON.stringify(e.plan.value!.document);expect(e.addWidget('metric','Overlap','metric-value',{position:{x:0,y:0}})).toBe(false);expect(JSON.stringify(e.plan.value!.document)).toBe(before);
});

it('creates a page and a widget as one undoable operation when the current board is full',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();e.edit(e.page.value!.widgets[0]);e.draft.value!.title='Keep this edit';expect(e.addWidget('clock','New clock','clock-editorial',{newPage:true})).toBe(true);expect(e.plan.value!.document.pages).toHaveLength(2);expect(e.draft.value!.title).toBe('New clock');expect(e.page.value!.widgets).toHaveLength(1);e.undo();expect(e.plan.value!.document.pages).toHaveLength(1);expect(e.page.value!.widgets[0].title).toBe('Keep this edit');
});

it('copies the selected widget to another page without moving existing placements',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();const source=e.page.value!.id,widget=e.page.value!.widgets[0];e.addPage();const target=e.page.value!.id;e.addWidget('metric','Existing','metric-value');const before=JSON.parse(JSON.stringify(e.page.value!.widgets));e.choosePage(source);e.edit(widget);e.draft.value!.title='Reusable clock';expect(e.duplicateWidget(false,target)).toBe(true);expect(e.page.value!.id).toBe(target);expect(e.page.value!.widgets.slice(0,before.length)).toEqual(before);expect(e.draft.value!.id).not.toBe(widget.id);expect(e.draft.value!.title).toContain('Reusable clock');e.undo();expect(e.view.value!.pages.find(p=>p.id===target)!.widgets).toEqual(before);e.choosePage(source);expect(e.page.value!.widgets[0].title).toBe('Reusable clock');
});
it('retains the document when a copy destination is full or missing',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();const full=e.page.value!.id;e.addPage();e.addWidget('metric','Source','metric-value');const before=JSON.stringify(e.plan.value!.document);expect(e.duplicateWidget(false,full)).toBe(false);expect(JSON.stringify(e.plan.value!.document)).toBe(before);expect(e.duplicateWidget(false,'missing')).toBe(false);expect(JSON.stringify(e.plan.value!.document)).toBe(before);
});
it('restores a hidden widget without rearranging the visible orientation',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();e.edit(e.page.value!.widgets[0]);const id=e.draft.value!.id;e.removeWidget();const before=JSON.parse(JSON.stringify(e.page.value!.widgets));expect(e.includeWidget(id)).toBe(true);for(const w of before)expect(e.page.value!.widgets.find(v=>v.id===w.id)).toEqual(w);expect(e.draft.value!.id).toBe(id);e.undo();expect(e.page.value!.widgets).toEqual(before);
});

it('previews an occupied drop without edits, preserves adjacent cards and saves the previewed positions',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();await e.save();
 const [clock,system]=e.page.value!.widgets;
 e.edit(system);
 const original=JSON.stringify(e.plan.value!.document);
 const placement=e.previewMove(clock.id,system.x,system.y)!;
 expect(placement[0]).toMatchObject({x:2,y:0});
 expect(placement[1]).toMatchObject({x:0,y:0});
 expect(placement.slice(2)).toEqual(e.page.value!.widgets.slice(2));
 expect(JSON.stringify(e.plan.value!.document)).toBe(original);
 expect(e.dirty.value).toBe(false);
 expect(e.move(clock.id,system.x,system.y)).toBe(true);
 expect(e.page.value!.widgets).toEqual(placement);
 expect(e.draft.value).toMatchObject({id:system.id,x:0,y:0});
 expect(await e.save()).toBe(true);
 const stored=persisted.plans[0].document.pages[0];
 expect(stored.landscape).toEqual(JSON.parse(original).pages[0].landscape);
 expect(stored.portrait).toEqual(placement.map(({id,x,y,size})=>({id,x,y,size})));
 e.undo();expect(JSON.stringify(e.plan.value!.document)).toBe(original);
 e.redo();expect(e.page.value!.widgets).toEqual(placement);
});
it('exchanges a wide card with multiple neighbors and restores the pending inspector edit on undo',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();
 const widgets=e.page.value!.widgets,media=widgets[2];e.edit(widgets[4]);e.draft.value!.title='Edited memory';
 const original=JSON.stringify(e.plan.value!.document);
 const preview=e.previewMove(media.id,0,4)!;
 expect(preview.slice(3,6).map(w=>[w.x,w.y])).toEqual([[0,2],[2,2],[3,2]]);
 expect(e.previewMove(media.id,0,7)).toBeNull();
 expect(JSON.stringify(e.plan.value!.document)).toBe(original);
 expect(e.move(media.id,0,4)).toBe(true);
 expect(e.draft.value).toMatchObject({title:'Edited memory',y:2});
 e.undo();
 expect(JSON.stringify(e.plan.value!.document)).toBe(original);
 expect(e.draft.value).toMatchObject({title:'Edited memory',y:4});
 e.redo();expect(e.page.value!.widgets).toEqual(preview);
});

it("republishes an undone legacy edit without normalizing untouched placements on save",async()=>{
  const e=useHubEditor();await e.load();e.addPlan();e.addPage();e.addWidget('metric','Original CPU','metric-value');
  const metric=JSON.parse(JSON.stringify(e.draft.value));delete metric.options;
  const point={id:metric.id,x:0,y:0,size:'2x2'};
  const page={id:e.page.value!.id,title:'Legacy',interval:2,widgets:[{...metric,...point}],portrait:[point],landscape:[{...point,x:2}]};
  const legacy={version:7,mode:'separate',pages:[page]};
  persisted={version:1,revision:1,plans:[{id:e.plan.value!.id,name:'Existing plan',document:legacy as never}]};
  await e.load();const original=JSON.parse(JSON.stringify(e.plan.value!.document));
  expect(original.version).toBe(8);e.orient(true);e.edit(e.page.value!.widgets[0]);e.orient(false);
  expect(e.dirty.value).toBe(false);expect(e.canUndo.value).toBe(false);
  e.orient(true);e.edit(e.page.value!.widgets[0]);e.draft.value!.title='Published CPU';
  expect(await e.save()).toBe(true);expect(persisted.revision).toBe(2);
  e.undo();expect(await e.save()).toBe(true);
  expect(persisted.revision).toBe(3);expect(persisted.plans[0].document).toEqual(original);
});

it('duplicates the current draft and preserves independent widget placements', async () => {
  const e=useHubEditor();
  await e.load();
  e.addPlan('Source',automaticHub());
  e.mode('separate');
  const source=e.plan.value!;
  e.edit(e.page.value!.widgets[0]);
  e.draft.value!.title='Shared edit';
  expect(e.duplicatePlan()).toBe(true);
  expect(e.plan.value!.id).not.toBe(source.id);
  expect(e.plan.value!.document).toEqual(source.document);
  e.edit(e.page.value!.widgets[0]);
  e.draft.value!.title='Copy only';
  expect(e.orient(true)).toBe(true);
  expect(e.draft.value).toEqual(e.page.value!.widgets[0]);
  expect(e.draft.value!.title).toBe('Copy only');
  expect(source.document.pages[0].widgets[0].title).toBe('Shared edit');
  e.draft.value!.title='';
  expect(e.orient(true)).toBe(true);
  expect(e.orient(false)).toBe(false);
  expect(e.choose(source.id)).toBe(false);
  expect(e.duplicatePlan()).toBe(false);
  expect(e.library.value.plans).toHaveLength(2);
});

it('preserves editor context on return and reconciles an external save', async () => {
  const e=useHubEditor();
  await e.load();
  e.addPlan();
  e.addPage();
  e.addWidget('metric','CPU','metric-value');
  const pageId=e.page.value!.id,widgetId=e.draft.value!.id;
  await e.save();
  await e.load(true);
  expect(e.page.value!.id).toBe(pageId);
  expect(e.draft.value!.id).toBe(widgetId);
  expect(e.canUndo.value).toBe(true);
  e.draft.value!.title='In progress';
  vi.mocked(invoke).mockClear();
  await e.load(true);
  expect(invoke).not.toHaveBeenCalled();
  expect(e.draft.value!.title).toBe('In progress');
  await e.save();
  persisted.plans[0].document.pages[1].widgets[0].title='External edit';
  persisted.revision++;
  await e.load(true);
  expect(e.draft.value).toMatchObject({id:widgetId,title:'External edit'});
  expect(e.page.value!.id).toBe(pageId);
  expect(e.canUndo.value).toBe(false);
});

it.each(['widget','page','plan'])('restores an unfinished draft on undoing %s deletion', async target => {
  const e=useHubEditor();
  await e.load();
  e.addPlan();
  e.addPage();
  e.addWidget('metric','Original','metric-value');
  const id=e.draft.value!.id;
  e.draft.value!.title='';
  if(target==='widget')e.removeWidget();
  else if(target==='page')e.removePage();
  else e.removePlan();
  expect(e.draft.value).toBeUndefined();
  e.undo();
  expect(e.page.value!.widgets.find(w=>w.id===id)?.title).toBe('Original');
  expect(e.draft.value).toMatchObject({id,title:''});
  e.redo();
  expect(e.draft.value).toBeUndefined();
});

it('keeps the complete document byte limit when previewing a move on one page',async()=>{
 const doc=defaultHub();
 const page=doc.pages[0];
 const text=newWidget('text','Note','text-note');
 const pos={id:text.id,x:0,y:0,size:'2x2' as const};
 const makePage=()=>{
  const widget={...text,id:hubId(),x:0,y:0,size:pos.size,text:''};
  const position={...pos,id:widget.id};
  return {...page,id:hubId(),widgets:[widget],portrait:[position],landscape:[position]};
 };
 doc.pages=Array.from({length:90},makePage);
 const bytes=()=>new TextEncoder().encode(JSON.stringify(doc)).length;
 for(const p of doc.pages.slice(1)){
  const n=Math.min(1000,Math.floor((hubLimits.bytes-bytes())/3));
  p.widgets[0].text='字'.repeat(n);
 }
 expect(hubLimits.bytes-bytes()).toBeLessThan(3);
 expect(parseHub(JSON.stringify(doc))).not.toBeNull();
 const e=useHubEditor();await e.load();e.addPlan('Large',doc);
 const current=e.page.value!.widgets[0];e.edit(current);
 expect(e.previewMove(current.id,1,0)).not.toBeNull();
 e.draft.value!.text='字';
 expect(e.previewMove(current.id,1,0)).toBeNull();
 expect(e.move(current.id,1,0)).toBe(false);
 e.draft.value!.text='';
 expect(e.move(current.id,1,0)).toBe(true);
 expect(e.plan.value!.document.pages.slice(1)).toEqual(doc.pages.slice(1));
});

it('restores the edited plan, page, orientation and widget when redoing after browsing',async()=>{
  const e=useHubEditor();await e.load();
  e.addPlan('Work');const work=e.selected.value,first=e.page.value!.id;
  e.addPage();const second=e.page.value!.id;
  e.orient(true);e.addWidget('metric','Processor','metric-value');
  const widget=e.draft.value!.id;
  e.addPlan('Home');const home=e.selected.value;
  e.choose(work);e.choosePage(second);e.edit(e.page.value!.widgets[0]);
  e.draft.value!.title='CPU load';e.applyWidget();await e.save();
  e.choosePage(first);e.orient(false);e.choose(home);
  e.undo();
  expect([e.selected.value,e.page.value!.id,e.wide.value,e.draft.value?.id,e.draft.value?.title])
    .toEqual([work,second,true,widget,'Processor']);
  e.choose(home);e.orient(false);
  e.redo();
  expect([e.selected.value,e.page.value!.id,e.wide.value,e.draft.value?.id,e.draft.value?.title])
    .toEqual([work,second,true,widget,'CPU load']);
  expect(e.dirty.value).toBe(false);
  e.undo();expect(e.draft.value?.title).toBe('Processor');
});

it('keeps the first new edit undoable after retracing a full history',async()=>{
  const e=useHubEditor();await e.load();e.addPlan('Original');await e.save();
  for(let i=0;i<35;i++)e.renamePage('Page '+i,2);
  for(let i=0;i<30;i++)e.undo();
  expect(e.canUndo.value).toBe(false);expect(e.canRedo.value).toBe(true);
  const before=e.page.value!.title;
  e.renamePage('New direction',2);
  expect(e.canRedo.value).toBe(false);
  expect(e.canUndo.value).toBe(true);
  e.undo();expect(e.page.value!.title).toBe(before);
});

it('merges a remote rename with local widget changes and can undo to the new baseline',async()=>{
  const a=useHubEditor(),b=useHubEditor();await a.load();a.addPlan('Desk');await a.save();await b.load();
  b.orient(true);b.edit(b.page.value!.widgets[0]);const id=b.draft.value!.id;b.draft.value!.title='My clock';
  a.plan.value!.name='Studio';await a.save();
  expect(await b.save()).toBe(false);expect(b.conflict.value).toBe(true);
  expect(await b.mergeLatest()).toBe(true);expect(persisted.revision).toBe(2);
  expect(b.library.value.plans).toHaveLength(1);expect(b.plan.value!.name).toBe('Studio');
  expect(b.draft.value).toMatchObject({id,title:'My clock'});expect(b.wide.value).toBe(true);
  b.undo();expect(b.dirty.value).toBe(false);expect(b.plan.value!.name).toBe('Studio');
  b.redo();expect(await b.save()).toBe(true);expect(persisted.revision).toBe(3);
  await a.load();expect(a.plan.value!.document.pages[0].widgets[0].title).toBe('My clock');
});
it('opens a separate local copy for a conflicting layout and keeps deletions edited elsewhere',async()=>{
  const a=useHubEditor(),b=useHubEditor();await a.load();a.addPlan('Keep');const keep=a.selected.value;
  a.addPlan('Shared');const shared=a.selected.value;await a.save();await b.load();
  b.choose(keep);b.removePlan();b.choose(shared);b.edit(b.page.value!.widgets[0]);b.draft.value!.title='Local';
  a.edit(a.page.value!.widgets[0]);a.draft.value!.title='Remote';a.choose(keep);a.plan.value!.name='Recovered';await a.save();
  expect(await b.save()).toBe(false);expect(await b.mergeLatest()).toBe(true);
  expect(b.selected.value).not.toBe(shared);expect(b.draft.value!.title).toBe('Local');
  expect(b.library.value.plans.map(p=>p.name)).toContain('Recovered');expect(b.library.value.plans).toHaveLength(3);
  expect(b.library.value.plans.find(p=>p.id===shared)!.document.pages[0].widgets[0].title).toBe('Remote');
  expect(persisted.plans).toHaveLength(2);expect(await b.save()).toBe(true);
});
it('preserves the unsaved library on a failed reread or an oversized merge',async()=>{
  const a=useHubEditor(),b=useHubEditor();await a.load();a.addPlan('One');await a.save();await b.load();
  b.plan.value!.name='Local rename';a.plan.value!.name='Remote rename';
  const blank=automaticHub();blank.pages[0].widgets=[];blank.pages[0].portrait=[];blank.pages[0].landscape=[];
  for(let i=0;i<15;i++)a.addPlan('Extra '+i,blank);
  expect(await a.save()).toBe(true);expect(await b.save()).toBe(false);
  const local=JSON.stringify(b.library.value);
  vi.mocked(invoke).mockRejectedValueOnce(new Error('temporarily offline'));
  expect(await b.mergeLatest()).toBe(false);expect(b.error.value).toContain('offline');expect(b.conflict.value).toBe(true);
  expect(await b.mergeLatest()).toBe(false);expect(JSON.stringify(b.library.value)).toBe(local);
  expect(b.dirty.value).toBe(true);expect(persisted.revision).toBe(2);
});

it("keeps automatic deletions after restoring independent layouts and preserves undo",async()=>{
 const e=useHubEditor();await e.load();e.addPlan();
 const first=e.page.value!.id;
 e.addPage();e.renamePage('Archive',2);e.addWidget('text','Landscape only');const second=e.page.value!.id;
 e.choosePage(first);e.mode('auto',false);
 const deleted=e.page.value!.widgets[0].id;e.edit(e.page.value!.widgets[0]);e.removeWidget();
 e.choosePage(second);e.removePage();
 expect(e.mode('separate')).toBe(true);
 expect(e.plan.value!.document.pages.map(p=>p.id)).toEqual([first]);
 expect(e.plan.value!.document.pages[0].widgets.some(w=>w.id===deleted)).toBe(false);
 e.undo();e.undo();
 expect(e.plan.value!.document.pages.some(p=>p.id===second)).toBe(true);
 e.redo();e.redo();expect(await e.save()).toBe(true);
 expect(persisted.plans[0].document).toEqual(e.plan.value!.document);
});
it("keeps a cross-page copy on its destination and preserves new empty and populated page identities",async()=>{
 const e=useHubEditor();await e.load();e.addPlan();
 const original=e.page.value!.id,widget=e.page.value!.widgets[0];
 e.addPage();e.renamePage('Controls',2);const target=e.page.value!.id;
 e.mode('auto',false);e.choosePage(original);e.edit(widget);expect(e.duplicateWidget(false,target)).toBe(true);const copied=e.draft.value!.id;
 e.addPage();const empty=e.page.value!.id;e.addPage();const populated=e.page.value!.id;e.addWidget('metric','Meter');
 expect(e.mode('separate')).toBe(true);
 const pages=e.plan.value!.document.pages;
 expect(pages.map(p=>p.id)).toEqual([original,target,empty,populated]);
 expect(pages[1].portrait.map(w=>w.id)).toContain(copied);
 expect(pages[1].landscape.map(w=>w.id)).toContain(copied);
 expect(e.page.value!.id).toBe(populated);
});

it('moves the same widget in both independent layouts, retaining a pending edit in undo and redo',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();const source=e.page.value!.id;
 const card=e.page.value!.widgets[0],other=e.plan.value!.document.pages[0].landscape.find(p=>p.id===card.id)!;
 e.addPage();const destination=e.page.value!.id;e.choosePage(source);e.edit(card);e.draft.value!.title='Desk timer';
 expect(e.moveWidgetToPage(destination)).toBe(true);
 expect(e.page.value!.id).toBe(destination);expect(e.draft.value).toMatchObject({id:card.id,title:'Desk timer',size:card.size});
 expect(e.plan.value!.document.pages[1].landscape).toEqual([other]);
 expect(e.plan.value!.document.pages[0].widgets.some(w=>w.id===card.id)).toBe(false);
 e.undo();expect(e.page.value!.id).toBe(source);expect(e.draft.value!.title).toBe('Desk timer');
 expect(e.page.value!.widgets.find(w=>w.id===card.id)!.title).toBe(card.title);
 e.redo();expect(e.page.value!.id).toBe(destination);expect(await e.save()).toBe(true);
 expect(persisted.plans[0].document.pages[1].widgets[0].id).toBe(card.id);
});
it('leaves the draft, selection, document and history untouched when only the other orientation is full',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();const full=e.page.value!.id;
 for(const w of [...e.page.value!.widgets]){e.edit(w);e.removeWidget();}
 e.addPage();const source=e.page.value!.id;e.addWidget('timer','Timer');const id=e.draft.value!.id;
 e.orient(true);e.includeWidget(id);e.orient(false);e.edit(e.page.value!.widgets[0]);e.draft.value!.title='Pending';
 const original=JSON.stringify(e.plan.value!.document),redo=e.canRedo.value;
 expect(e.moveWidgetToPage(full)).toBe(false);expect(e.error.value).toMatch(/横屏/);
 expect(e.page.value!.id).toBe(source);expect(e.draft.value!.title).toBe('Pending');expect(JSON.stringify(e.plan.value!.document)).toBe(original);expect(e.canRedo.value).toBe(redo);
 e.undo();expect(e.draft.value!.title).toBe('Timer');expect(e.canRedo.value).toBe(true);
 expect(e.moveWidgetToPage(full)).toBe(false);expect(e.canRedo.value).toBe(true);e.redo();expect(e.draft.value!.title).toBe('Pending');
});
it('moves a portrait-only widget to a new page through automatic mode and restores its original visibility',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();e.addPage();e.addWidget('timer','Timer');const id=e.draft.value!.id;
 expect(e.mode('auto',false)).toBe(true);e.edit(e.page.value!.widgets[0]);
 expect(e.moveWidgetToPage()).toBe(true);const dest=e.page.value!.id;
 expect(e.plan.value!.document.pages.at(-1)!.landscape[0].id).toBe(id);
 expect(e.mode('separate')).toBe(true);expect(e.page.value!.id).toBe(dest);
 const moved=e.plan.value!.document.pages.at(-1)!;expect(moved.portrait[0].id).toBe(id);expect(moved.landscape).toEqual([]);
 expect(e.plan.value!.document.pages.flatMap(p=>p.widgets).filter(w=>w.id===id)).toHaveLength(1);
});

it('uses the rotated destination cell in automatic mode when the old position is occupied',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();e.addPage();const src=e.page.value!.id;
 const addMeter=()=>{e.addWidget('metric','Meter');e.draft.value!.size='1x1';expect(e.applyWidget()).toBe(true);return e.draft.value!.id;};
 const moved=addMeter();e.addPage();const dest=e.page.value!.id;addMeter();
 e.mode('auto',false);e.choosePage(src);e.edit(e.page.value!.widgets[0]);
 expect(e.moveWidgetToPage(dest)).toBe(true);
 const page=e.plan.value!.document.pages.find(p=>p.id===dest)!;
 expect(page.portrait.find(p=>p.id===moved)).toMatchObject({x:1,y:0});
 expect(page.landscape.find(p=>p.id===moved)).toMatchObject({x:0,y:2});
});
it('keeps the automatic layout intact when the archived independent layout has no room',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();const full=e.page.value!.id;
 for(const w of [...e.page.value!.widgets]){e.edit(w);e.removeWidget();}
 e.addPage();const src=e.page.value!.id;e.addWidget('timer','Focus');const id=e.draft.value!.id;
 e.orient(true);e.includeWidget(id);e.orient(false);e.mode('auto',false);
 e.choosePage(src);e.edit(e.page.value!.widgets[0]);const before=JSON.stringify(e.plan.value!.document);
 expect(e.moveWidgetToPage(full)).toBe(false);expect(e.error.value).toContain('独立布局');
 expect(JSON.stringify(e.plan.value!.document)).toBe(before);expect(e.page.value!.id).toBe(src);
});

it('unifies widget colors, preserves custom controls and restores the original palette with undo',async()=>{
 const e=useHubEditor();await e.load();const doc=defaultHub();
 const player=doc.pages[0].widgets.find(w=>w.kind==='media')!;
 player.tone='rose';player.options={variant:'media-editorial',textColor:'#123456',mediaButtons:'play'};
 e.addPlan('Color test',doc);
 expect(e.unifyColors()).toBe(true);
 const updated=e.page.value!.widgets.find(w=>w.id===player.id)!;
 expect(updated.tone).toBe('neutral');
 expect(updated.options).toEqual({variant:'media-editorial',mediaButtons:'play',followBoardColors:true});
 expect(widgetOptions(updated,doc.appearance).backgroundColor).toBeUndefined();
 e.undo();expect(e.page.value!.widgets.find(w=>w.id===player.id)?.options).toEqual(player.options);
});
it('saves global text colors and unifies both active and archived widget palettes',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();e.mode('auto');
 expect(e.appearance({preset:'night',density:'standard',textColor:'#abcdef',mutedColor:'#789abc'})).toBe(true);
 for(const page of [...e.plan.value!.document.pages,...(e.plan.value!.document.backup?.pages??[])])for(const widget of page.widgets){widget.options={...widget.options,textColor:'#112233',mutedColor:'#445566'};}
 expect(e.unifyColors()).toBe(true);
 for(const page of [...e.plan.value!.document.pages,...(e.plan.value!.document.backup?.pages??[])])for(const widget of page.widgets){expect(widget.options!.followBoardColors).toBe(true);expect(widget.options!.textColor).toBeUndefined();expect(widget.options!.mutedColor).toBeUndefined();}
 expect(await e.save()).toBe(true);await e.load();expect(e.plan.value!.document.appearance).toMatchObject({textColor:'#abcdef',mutedColor:'#789abc'});
});

it('fits the chosen style at the tapped edge without moving other widgets',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();expect(e.page.value!.interval).toBe(1);
 e.addPage();expect(e.page.value!.interval).toBe(1);
 expect(e.addWidget('metric','Edge','metric-ring',{position:{x:3,y:7}})).toBe(true);
 expect(e.draft.value).toMatchObject({size:'1x1',x:3,y:7,options:{variant:'metric-ring'}});
 const original=JSON.stringify(e.draft.value);
 expect(e.addWidget('media','Player','media-split',{position:{x:3,y:5}})).toBe(true);
 expect(e.draft.value).toMatchObject({size:'1x2',x:3,y:5});
 expect(JSON.stringify(e.page.value!.widgets[0])).toBe(original);
 e.addPage();
 expect(e.addWidget('text','Note','text-note',{position:{x:3,y:7}})).toBe(true);
 const note=e.draft.value!,[w,h]=note.size.split('x').map(Number);
 expect([note.x+w,note.y+h]).toEqual([4,8]);
});
it("gives new and copied plans distinct bounded names",async()=>{
 const e=useHubEditor();await e.load();
 expect(e.addPlan("A".repeat(48))).toBe(true);
 expect(e.addPlan("A".repeat(48))).toBe(true);
 expect(e.plan.value!.name).toBe("A".repeat(46)+" 2");
 e.choose(e.library.value.plans[0].id);
 expect(e.duplicatePlan()).toBe(true);
 e.choose(e.library.value.plans[0].id);
 expect(e.duplicatePlan()).toBe(true);
 const names=e.library.value.plans.map(plan=>plan.name);
 expect(new Set(names).size).toBe(names.length);
 expect(names.every(name=>name.length<=48)).toBe(true);
 expect(await e.save()).toBe(true);
});
it("rejects invalid plan names before saving and retains recoverable edits",async()=>{
 const e=useHubEditor();await e.load();
 expect(e.addPlan("  ")).toBe(false);
 expect(e.library.value.plans).toHaveLength(0);
 e.addPlan("Usable");
 e.plan.value!.name="\n";
 expect(await e.save()).toBe(false);
 expect(e.error.value).toContain("名称");
 expect(e.library.value.plans).toHaveLength(1);
 e.plan.value!.name="Recovered";
 expect(await e.save()).toBe(true);
});
it("reports incomplete nested action steps without replacing the current widget",async()=>{
 const e=useHubEditor();await e.load();e.addPlan();
 const widget=e.page.value!.widgets.find(widget=>widget.kind==="action")!;
 e.edit(widget);
 e.draft.value!.options={...e.draft.value!.options,actionKeys:widgetOptions(widget).actionKeys.map(key=>({...key,steps:[...key.steps]}))};
 const key=e.draft.value!.options.actionKeys![0];
 key.steps=[{command:{type:"launch",id:""},delay:0}];
 expect(e.applyWidget()).toBe(false);
 expect(e.error.value).toContain(key.title);
 expect(e.error.value).toContain("快捷入口");
 key.steps=Array.from({length:6},()=>({command:{type:"desktop" as const},delay:1000}));
 expect(e.applyWidget()).toBe(false);
 expect(e.error.value).toContain("5 秒");
 key.steps=[{command:{type:"desktop"},delay:0}];
 expect(await e.save()).toBe(true);
});
it("validates page names and keeps pending component edits when changing page settings",async()=>{
 const e=useHubEditor();await e.load();e.addPlan();
 e.edit(e.page.value!.widgets[0]);e.draft.value!.title="Pending widget";
 expect(e.renamePage("  ",1)).toBe(false);
 expect(e.error.value).toContain("名称");
 expect(e.draft.value!.title).toBe("Pending widget");
 expect(e.renamePage(" Renamed page ",2)).toBe(true);
 expect(e.page.value!.title).toBe("Renamed page");
 expect(e.page.value!.widgets[0].title).toBe("Pending widget");
 expect(await e.save()).toBe(true);
});
it('rejects malformed sizes and out-of-bounds geometry without edits, errors or history loss',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();await e.save();const widget=e.page.value!.widgets[0];
 const before=JSON.stringify(e.plan.value!.document);
 for(const size of ['0x2','9x9','bad','1x1'] as never[]){expect(()=>e.previewMove(widget.id,0,0,size)).not.toThrow();expect(e.previewMove(widget.id,0,0,size)).toBeNull();expect(e.move(widget.id,0,0,size)).toBe(false);}
 for(const [x,y] of [[NaN,0],[Infinity,0],[-1,0],[.1,0],[0,8],[4,0]])expect(e.move(widget.id,x,y)).toBe(false);
 expect(JSON.stringify(e.plan.value!.document)).toBe(before);expect(e.dirty.value).toBe(false);expect(await e.save()).toBe(true);
});
it('keeps a full 32-widget board valid through repeated moves in both orientations and save/reload',async()=>{
 const doc=defaultHub(),widgets=Array.from({length:32},(_,i)=>({...newWidget('metric','Meter '+i,'metric-value'),size:'1x1' as const,x:i%8,y:Math.floor(i/8)}));
 doc.pages=[{...doc.pages[0],widgets,portrait:widgets.map((w,i)=>({id:w.id,size:'1x1',x:i%4,y:Math.floor(i/4)})),landscape:widgets.map(w=>({id:w.id,size:w.size,x:w.x,y:w.y}))}];
 const e=useHubEditor();await e.load();expect(e.addPlan('Packed',doc)).toBe(true);await e.save();let seed=73;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
 for(const wide of [false,true]){
  e.orient(wide);const unchanged=JSON.stringify(wide?e.plan.value!.document.pages[0].portrait:e.plan.value!.document.pages[0].landscape);
  for(let i=0;i<96;i++){
   const card=e.page.value!.widgets[random()%32],x=random()%(wide?8:4),y=random()%(wide?4:8),before=JSON.stringify(e.plan.value!.document);
   const candidate=e.previewMove(card.id,x,y);expect(candidate).not.toBeNull();expect(JSON.stringify(e.plan.value!.document)).toBe(before);
   expect(e.move(card.id,x,y)).toBe(true);expect(e.page.value!.widgets).toEqual(candidate);expect(parseHub(JSON.stringify(e.plan.value!.document))).not.toBeNull();
   if(i%12===0){const moved=JSON.stringify(e.plan.value!.document);if(moved!==before){e.undo();expect(JSON.stringify(e.plan.value!.document)).toBe(before);e.redo();expect(JSON.stringify(e.plan.value!.document)).toBe(moved);}}
   const packed=JSON.stringify(e.plan.value!.document);expect(e.previewMove(card.id,x,y,'2x2')).toBeNull();expect(e.move(card.id,x,y,'2x2')).toBe(false);expect(JSON.stringify(e.plan.value!.document)).toBe(packed);
  }
  expect(JSON.stringify(wide?e.plan.value!.document.pages[0].portrait:e.plan.value!.document.pages[0].landscape)).toBe(unchanged);
 }
 expect(await e.save()).toBe(true);const saved=JSON.stringify(e.plan.value!.document);await e.load();expect(JSON.stringify(e.plan.value!.document)).toBe(saved);expect(e.dirty.value).toBe(false);
});
it('does not apply repeated hover candidates while saving or while a property draft is invalid',async()=>{
 const e=useHubEditor();await e.load();e.addPlan();await e.save();const card=e.page.value!.widgets[0];e.edit(card);e.draft.value!.title='';
 const before=JSON.stringify(e.plan.value!.document);for(let i=0;i<32;i++)expect(e.previewMove(card.id,i%4,Math.floor(i/4))).toBeNull();expect(e.move(card.id,0,0)).toBe(false);expect(e.draft.value!.title).toBe('');expect(JSON.stringify(e.plan.value!.document)).toBe(before);
 e.draft.value!.title=card.title;e.busy.value=true;expect(e.previewMove(card.id,2,0)).toBeNull();expect(e.move(card.id,2,0)).toBe(false);e.busy.value=false;expect(JSON.stringify(e.plan.value!.document)).toBe(before);
});

it('keeps emoji names well formed when duplicating layouts, widgets and colliding names',async()=>{
 const e=useHubEditor();await e.load();const emoji='🙂';expect(e.addPlan(emoji.repeat(24))).toBe(true);expect(e.duplicatePlan()).toBe(true);
 const collision='a'+emoji.repeat(23)+'z';expect(e.addPlan(collision)).toBe(true);expect(e.addPlan(collision)).toBe(true);
 e.addPage();expect(e.addWidget('metric','Metric','metric-value')).toBe(true);e.draft.value!.title=emoji.repeat(24);expect(e.duplicateWidget(true)).toBe(true);
 const names=[...e.library.value.plans.map(p=>p.name),e.draft.value!.title];for(const name of names){expect(name.length).toBeLessThanOrEqual(48);expect(new TextDecoder().decode(new TextEncoder().encode(name))).toBe(name);}expect(await e.save()).toBe(true);
});

it('saves all local edits without asking native storage to publish them',async()=>{
 const e=useHubEditor();await e.load();e.addPlan('First');const first=e.selected.value;e.addPlan('Second');
 e.choose(first);e.edit(e.page.value!.widgets[0]);e.draft.value!.title='Local widget';
 expect(await e.save('local')).toBe(true);expect(e.dirty.value).toBe(false);
 expect(invoke).toHaveBeenLastCalledWith('hub_action',expect.objectContaining({action:'save-local',plans:expect.arrayContaining([expect.objectContaining({name:'First'}),expect.objectContaining({name:'Second'})])}));
 expect(vi.mocked(invoke).mock.calls.at(-1)![1]).not.toHaveProperty('current');
 expect(e.notice.value).toContain('未同步');
 const count=vi.mocked(invoke).mock.calls.length;expect(await e.save('local')).toBe(true);expect(invoke).toHaveBeenCalledTimes(count);
});
it('keeps local changes dirty after a local save fails or conflicts',async()=>{
 const e=useHubEditor();await e.load();e.addPlan('Local');
 vi.mocked(invoke).mockRejectedValueOnce(new Error('disk full'));
 expect(await e.save('local')).toBe(false);expect(e.dirty.value).toBe(true);expect(e.error.value).toBe('disk full');
 persisted.revision++;expect(await e.save('local')).toBe(false);expect(e.conflict.value).toBe(true);expect(e.dirty.value).toBe(true);
});

it("keeps a layout ID through renaming and saving and allocates a fresh ID for duplicates",async()=>{
 const e=useHubEditor();await e.load();e.addPlan("Original");const id=e.selected.value;
 expect(id).toMatch(/^[a-f0-9]{32}$/);e.plan.value!.name="Renamed";e.changed();expect(await e.save()).toBe(true);
 expect(e.selected.value).toBe(id);expect(persisted.plans[0].id).toBe(id);
 expect(e.duplicatePlan()).toBe(true);expect(e.selected.value).toMatch(/^[a-f0-9]{32}$/);expect(e.selected.value).not.toBe(id);
});

it('creates, copies and imports layouts without updating another same-name layout',async()=>{
 const e=useHubEditor();await e.load();expect(e.addPlan('Shared')).toBe(true);
 const original=e.selected.value;expect(await e.save()).toBe(true);
 expect(e.duplicatePlan()).toBe(true);const duplicate=e.selected.value;
 e.plan.value!.name='Shared';e.changed();
 expect(e.importPlans([{name:'Shared',document:e.plan.value!.document}])).toBe(true);
 const imported=e.selected.value;
 expect(new Set([original,duplicate,imported]).size).toBe(3);
 expect([original,duplicate,imported].every(id=>/^[a-f0-9]{32}$/.test(id))).toBe(true);
 expect(await e.save()).toBe(true);
 expect(persisted.plans.map(p=>p.name)).toEqual(['Shared','Shared','Shared 2']);
 const untouched=JSON.parse(JSON.stringify(persisted.plans.filter(p=>p.id!==duplicate)));
 e.choose(duplicate);e.edit(e.page.value!.widgets[0]);e.draft.value!.title='Copy only';
 expect(await e.save('current')).toBe(true);
 expect(persisted.plans.filter(p=>p.id!==duplicate)).toEqual(untouched);
 expect(persisted.plans.find(p=>p.id===duplicate)!.document.pages[0].widgets[0].title).toBe('Copy only');
 await e.load();expect(e.library.value.plans.map(p=>p.id)).toEqual([original,duplicate,imported]);
});

it('does not reuse an imported phone identity or an identity supplied in a file wrapper',async()=>{
 const e=useHubEditor();await e.load();e.addPlan('Shared');const original=e.selected.value;
 const source={id:original,name:'Shared',document:JSON.parse(JSON.stringify(e.plan.value!.document))};
 expect(e.importPlans([source,source])).toBe(true);
 expect(e.library.value.plans.map(p=>p.name)).toEqual(['Shared','Shared 2','Shared 3']);
 expect(new Set(e.library.value.plans.map(p=>p.id)).size).toBe(3);
 const before=JSON.stringify(e.library.value);
 const random=vi.spyOn(crypto,'getRandomValues').mockImplementation(((bytes:Uint8Array)=>{bytes.set(Buffer.from(original,'hex'));return bytes;}) as typeof crypto.getRandomValues);
 try{expect(e.importPlans([source])).toBe(false);expect(JSON.stringify(e.library.value)).toBe(before);}finally{random.mockRestore();}
});
