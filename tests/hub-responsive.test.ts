import {automaticHub as defaultHub} from './hub-legacy-fixture';
import { expect, it } from "vitest";
import { area, portraitGrid, hubGrid, rotateWidgets, supportedSizes, validGrid, type WidgetSize } from "../apps/mobile/hub/grid";
import legacyCases from "../shared/hub/cases.json";
import {newWidget as legacyWidget} from "./hub-legacy-fixture";
import { hubId, newWidget, normalizeHub, parseHub, viewHub } from "../apps/mobile/hub/model";

it("matches the five-component portrait and landscape reference layouts exactly",()=>{
  const source=([
    ["Square","2x2",0,0],["Orange","1x2",2,0],["Peach","1x2",0,2],
    ["Green","2x1",1,2],["Gold","2x1",1,3],
  ] as const).map(([title,size,x,y])=>({...newWidget("metric",title),size,x,y}));
  const landscape=rotateWidgets(source,hubGrid)!;
  expect(landscape.map(w=>[w.title,w.size,w.x,w.y])).toEqual([
    ["Square","2x2",0,2],["Orange","2x1",0,1],["Peach","2x1",2,3],
    ["Green","1x2",2,1],["Gold","1x2",3,1],
  ]);
  expect(rotateWidgets(landscape,portraitGrid)).toEqual(source);
  const document=defaultHub();document.pages[0].widgets=source;
  const saved=normalizeHub(document,false)!;
  expect(saved.pages[0].widgets).toEqual(landscape);
  expect(viewHub(saved,false).pages[0].widgets).toEqual(source);
  expect(parseHub(JSON.stringify(saved))).toEqual(saved);
});
it("rotates a tall volume controller without changing other widgets",()=>{const source=[{...newWidget('volume','Volume','volume-column'),x:0,y:0},{...newWidget('metric','CPU'),size:'2x2' as const,x:2,y:0}];expect(validGrid(source,portraitGrid)).toBe(true);const result=rotateWidgets(source,hubGrid)!;expect(validGrid(result)).toBe(true);expect(result[0].size).toBe('4x2');expect(rotateWidgets(result,portraitGrid)).toEqual(source);});
it("converts a previous layout cache to quarter-turn placement",()=>{const data=structuredClone(legacyCases.find(c=>c.valid)!.document);data.version=3;const pages=data.pages.map(({landscape:_land,...page})=>page);const imported=parseHub(JSON.stringify({version:3,pages}))!;expect(imported.version).toBe(8);expect(imported.pages[0].portrait).toEqual(rotateWidgets(imported.pages[0].widgets,portraitGrid)!.map(({id,size,x,y})=>({id,size,x,y})));});
it.each(["1x2","2x1","2x2","2x3","3x2"] as WidgetSize[])("adapts %s without changing occupied area or widget contents",size=>{
  const document=defaultHub();document.pages[0].widgets=[{...newWidget("metric","CPU"),size}];
  const fitted=normalizeHub(document,true)!;expect(fitted).not.toBeNull();
  expect(validGrid(fitted.pages[0].widgets)).toBe(true);
  expect(validGrid(fitted.pages[0].portrait,portraitGrid)).toBe(true);
  expect(area(fitted.pages[0].portrait[0].size)).toBe(area(size));
  expect(viewHub(fitted,false).pages[0].widgets[0].title).toBe("CPU");
  expect(parseHub(JSON.stringify(fitted))).toEqual(fitted);
});
it("keeps paired positions stable across repeated rotation and saves",()=>{
  let saved=defaultHub();saved.pages[0].widgets=saved.pages[0].widgets.map(w=>({...w,size:"2x2"}));saved=normalizeHub(saved,true)!;const original=JSON.stringify(saved);
  for(let i=0;i<100;i++)saved=normalizeHub(viewHub(saved,i%2===0),i%2===0,saved)!;
  expect(JSON.stringify(saved)).toBe(original);
  const portrait=viewHub(saved,false);portrait.pages[0].widgets[0].x=0;
  const edited=normalizeHub(portrait,false,saved)!;
  expect(edited.pages[0].widgets).not.toEqual(saved.pages[0].widgets);
  expect(edited.pages[0].widgets).toEqual(rotateWidgets(viewHub(edited,false).pages[0].widgets,hubGrid));
  expect(edited.pages[0].portrait[0].x).toBe(0);
});
it("keeps controls above the minimum area and rejects overfilled pages",()=>{expect(supportedSizes('media')).not.toContain('1x1');expect(supportedSizes('volume')).toContain('1x4');const source=defaultHub();source.pages[0].widgets=Array.from({length:5},()=>newWidget('media','Media'));const before=JSON.stringify(source);expect(normalizeHub(source,true)).toBeNull();expect(JSON.stringify(source)).toBe(before);source.pages[0].widgets=source.pages[0].widgets.slice(0,4);expect(normalizeHub(source,true)).not.toBeNull();});
it("migrates a full landscape control page without losing components",()=>{
  const widgets=Array.from({length:6},(_,i)=>({...legacyWidget("media","Media "+i),x:i%2*2,y:Math.floor(i/2)}));
  const value=parseHub(JSON.stringify({version:2,pages:[{id:hubId(),title:"Media",interval:2,widgets}]}))!;
  expect(value.pages).toHaveLength(2);expect(value.pages.flatMap(p=>p.widgets.map(w=>w.id))).toEqual(widgets.map(w=>w.id));
  expect(value.pages.every(p=>validGrid(p.portrait,portraitGrid))).toBe(true);
});
it("rejects missing, duplicate or mismatched portrait placements",()=>{
  const value=defaultHub();value.pages[0].portrait.pop();expect(parseHub(JSON.stringify(value))).toBeNull();
  const duplicate=defaultHub();duplicate.pages[0].portrait[1].id=duplicate.pages[0].portrait[0].id;expect(parseHub(JSON.stringify(duplicate))).toBeNull();
  const resized=defaultHub();resized.pages[0].portrait[0].size="2x1";expect(parseHub(JSON.stringify(resized))).toBeNull();
});
