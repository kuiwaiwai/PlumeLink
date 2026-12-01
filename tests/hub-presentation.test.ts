import {worldClockCities,clockZoneLabel,clockPresentation,dialTime} from '../shared/hub/presentation';
import { afterEach, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import { defaultHub, newWidget, normalizeHub, parseHub } from "../shared/hub/model";
import { defaultWidgetOptions, widgetOptions } from "../shared/hub/options";
import { clockReading, metricReading } from "../shared/hub/presentation";
import { useHubRuntime } from "../apps/mobile/hub/runtime";
import { useHub } from "../apps/mobile/hub/useHub";
import type { AndroidBridge } from "../apps/mobile/native/bridge";
import type { NativeActions } from "../apps/mobile/native/actions";
afterEach(()=>vi.useRealTimers());
it("fills both default orientations without changing saved layouts",()=>{
 const doc=defaultHub();for(const layout of [doc.pages[0].portrait,doc.pages[0].landscape])expect(layout.reduce((n,p)=>n+Number(p.size[0])*Number(p.size[2]),0)).toBe(32);
 expect(widgetOptions(doc.pages[0].widgets[0]).variant).toBe("clock-editorial");expect(defaultWidgetOptions.cornerRadius).toBe(20);
});
it("round trips independent appearance and guarded activation",()=>{
 const doc=defaultHub();doc.pages[0].widgets=[{...newWidget("action","Careful action"),size:"2x2",tone:"rose",options:{activation:"hold",surface:"outline",showIcon:true,subtitle:"Open the selected application"}}];
 const fitted=normalizeHub(doc,true)!;expect(parseHub(JSON.stringify(fitted))).toEqual(fitted);
 expect(parseHub(JSON.stringify(fitted).replace('"hold"','"repeat"'))).toBeNull();
});
it("scales storage and network units without hiding small values",()=>{
 const widget={...newWidget("metric","Data"),metric:"memoryUsed" as const,decimals:1 as const};
 expect(metricReading(widget,1024,"en")).toMatchObject({value:"1.0",unit:"KiB"});
 widget.options={unitSystem:"decimal"};expect(metricReading(widget,1000,"en")).toMatchObject({value:"1.0",unit:"kB"});
 const network={...widget,metric:"networkIn" as const,options:{networkUnit:"bits" as const}};
 expect(metricReading(network,125000,"en")).toMatchObject({value:"1.0",unit:"Mbit/s"});
 expect(metricReading(network,null,"en")).toMatchObject({value:"—",unit:""});expect(metricReading(network,0,"en").value).toBe("0.0");
});
it("keeps time zones, date and day period separate in all three languages",()=>{
 const clock={...newWidget("clock","Time"),clockFormat:"dateTime" as const,options:{timeZone:"UTC" as const,hourCycle:"12" as const,showWeekday:true}};
 for(const locale of ["en","zh-CN","zh-TW"]){const reading=clockReading(clock,Date.parse("2026-11-26T13:05:06Z"),locale);expect(reading.value).toContain("01:05");expect(reading.unit).not.toBe("");expect(reading.secondary).not.toBe("");expect(reading.unitBefore).toBe(locale!=="en");}
 expect(clockReading({...clock,options:{hourCycle:"24",timeZone:"UTC"}},Date.parse("2026-11-26T00:05:06Z"),"en").value).toBe("00:05");
 clock.options={...clock.options,hourCycle:"24" as never,timeZone:"Asia/Shanghai" as never};expect(clockReading(clock,Date.parse("2026-11-26T13:05:06Z"),"en")).toMatchObject({value:"21:05",unit:""});
});
it("updates a minute-only offline clock once per minute",async()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date("2026-11-26T13:05:00Z"));const scope=effectScope(),active=ref(false),visible=ref(true),page=ref(defaultHub().pages[0]);page.value.widgets=[newWidget("clock","Time")];
 const runtime=scope.run(()=>useHubRuntime({api:vi.fn(),send:vi.fn()},active,page,()=>false,visible))!;const start=runtime.clock.value;await vi.advanceTimersByTimeAsync(59000);expect(runtime.clock.value).toBe(start);await vi.advanceTimersByTimeAsync(1000);expect(runtime.clock.value).toBe(start+60000);scope.stop();
});
it("reports sequence progress and cancels the remaining volume steps",async()=>{
 vi.useFakeTimers();const scope=effectScope(),active=ref(true),page=ref(defaultHub().pages[0]);page.value.widgets=[];const send=vi.fn(async()=>{}),runtime=scope.run(()=>useHubRuntime({api:vi.fn(),send},active,page,()=>true))!;
 const action=newWidget("action","Volume");action.steps=Array.from({length:5},()=>({command:{type:"volume" as const,action:"up" as const},delay:100}));const result=runtime.execute(action).catch(e=>e);expect(runtime.progress.value).toBe(1);await vi.advanceTimersByTimeAsync(110);expect(send).toHaveBeenCalledTimes(1);expect(runtime.progress.value).toBe(2);runtime.cancel();await vi.advanceTimersByTimeAsync(600);expect(await result).toBeInstanceOf(Error);expect(send).toHaveBeenCalledTimes(1);expect(runtime.progress.value).toBe(0);scope.stop();
});
it("applies volume step count through the widget and keeps mute single",async()=>{
 const document=defaultHub();document.pages[0].widgets=[{...newWidget("volume","Volume"),options:{volumeSteps:5}}];const fitted=normalizeHub(document,true)!;
 const library={version:1,revision:1,plans:[{id:"1111111111111111",name:"Volume",document:fitted}]},scope=effectScope(),send=vi.fn(async(_command:import("../shared/protocol").Command)=>{});
 vi.stubGlobal("window",new EventTarget());const bridge={getHubEnabled:()=>true,isHubLandscape:()=>true,getHubCatalog:()=>JSON.stringify({library,selected:library.plans[0].id,migrated:true}),saveHubCatalog:()=>true} as unknown as AndroidBridge;
 const hub=scope.run(()=>useHub(bridge,{apiBytes:vi.fn(),api:vi.fn(async()=>new Response(null,{status:304})),send},{managing:ref(false),finish:vi.fn(),visible:ref(true),foreground:ref(true),online:ref(true),monitorAllowed:ref(true),allowed:()=>true,latency:()=>null,open:vi.fn(),close:vi.fn(),notice:vi.fn()}))!;
 try{const actions:NativeActions=new Map();const tiles=hub.render(actions).controls[0].children!;actions.get(tiles[0].children![2].id)!(null);await vi.waitFor(()=>{expect(send).toHaveBeenCalledTimes(5);expect(hub.runtime.busy.value).toBe(false);});expect(send).toHaveBeenCalledTimes(5);expect(send.mock.calls.every(([command])=>(command as {action:string}).action==="up")).toBe(true);hub.render(actions);actions.get(tiles[0].children![1].id)!(null);await vi.waitFor(()=>{expect(send).toHaveBeenCalledTimes(6);expect(hub.runtime.busy.value).toBe(false);});}finally{scope.stop();vi.unstubAllGlobals();}
});
it("cancels a waiting step immediately and clears its timer",async()=>{
 vi.useFakeTimers();const scope=effectScope(),active=ref(true),page=ref(defaultHub().pages[0]);page.value.widgets=[];const send=vi.fn(async()=>{}),runtime=scope.run(()=>useHubRuntime({api:vi.fn(),send},active,page,()=>true))!;
 const action=newWidget("action","Wait");action.steps=[{command:{type:"desktop"},delay:1000}];const result=runtime.execute(action).catch(e=>e);expect(vi.getTimerCount()).toBe(1);runtime.cancel();expect(await result).toMatchObject({message:"cancelled"});expect(runtime.busy.value).toBe(false);expect(vi.getTimerCount()).toBe(0);expect(send).not.toHaveBeenCalled();scope.stop();
});
it("waits for in-flight acknowledgment after cancellation and never sends another step",async()=>{
 const scope=effectScope(),active=ref(true),page=ref(defaultHub().pages[0]);page.value.widgets=[];let acknowledge!:()=>void;const send=vi.fn(()=>new Promise<void>(resolve=>acknowledge=resolve)),runtime=scope.run(()=>useHubRuntime({api:vi.fn(),send},active,page,()=>true))!;
 const action=newWidget("action","Sequence");action.steps=[{command:{type:"desktop"},delay:0},{command:{type:"taskview"},delay:1000}];const result=runtime.execute(action).catch(e=>e);runtime.cancel();expect(runtime.busy.value).toBe(true);await runtime.execute(action);expect(send).toHaveBeenCalledTimes(1);acknowledge();expect(await result).toMatchObject({message:"cancelled"});expect(runtime.busy.value).toBe(false);expect(send).toHaveBeenCalledTimes(1);scope.stop();
});
it("clears pending action waits when the scope is disposed",async()=>{
 vi.useFakeTimers();const scope=effectScope(),active=ref(true),page=ref(defaultHub().pages[0]);page.value.widgets=[];const send=vi.fn(),runtime=scope.run(()=>useHubRuntime({api:vi.fn(),send},active,page,()=>true))!;const action=newWidget("action","Wait");action.steps=[{command:{type:"desktop"},delay:1000}];const result=runtime.execute(action).catch(e=>e);scope.stop();expect(await result).toMatchObject({message:"cancelled"});expect(vi.getTimerCount()).toBe(0);expect(send).not.toHaveBeenCalled();
});
it("suppresses repeated activation and late completion after leaving the dashboard",async()=>{
 vi.useFakeTimers();const document=defaultHub(),action=newWidget("action","Only once");action.steps=[{command:{type:"text",text:"Once"},delay:0}];document.pages[0].widgets=[action];const fitted=normalizeHub(document,true)!;
 const library={version:1,revision:1,plans:[{id:"1111111111111111",name:"Actions",document:fitted}]},scope=effectScope();let fail!:(error:Error)=>void;
 const send=vi.fn(()=>new Promise<void>((_resolve,reject)=>fail=reject)),notice=vi.fn();vi.stubGlobal("window",new EventTarget());
 const bridge={getHubEnabled:()=>true,isHubLandscape:()=>true,getHubCatalog:()=>JSON.stringify({library,selected:library.plans[0].id,migrated:true}),saveHubCatalog:()=>true} as unknown as AndroidBridge;
 try{
  const hub=scope.run(()=>useHub(bridge,{apiBytes:vi.fn(),api:vi.fn(async()=>Response.json(library)),send},{managing:ref(false),finish:vi.fn(),visible:ref(true),foreground:ref(true),online:ref(true),monitorAllowed:ref(true),allowed:()=>true,latency:()=>null,open:vi.fn(),close:vi.fn(),notice}))!;
  const actions:NativeActions=new Map(),id=hub.render(actions).controls[0].children![0].actionId!;actions.get(id)!(null);actions.get(id)!(null);await Promise.resolve();await Promise.resolve();expect(send).toHaveBeenCalledTimes(1);expect(hub.runtime.busy.value).toBe(true);
  scope.stop();fail(new Error("Disconnected"));await Promise.resolve();await Promise.resolve();await Promise.resolve();expect(notice).not.toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
 }finally{scope.stop();vi.unstubAllGlobals();}
});
it("keeps custom captions beside monitoring and clock details",()=>{
 const document=defaultHub(),metric={...newWidget("metric","Monitor"),size:"2x2" as const,options:{subtitle:"Monitor caption"}},clock={...newWidget("clock","Time"),clockFormat:"dateTime" as const,options:{subtitle:"Clock caption",timeZone:"UTC" as const}};document.pages[0].widgets=[metric,clock];const fitted=normalizeHub(document,true)!;
 const library={version:1,revision:1,plans:[{id:"1111111111111111",name:"Captions",document:fitted}]},scope=effectScope();vi.stubGlobal("window",new EventTarget());
 const bridge={getHubEnabled:()=>true,isHubLandscape:()=>true,getHubCatalog:()=>JSON.stringify({library,selected:library.plans[0].id,migrated:true}),saveHubCatalog:()=>true} as unknown as AndroidBridge;
 try{const hub=scope.run(()=>useHub(bridge,{apiBytes:vi.fn(),api:vi.fn(),send:vi.fn()},{managing:ref(false),finish:vi.fn(),visible:ref(true),foreground:ref(true),online:ref(false),monitorAllowed:ref(false),allowed:()=>false,latency:()=>null,open:vi.fn(),close:vi.fn(),notice:vi.fn()}))!;const tiles=hub.render(new Map()).controls[0].children!;expect(tiles[0].secondary).toBe("Monitor caption");expect(tiles[1].secondary).toMatch(/.+\nClock caption$/);}finally{scope.stop();vi.unstubAllGlobals();}
});

it('uses the Android hour cycle for both clocks in a world clock widget',()=>{
 const document=defaultHub(),clock=newWidget('clock','World','clock-world');clock.options={...clock.options,hourCycle:'system',timeZone:'UTC',secondTimeZone:'Asia/Tokyo'};document.mode='auto';document.pages[0].widgets=[clock];const fitted=normalizeHub(document,true)!;
 const library={version:1,revision:1,plans:[{id:'1111111111111111',name:'World',document:fitted}]},scope=effectScope();vi.stubGlobal('window',new EventTarget());
 const bridge={getHubEnabled:()=>true,isHubLandscape:()=>false,getClockHourCycle:()=> '12',getHubCatalog:()=>JSON.stringify({library,selected:library.plans[0].id,migrated:true}),saveHubCatalog:()=>true} as unknown as AndroidBridge;
 try{const hub=scope.run(()=>useHub(bridge,{apiBytes:vi.fn(),api:vi.fn(),send:vi.fn()},{managing:ref(false),finish:vi.fn(),visible:ref(true),foreground:ref(true),online:ref(false),monitorAllowed:ref(false),allowed:()=>false,latency:()=>null,open:vi.fn(),close:vi.fn(),notice:vi.fn()}))!;const tile=hub.render(new Map()).controls[0].children![0];expect(tile.unit).not.toBe('');expect(tile.fields![0].unit).not.toBe('');expect(typeof tile.fields![0].unitBefore).toBe('boolean');}finally{scope.stop();vi.unstubAllGlobals();}
});

it('keeps both city times, seconds and local day offsets across midnight, year boundaries and daylight saving',()=>{
 const widget=newWidget('clock','World','clock-world');widget.clockFormat='seconds';widget.options={...widget.options,timeZone:'Asia/Tokyo',secondTimeZone:'America/New_York',hourCycle:'24'};
 const cities=(at:string,locale='en')=>{const instant=Date.parse(at);return worldClockCities(widget,instant,locale,clockReading(widget,instant,locale));};
 expect(cities('2026-01-01T01:05:09Z')).toMatchObject([{label:'Tokyo',value:'10:05:09'},{label:'New York',value:'20:05:09',secondary:'yesterday'}]);
 expect(cities('2026-03-08T06:59:59Z')[1].value).toBe('01:59:59');
 expect(cities('2026-03-08T07:00:00Z')[1].value).toBe('03:00:00');
 expect(cities('2026-11-01T05:30:00Z')[1].value).toBe(cities('2026-11-01T06:30:00Z')[1].value);
 widget.options={...widget.options,timeZone:'America/Los_Angeles',secondTimeZone:'Asia/Tokyo',secondCity:'Studio'};
 expect(cities('2026-12-31T19:30:00Z')[1]).toMatchObject({label:'Studio',secondary:'tomorrow'});
 expect(cities('2026-12-31T19:30:00Z','zh-TW')[0].label).toBe('洛杉磯');
 expect(clockZoneLabel('Asia/Tokyo','zh-CN')).toBe('东京');
 widget.clockFormat='date';
 expect(cities('2026-12-31T19:30:00Z')[1]).toMatchObject({secondary:'',value:expect.stringContaining('2027')});
});

it('uses the current device zone for both city dates and the dial at the same instant',()=>{
 const widget=newWidget('clock','World','clock-world');
 widget.clockFormat='seconds';widget.options={...widget.options,timeZone:'local',secondTimeZone:'America/New_York',hourCycle:'24',clockShowDate:false};
 const now=Date.parse('2026-01-01T00:15:07Z');
 for(const locale of ['en','zh-CN','zh-TW']){
   const primary=clockPresentation(widget,now,locale,'Asia/Kolkata');
   expect(primary).toMatchObject({value:'05:45:07',secondary:''});
   const cities=worldClockCities(widget,now,locale,primary,'Asia/Kolkata');
   expect(cities[1].value).toBe('19:15:07');
   expect(cities[1].secondary).toBe(new Intl.RelativeTimeFormat(locale,{numeric:'auto'}).format(-1,'day'));
   const moved=clockPresentation(widget,now,locale,'America/New_York');
   expect(moved.value).toBe('19:15:07');
   expect(worldClockCities(widget,now,locale,moved,'America/New_York')[1].secondary).toBe('');
 }
 expect(dialTime(now,'local','Asia/Kolkata')).toEqual({hour:5,minute:45,second:7});
 expect(dialTime(now,'UTC','Asia/Kolkata')).toEqual({hour:0,minute:15,second:7});
});
