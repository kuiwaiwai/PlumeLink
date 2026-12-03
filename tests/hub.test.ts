import { afterEach, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { defaultHub, newWidget, parseHub, hubId, safeMetric, normalizeHub } from "../apps/mobile/hub/model";
import { useHubRuntime } from "../apps/mobile/hub/runtime";
import { placeWidgets } from "../apps/mobile/hub/grid";
import type { Command } from "../shared/protocol";

afterEach(() => {vi.useRealTimers();vi.unstubAllGlobals();});
it("round trips all component types and layout details", () => {
  const value=defaultHub();value.pages=[...new Set(["metric","action","clock","text","media","volume"] as const)].map(kind=>({...defaultHub().pages[0],widgets:[newWidget(kind,kind)]}));
  const fitted=normalizeHub(value,true)!;expect(fitted).not.toBeNull();expect(parseHub(JSON.stringify(fitted))).toEqual(fitted);
});
it.each(["buttonstate","release","shutdown","motion","list-windows","switch-to-window"])("rejects imported unsafe lifecycle command %s", type => {
  const value=defaultHub();value.pages[0].widgets=[{...newWidget("action","Action"),steps:[{command:{type} as Command,delay:0}]}];
  expect(parseHub(JSON.stringify(value))).toBeNull();
});
it("rejects duplicate IDs, unknown schema, excess bytes, page count and widget count",()=>{
  const value=defaultHub();value.pages[0].widgets[0].id=value.pages[0].id;expect(parseHub(JSON.stringify(value))).toBeNull();
  expect(parseHub(JSON.stringify({...defaultHub(),version:99}))).toBeNull();expect(parseHub(" ".repeat(96001))).toBeNull();
  const pages=Array.from({length:9},()=>defaultHub().pages[0]);expect(parseHub(JSON.stringify({version:1,pages}))).toBeNull();
  const full=defaultHub();full.pages[0].widgets=Array.from({length:33},()=>newWidget("clock","Clock"));expect(parseHub(JSON.stringify(full))).toBeNull();
  expect(parseHub(JSON.stringify({...defaultHub(),token:"not part of a layout"}))).toBeNull();
});
it("rejects unbounded sequences, total delay, nonfinite numbers and invalid text",()=>{
  const value=defaultHub();const action=newWidget("action","Action");value.pages[0].widgets=[action];
  action.steps=Array.from({length:8},()=>({command:{type:"key",key:"enter"},delay:1000}));expect(parseHub(JSON.stringify(value))).toBeNull();
  action.steps=[{command:{type:"text",text:"bad\u0000"},delay:0}];expect(parseHub(JSON.stringify(value))).toBeNull();
  expect(safeMetric(Infinity)).toBeNull();expect(safeMetric(-1)).toBeNull();expect(safeMetric(1e30)).toBeNull();expect(safeMetric(0)).toBe(0);
});
function setup() {
  const scope=effectScope(),active=ref(true),allowed=ref(true),page=ref(defaultHub().pages[0]);
  const remote={api:vi.fn(async()=>new Response(JSON.stringify({version:1,metrics:{cpu:20,memory:40}}))),send:vi.fn(async(_command:Command)=>{})};
  const runtime=scope.run(()=>useHubRuntime(remote,active,page,()=>allowed.value))!;
  return {scope,active,allowed,page,remote,runtime};
}
async function flush(){await Promise.resolve();await Promise.resolve();await new Promise(resolve=>setTimeout(resolve,0));}
it("shares one metrics request across cards and caps histories",async()=>{
  vi.useFakeTimers();const s=setup();await vi.advanceTimersByTimeAsync(0);expect(s.remote.api).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(240000);expect(s.runtime.history.value.cpu).toHaveLength(60);
  const count=s.remote.api.mock.calls.length;s.active.value=false;await nextTick();await vi.advanceTimersByTimeAsync(30000);expect(s.remote.api).toHaveBeenCalledTimes(count);expect(s.runtime.values.value).toEqual({});s.scope.stop();
});
it("never overlaps telemetry requests and ignores a response after hiding the page",async()=>{
  const s=setup();await flush();let resolve!:(r:Response)=>void;
  s.remote.api.mockImplementation(()=>new Promise(r=>resolve=r));s.runtime.reset();await nextTick();const count=s.remote.api.mock.calls.length;
  s.active.value=false;await nextTick();resolve(new Response(JSON.stringify({version:1,metrics:{cpu:99}})));await flush();
  expect(s.runtime.values.value).toEqual({});expect(s.remote.api.mock.calls).toHaveLength(count);s.scope.stop();
});
it("stops a sequence after its first failed acknowledgement without retrying",async()=>{
  const s=setup();const widget=newWidget("action","Action");widget.steps=[{command:{type:"key",key:"a"},delay:0},{command:{type:"key",key:"b"},delay:0}];
  s.remote.send.mockRejectedValueOnce(new Error("unknown"));await expect(s.runtime.execute(widget)).rejects.toThrow("unknown");expect(s.remote.send).toHaveBeenCalledTimes(1);expect(s.runtime.busy.value).toBe(false);s.scope.stop();
});
it.each(["cancel","permission","hidden"])("cancels remaining macro steps on %s",async reason=>{
  vi.useFakeTimers();const s=setup();const widget=newWidget("action","Action");widget.steps=[{command:{type:"key",key:"a"},delay:0},{command:{type:"key",key:"b"},delay:500}];
  const task=s.runtime.execute(widget);const settled=task.catch(error=>error);await vi.advanceTimersByTimeAsync(1);
  if(reason==="cancel")s.runtime.cancel();else if(reason==="permission")s.allowed.value=false;else{s.active.value=false;await nextTick();}
  await vi.advanceTimersByTimeAsync(600);expect(await settled).toBeInstanceOf(Error);expect(s.remote.send).toHaveBeenCalledTimes(1);s.scope.stop();
});
it("a second press cannot overlap an in-flight sequence and launch IDs are fresh",async()=>{
  const s=setup();const widget=newWidget("action","Launch");widget.steps=[{command:{type:"launch",id:hubId()+hubId()},delay:0}];
  let done!:()=>void;s.remote.send.mockImplementationOnce(()=>new Promise<void>(resolve=>done=resolve));const first=s.runtime.execute(widget);await s.runtime.execute(widget);expect(s.remote.send).toHaveBeenCalledTimes(1);done();await first;
  await s.runtime.execute(widget);const a=s.remote.send.mock.calls[0][0],b=s.remote.send.mock.calls[1][0];expect(a.type==="launch"&&b.type==="launch"&&a.request!==b.request).toBe(true);s.scope.stop();
});
it("text-only permission does not start monitoring or block an allowed text action",async()=>{
  const scope=effectScope(),active=ref(true),page=ref(defaultHub().pages[0]),monitor=ref(false);
  const remote={api:vi.fn(),send:vi.fn(async(_command:Command)=>{})};
  const runtime=scope.run(()=>useHubRuntime(remote,active,page,command=>command.type==="text",active,monitor))!;
  const widget=newWidget("action","Text");widget.steps=[{command:{type:"text",text:"Hello"},delay:0}];
  await runtime.execute(widget);expect(remote.api).not.toHaveBeenCalled();expect(remote.send).toHaveBeenCalledExactlyOnceWith({type:"text",text:"Hello"});scope.stop();
});
it("a visible offline clock updates locally and stops ticking when hidden",async()=>{
  vi.useFakeTimers();const scope=effectScope(),active=ref(false),visible=ref(true),page=ref(defaultHub().pages[0]);page.value.widgets=[{...newWidget("clock","Clock"),clockFormat:"seconds"}];
  const remote={api:vi.fn(),send:vi.fn(async(_command:Command)=>{})};const runtime=scope.run(()=>useHubRuntime(remote,active,page,()=>false,visible))!;
  const initial=runtime.clock.value;await vi.advanceTimersByTimeAsync(1100);expect(runtime.clock.value).toBeGreaterThan(initial);expect(remote.api).not.toHaveBeenCalled();
  visible.value=false;await nextTick();const hidden=runtime.clock.value;await vi.advanceTimersByTimeAsync(10000);expect(runtime.clock.value).toBe(hidden);scope.stop();
});
it('ticks analog seconds and restarts the clock schedule when its style changes',async()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-04T10:00:10Z'));
 const scope=effectScope(),active=ref(false),visible=ref(true),page=ref(defaultHub().pages[0]);
 page.value.widgets=[newWidget('clock','Clock','clock-digital')];
 const remote={api:vi.fn(),send:vi.fn()},runtime=scope.run(()=>useHubRuntime(remote,active,page,()=>false,visible))!;
 const initial=runtime.clock.value;
 page.value.widgets[0].options={variant:'clock-dial'};await nextTick();
 await vi.advanceTimersByTimeAsync(1100);expect(runtime.clock.value).toBeGreaterThan(initial);
 visible.value=false;await nextTick();const hidden=runtime.clock.value;
 await vi.advanceTimersByTimeAsync(2000);expect(runtime.clock.value).toBe(hidden);
 expect(remote.api).not.toHaveBeenCalled();scope.stop();
});
it("latency trends sample stable values without extra PC requests",async()=>{
  vi.useFakeTimers();const scope=effectScope(),active=ref(true),page=ref(defaultHub().pages[0]);page.value.widgets=[{...newWidget("metric","Latency"),metric:"latency",presentation:"history"}];
  const remote={api:vi.fn(),send:vi.fn(async(_command:Command)=>{})};const runtime=scope.run(()=>useHubRuntime(remote,active,page,()=>true,active,active,()=>7))!;
  await vi.advanceTimersByTimeAsync(10000);expect(runtime.history.value.latency).toEqual(Array(11).fill(7));expect(remote.api).not.toHaveBeenCalled();scope.stop();
});

it("starts a fresh latency curve after a suspended sampler and keeps real zeroes", async () => {
  vi.useFakeTimers();
  const scope = effectScope(), active = ref(true), page = ref(defaultHub().pages[0]);
  page.value.widgets = [{...newWidget("metric", "Latency"), metric:"latency", presentation:"history"}];
  let now = 100, latency: number | null = 12;
  const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
  try {
    const runtime = scope.run(() => useHubRuntime({api:vi.fn(), send:vi.fn()}, active, page, () => true, active, active, () => latency))!;
    now += 1000; latency = 8; await vi.advanceTimersByTimeAsync(1000);
    expect(runtime.history.value.latency).toEqual([12, 8]);
    now += 20000; latency = 0; await vi.advanceTimersByTimeAsync(1000);
    expect(runtime.history.value.latency).toEqual([0]);
    now += 1000; latency = 4; await vi.advanceTimersByTimeAsync(1000);
    expect(runtime.history.value.latency).toEqual([0, 4]);
    now += 1000; latency = null; await vi.advanceTimersByTimeAsync(1000);
    expect(runtime.history.value.latency).toEqual([]);
  } finally { scope.stop(); clock.mockRestore(); }
});

it('keeps the server sample timestamp with its metrics and clears it on disconnect',async()=>{const s=setup();s.remote.api.mockImplementation(async()=>new Response(JSON.stringify({version:1,timestamp:1795772923937,metrics:{cpu:14,memory:68.75,memoryUsed:22*1024**3,memoryTotal:32*1024**3}})));s.runtime.reset();await flush();expect(s.runtime.sampledAt.value).toBe(1795772923937);expect(s.runtime.values.value.memoryTotal).toBe(32*1024**3);s.active.value=false;await nextTick();expect(s.runtime.sampledAt.value).toBe(0);s.scope.stop();});

it("accepts each PC sample once, expires frozen readings, and restarts a series across gaps and clock corrections",async()=>{
  vi.useFakeTimers();
  const s=setup();
  let timestamp=500000,cpu=12;
  s.remote.api.mockImplementation(async()=>Response.json({version:1,timestamp,metrics:{cpu}}));
  try{
    s.runtime.reset();
    await vi.advanceTimersByTimeAsync(4000);
    expect(s.runtime.history.value.cpu).toEqual([12]);
    await vi.advanceTimersByTimeAsync(6000);
    expect(s.runtime.issue.value).toBe("unavailable");
    expect(s.runtime.values.value.cpu).toBeUndefined();
    timestamp+=10000;cpu=0;await vi.advanceTimersByTimeAsync(2000);
    expect(s.runtime.history.value.cpu).toEqual([0]);
    timestamp+=2000;cpu=28;await vi.advanceTimersByTimeAsync(2000);
    expect(s.runtime.history.value.cpu).toEqual([0,28]);
    timestamp+=60000;cpu=17;await vi.advanceTimersByTimeAsync(2000);
    expect(s.runtime.history.value.cpu).toEqual([17]);
    timestamp-=300000;cpu=20;await vi.advanceTimersByTimeAsync(2000);
    expect(s.runtime.history.value.cpu).toEqual([20]);
    expect(s.runtime.issue.value).toBe("");
  }finally{s.scope.stop();}
});
it("keeps link latency sampling during PC permission failures and backoff",async()=>{
  vi.useFakeTimers();
  const scope=effectScope(),active=ref(true),page=ref(defaultHub().pages[0]);
  page.value.widgets.push({...newWidget("metric","Latency"),metric:"latency"});
  const remote={api:vi.fn(async()=>new Response(null,{status:403})),send:vi.fn()};
  try{
    const runtime=scope.run(()=>useHubRuntime(remote,active,page,()=>true,active,active,()=>0))!;
    await vi.advanceTimersByTimeAsync(6000);
    expect(runtime.issue.value).toBe("forbidden");
    expect(runtime.history.value.latency).toEqual(Array(7).fill(0));
    expect(remote.api).toHaveBeenCalledTimes(2);
  }finally{scope.stop();}
});

it('shares one status poll across a full board and resumes once after backgrounding',async()=>{
  vi.useFakeTimers();
  const scope=effectScope(),active=ref(true),page=ref({...defaultHub().pages[0],interval:1 as const,
    widgets:Array.from({length:32},()=>newWidget('metric','CPU'))});
  const api=vi.fn(async()=>Response.json({version:1,metrics:{cpu:20}}));
  try{
    scope.run(()=>useHubRuntime({api,send:vi.fn()},active,page,()=>true));
    await vi.advanceTimersByTimeAsync(3001);expect(api).toHaveBeenCalledTimes(4);
    active.value=false;await nextTick();await vi.advanceTimersByTimeAsync(45000);
    expect(api).toHaveBeenCalledTimes(4);
    active.value=true;await nextTick();await vi.advanceTimersByTimeAsync(1001);
    expect(api).toHaveBeenCalledTimes(6);
  }finally{scope.stop();}
});

it('clears a past permission denial on a successful but repeated sample and waits for fresh readings',async()=>{
 vi.useFakeTimers();const s=setup();let timestamp=1000,denied=false;
 try{
  s.remote.api.mockImplementation(async()=>denied?new Response(null,{status:403}):Response.json({version:1,timestamp,metrics:{cpu:0}}));
  s.runtime.reset();await vi.advanceTimersByTimeAsync(1);
  denied=true;await vi.advanceTimersByTimeAsync(2000);expect(s.runtime.issue.value).toBe('forbidden');
  denied=false;await vi.advanceTimersByTimeAsync(4000);
  expect(s.runtime.issue.value).toBe('');expect(s.runtime.values.value.cpu).toBeUndefined();expect(s.runtime.sampleCount.value).toBe(0);
  timestamp+=8000;await vi.advanceTimersByTimeAsync(2000);expect(s.runtime.history.value.cpu).toEqual([0]);
 }finally{s.scope.stop();}
});

it('only polls Windows when a visible composite needs a PC reading and resumes with fresh data',async()=>{
  vi.useFakeTimers();
  const scope=effectScope(), active=ref(true), widget=newWidget('system','Connection');
  widget.options={...widget.options,metricFields:['latency']};
  const page=ref({...defaultHub().pages[0],widgets:[widget]});
  const api=vi.fn(async()=>Response.json({version:1,metrics:{cpu:18}}));
  const runtime=scope.run(()=>useHubRuntime({api,send:vi.fn()},active,page,()=>true))!;
  try{
    await vi.advanceTimersByTimeAsync(12000);expect(api).not.toHaveBeenCalled();
    page.value.widgets[0].options!.metricFields=['cpu','latency'];
    await vi.advanceTimersByTimeAsync(0);expect(api).toHaveBeenCalledTimes(1);expect(runtime.values.value.cpu).toBe(18);
    page.value.widgets[0].options!.metricFields=['latency'];
    await vi.advanceTimersByTimeAsync(12000);expect(api).toHaveBeenCalledTimes(1);expect(runtime.values.value).toEqual({});
    active.value=false;page.value.widgets[0].options!.metricFields=['memory'];
    await vi.advanceTimersByTimeAsync(12000);expect(api).toHaveBeenCalledTimes(1);
    active.value=true;await vi.advanceTimersByTimeAsync(0);expect(api).toHaveBeenCalledTimes(2);
  }finally{scope.stop();}
});

it('keeps link history and authorized text sequences when PC monitoring changes',async()=>{
  vi.useFakeTimers();
  const page=ref(defaultHub().pages[0]),active=ref(true),monitor=ref(true),scope=effectScope();
  page.value.widgets=[newWidget('metric','CPU'),{...newWidget('metric','Ping'),metric:'latency'}];page.value.interval=2;
  const remote={api:vi.fn(async()=>new Response(JSON.stringify({version:1,timestamp:1,metrics:{cpu:23}}))),send:vi.fn(async(_command:Command)=>{})};
  const runtime=scope.run(()=>useHubRuntime(remote,active,page,c=>c.type==='text',active,monitor,()=>7))!;
  try{
    await vi.advanceTimersByTimeAsync(2000);
    const widget=newWidget('action','Type');widget.steps=[{command:{type:'text',text:'one'},delay:0},{command:{type:'text',text:'two'},delay:400}];
    const result=runtime.execute(widget).then(()=>true,()=>false);
    monitor.value=false;await nextTick();
    expect(runtime.values.value.cpu).toBeUndefined();
    expect(runtime.history.value.latency).toEqual([7,7]);
    await vi.advanceTimersByTimeAsync(400);expect(await result).toBe(true);
    expect(remote.send.mock.calls.map(c=>c[0])).toEqual(widget.steps.map(s=>s.command));
    monitor.value=true;await vi.advanceTimersByTimeAsync(0);expect(runtime.values.value.cpu).toBe(23);
    expect(runtime.history.value.latency).toEqual([7,7]);
  }finally{scope.stop();}
});
it('invalidates a PC sample across disconnect and reconnect in the same update',async()=>{
  vi.useFakeTimers();const active=ref(true),scope=effectScope(),page=ref(defaultHub().pages[0]);
  const pending:Array<{signal?:AbortSignal|null;finish:(r:Response)=>void}>=[];
  const remote={api:vi.fn((_p:string,init?:RequestInit)=>new Promise<Response>(finish=>pending.push({signal:init?.signal,finish}))),send:vi.fn()};
  const runtime=scope.run(()=>useHubRuntime(remote,active,page,()=>true))!;
  try{
    active.value=false;active.value=true;await nextTick();
    expect(pending[0].signal?.aborted).toBe(true);expect(pending).toHaveLength(2);
    const sample=(cpu:number)=>new Response(JSON.stringify({version:1,timestamp:cpu,metrics:{cpu}}));
    pending[1].finish(sample(25));await vi.advanceTimersByTimeAsync(0);pending[0].finish(sample(90));await vi.advanceTimersByTimeAsync(0);
    expect(runtime.values.value.cpu).toBe(25);expect(runtime.history.value.cpu).toEqual([25]);
  }finally{scope.stop();}
});
