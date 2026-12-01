import {automaticHub as defaultHub} from './hub-legacy-fixture';
import legacyCases from "../shared/hub/cases.json";
import { expect, it } from "vitest";
import { newWidget, normalizeHub, parseHub, setHubMode, viewHub } from "../apps/mobile/hub/model";

const separate=()=>{const source=defaultHub();source.pages[0].widgets=[newWidget("metric","CPU"),newWidget("metric","Memory")].map(w=>({...w,size:"2x2"}));return setHubMode(normalizeHub(source,true)!,"separate",false)!;};
it("migrates an existing automatic layout to the finer grid",()=>{const source=legacyCases.find(c=>c.valid)!.document;const result=parseHub(JSON.stringify(source))!;expect(result.version).toBe(8);expect(result.pages[0].widgets.map(w=>w.title)).toEqual(source.pages[0].widgets.map(w=>w.title));expect(parseHub(JSON.stringify(result))).toEqual(result);});
it("starts separate layouts with the existing components and positions",()=>{
  const source=defaultHub(),result=setHubMode(source,"separate",false)!;
  expect(result.mode).toBe("separate");expect(result.pages).toEqual(source.pages);
  expect(parseHub(JSON.stringify(result))).toEqual(result);
});
it("changes a portrait size without changing the landscape layout",()=>{
  const source=separate(),view=viewHub(source,false);view.pages[0].widgets[0].size="3x2";
  const saved=normalizeHub(view,false,source)!;expect(saved).not.toBeNull();
  expect(saved.pages[0].landscape).toEqual(source.pages[0].landscape);
  expect(saved.pages[0].portrait[0].size).toBe("3x2");
  expect(parseHub(JSON.stringify(saved))).toEqual(saved);
});
it("removes from one orientation and restores the same shared component",()=>{
  const source=separate(),id=source.pages[0].widgets[0].id,view=viewHub(source,false);
  view.pages[0].widgets=view.pages[0].widgets.filter(w=>w.id!==id);
  const hidden=normalizeHub(view,false,source)!;expect(hidden.pages[0].widgets).toHaveLength(2);
  expect(viewHub(hidden,false).pages[0].widgets).toHaveLength(1);expect(viewHub(hidden,true).pages[0].widgets).toHaveLength(2);
  const restored=viewHub(hidden,false);restored.pages[0].widgets.push({...source.pages[0].widgets[0],title:"Shared name"});
  const saved=normalizeHub(restored,false,hidden)!;
  expect(viewHub(saved,true).pages[0].widgets.find(w=>w.id===id)?.title).toBe("Shared name");
  expect(saved.pages[0].landscape).toEqual(source.pages[0].landscape);
});
it("adds a component only to the edited orientation and deletes it when neither uses it",()=>{
  const source=separate(),view=viewHub(source,false),widget={...newWidget("action","Portrait only"),size:"1x2" as const};
  view.pages[0].widgets.push(widget);const added=normalizeHub(view,false,source)!;
  expect(added.pages[0].widgets).toHaveLength(3);expect(viewHub(added,true).pages[0].widgets).toHaveLength(2);
  expect(viewHub(added,false).pages[0].widgets).toHaveLength(3);
  const removed=viewHub(added,false);removed.pages[0].widgets=removed.pages[0].widgets.filter(w=>w.id!==widget.id);
  expect(normalizeHub(removed,false,added)!.pages[0].widgets).toHaveLength(2);
});
it("keeps separate layouts when automatic mode is used and restores shared property changes",()=>{
  let source=separate();const portrait=viewHub(source,false);portrait.pages[0].widgets[0].size="3x2";
  source=normalizeHub(portrait,false,source)!;const layouts=source.pages.map(p=>[p.portrait,p.landscape]);
  let auto=setHubMode(source,"auto",false)!;expect(auto.mode).toBe("auto");expect(auto.backup?.pages).toEqual(source.pages);
  const edited=viewHub(auto,true);edited.pages[0].widgets[0].title="Updated";auto=normalizeHub(edited,true,auto)!;
  const restored=setHubMode(auto,"separate",true)!;
  expect(restored.pages.map(p=>[p.portrait,p.landscape])).toEqual(layouts);
  expect(restored.pages[0].widgets[0].title).toBe("Updated");expect(restored.backup).toBeUndefined();
  expect(parseHub(JSON.stringify(auto))).toEqual(auto);
});
it("preserves widgets added in automatic mode when restoring a separate layout with room",()=>{
  let source=separate();const portrait=viewHub(source,false);portrait.pages[0].widgets[0].size="3x2";source=normalizeHub(portrait,false,source)!;
  const auto=setHubMode(source,"auto",false)!,view=viewHub(auto,true),widget=newWidget("action","New action");
  view.pages[0].widgets.push(widget);const edited=normalizeHub(view,true,auto)!;expect(edited).not.toBeNull();
  const restored=setHubMode(edited,"separate",true)!;expect(restored.pages).toHaveLength(1);
  expect(restored.pages.flatMap(p=>p.widgets.map(w=>w.id))).toContain(widget.id);
  expect(parseHub(JSON.stringify(restored))).toEqual(restored);
});
it("keeps every legal rectangle during automatic conversion and rejects overflow",()=>{const source=separate(),view=viewHub(source,true);view.pages[0].widgets=[{...newWidget('media','Media'),size:'8x4'}];const saved=normalizeHub(view,true,source)!;expect(saved).not.toBeNull();expect(setHubMode(saved,'auto',true)).not.toBeNull();const before=JSON.stringify(saved);view.pages[0].widgets.push(newWidget('media','Too much'));expect(normalizeHub(view,true,saved)).toBeNull();expect(JSON.stringify(saved)).toBe(before);});
it("rejects orphaned components, duplicate placements and unsafe archived actions",()=>{
  const source=separate();source.pages[0].portrait=[];source.pages[0].landscape=[];expect(parseHub(JSON.stringify(source))).toBeNull();
  const duplicate=separate();duplicate.pages[0].portrait[1].id=duplicate.pages[0].portrait[0].id;expect(parseHub(JSON.stringify(duplicate))).toBeNull();
  const archived=setHubMode(separate(),"auto",true)!;archived.backup!.pages[0].widgets[0].steps=[{command:{type:"shutdown",action:"shutdown"} as never,delay:0}];expect(parseHub(JSON.stringify(archived))).toBeNull();
});

it("restores a hidden full landscape and places overflow together with a unique title",()=>{
  const source=separate(),page=source.pages[0],full={...newWidget('media','Landscape only'),size:'8x4' as const};
  page.title='Board';page.widgets=[full];page.landscape=[{id:full.id,size:full.size,x:0,y:0}];page.portrait=[];
  const auto=setHubMode(source,'auto',false)!,view=viewHub(auto,false);
  const added=[newWidget('metric','A'),newWidget('metric','B')];
  view.pages[0].widgets=added;
  const current=normalizeHub(view,false,auto)!,restored=setHubMode(current,'separate',false)!;
  expect(restored.pages.map(p=>p.title)).toEqual(['Board','Board (2)']);
  expect(restored.pages[0].landscape).toEqual(page.landscape);
  expect(restored.pages[1].widgets.map(w=>w.id)).toEqual(added.map(w=>w.id));
  expect(parseHub(JSON.stringify(restored))).toEqual(restored);
});
