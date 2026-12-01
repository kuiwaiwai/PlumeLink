import {beforeEach,expect,it,vi} from 'vitest';
import {independentComponents} from '../shared/hub/independent-components';
import {defaultHub,parseHub,viewHub,newWidget} from '../shared/hub/model';
import {useHubEditor} from '../apps/desktop-ui/composables/useHubEditor';
import {restyleWidget} from '../shared/hub/styles';
import {invoke} from '@tauri-apps/api/core';
import type {HubLibrary} from '../shared/hub/library';
vi.mock('@tauri-apps/api/core',()=>({invoke:vi.fn()}));
let stored:HubLibrary;
beforeEach(()=>{stored={version:1,revision:0,plans:[]};vi.mocked(invoke).mockReset();vi.mocked(invoke).mockImplementation(async(_command,args)=>{const a=args as {action:string;revision:number;plans:HubLibrary['plans']};if(a.action==='save'){stored={version:1,revision:stored.revision+1,plans:structuredClone(a.plans)};}return structuredClone(stored) as never;});});
it('converts linked layouts deterministically without altering either visible orientation',()=>{
 const old=defaultHub(),before=JSON.stringify(old),doc=independentComponents(old)!;
 expect(doc.mode).toBe('separate');expect(independentComponents(old)).toEqual(doc);expect(independentComponents(doc)).toEqual(doc);
 for(const wide of [false,true])expect(viewHub(doc,wide).pages.map(p=>p.widgets.map(({id,...widget})=>widget))).toEqual(viewHub(old,wide).pages.map(p=>p.widgets.map(({id,...widget})=>widget)));
 for(const page of doc.pages)expect(page.portrait.some(p=>page.landscape.some(l=>l.id===p.id))).toBe(false);
 expect(JSON.stringify(old)).toBe(before);expect(parseHub(JSON.stringify(doc))).toEqual(doc);
});
it('keeps styles, text, actions and removals independent through undo and save/reload',async()=>{
 const e=useHubEditor({independentOrientations:true});await e.load();expect(e.addPlan()).toBe(true);
 expect(e.mode('auto')).toBe(false);expect(e.plan.value!.document.mode).toBe('separate');
 const snapshot=()=>JSON.stringify(viewHub(e.plan.value!.document,true).pages.map(page=>page.widgets));
 const landscape=snapshot();const widget=e.page.value!.widgets.find(w=>w.kind==='media')!;
 e.edit(widget);e.draft.value=restyleWidget(e.draft.value!,'media-focus');e.draft.value!.title='Portrait only';e.draft.value!.text='Independent content';e.draft.value!.options={...e.draft.value!.options,accentColor:'#123456'};expect(e.applyWidget()).toBe(true);
 expect(snapshot()).toBe(landscape);e.undo();expect(e.page.value!.widgets.find(w=>w.id===widget.id)!.title).toBe(widget.title);e.redo();
 expect(await e.save()).toBe(true);await e.load();expect(snapshot()).toBe(landscape);
 e.orient(false);e.edit(e.page.value!.widgets.find(w=>w.id===widget.id)!);e.removeWidget();expect(snapshot()).toBe(landscape);
});
it('copies from the opposite orientation as a new independent component',async()=>{
 const e=useHubEditor({independentOrientations:true});await e.load();e.addPlan();
 const portrait=e.page.value!.widgets[0];e.addPage();const sourcePage=e.page.value!.id;e.addWidget('clock','Portrait clock');const original=e.draft.value!;
 e.orient(true);expect(e.page.value!.id).toBe(sourcePage);expect(e.page.value!.widgets).toHaveLength(0);expect(e.includeWidget(original.id)).toBe(true);
 expect(e.draft.value!.id).not.toBe(original.id);e.draft.value!.title='Landscape clock';expect(e.applyWidget()).toBe(true);
 e.orient(false);expect(e.page.value!.widgets[0].title).toBe('Portrait clock');expect(e.page.value!.widgets[0].id).toBe(original.id);expect(portrait.id).not.toBe(original.id);
});
it('keeps board appearance, palette unification and reset scoped to the selected orientation',async()=>{
 const e=useHubEditor({independentOrientations:true});await e.load();e.addPlan();
 const before=JSON.parse(JSON.stringify(viewHub(e.plan.value!.document,true))) as ReturnType<typeof viewHub>;
 expect(e.appearance({preset:'paper',density:'compact',canvasColor:'#ffffff',accentColor:'#aa11bb',textColor:'#123456',mutedColor:'#789abc',gap:12,cornerRadius:32,fontFamily:'serif'})).toBe(true);
 expect(viewHub(e.plan.value!.document,true)).toEqual({...before,appearances:e.plan.value!.document.appearances});
 expect(e.unifyColors()).toBe(true);expect(viewHub(e.plan.value!.document,true).pages.map(p=>p.widgets)).toEqual(before.pages.map(p=>p.widgets));
 expect(await e.save()).toBe(true);await e.load();expect(e.view.value!.appearance?.preset).toBe('paper');
 e.orient(true);expect(e.view.value!.appearance?.preset).toBe('night');expect(e.appearance(undefined)).toBe(true);
 e.orient(false);expect(e.view.value!.appearance?.textColor).toBe('#123456');e.orient(true);expect(e.view.value!.appearance).toBeUndefined();
 e.undo();expect(e.view.value!.appearance?.preset).toBe('night');expect(await e.save()).toBe(true);
});
it('keeps nested shortcut actions independent after configuring either orientation',async()=>{
 const e=useHubEditor({independentOrientations:true});await e.load();e.addPlan();
 const before=JSON.parse(JSON.stringify(viewHub(e.plan.value!.document,true).pages[0].widgets.find(w=>w.kind==='action')!));
 e.edit(e.page.value!.widgets.find(w=>w.kind==='action')!);e.draft.value!.steps=[{command:{type:'text',text:'Portrait only'},delay:0}];
 e.draft.value!.options!.actionKeys![0].title='Portrait shortcut';e.draft.value!.options!.actionKeys![0].steps=[{command:{type:'desktop'},delay:0}];
 expect(e.applyWidget()).toBe(true);expect(await e.save()).toBe(true);e.orient(true);expect(e.page.value!.widgets.find(w=>w.kind==='action')).toEqual(before);
});
it('preserves a legacy full 128-widget layout while splitting the two orientations',()=>{
 const doc=defaultHub();doc.pages=Array.from({length:4},(_,p)=>{
  const widgets=Array.from({length:32},(_,i)=>({...newWidget('metric','Meter'),'size':'1x1' as const,x:i%8,y:Math.floor(i/8)}));
  return {...doc.pages[0],id:(p+1).toString(16).padStart(16,'0'),widgets,landscape:widgets.map(w=>({id:w.id,size:w.size,x:w.x,y:w.y})),portrait:widgets.map((w,i)=>({id:w.id,size:w.size,x:i%4,y:Math.floor(i/4)}))};
 });
 const converted=independentComponents(doc)!;expect(converted).not.toBeNull();expect(converted.pages.flatMap(p=>p.widgets)).toHaveLength(256);
});
