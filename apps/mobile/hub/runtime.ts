import { widgetOptions } from "../../../shared/hub/options";
import { computed, onScopeDispose, ref, watch, type Ref } from "vue";
import type { Command } from "../../../shared/protocol";
import { safeMetric, hubLimits, hubId, type HubPage, type HubWidget } from "./model";

import { readResponseBytes } from "../limited-response";

const pcMetrics = ["cpu", "memory", "memoryUsed", "memoryTotal", "disk", "diskFree", "networkIn", "networkOut", "uptime"] as const;

type Remote = { api(path: string, init?: RequestInit, maximum?:number): Promise<Response>; send(command: Command): Promise<void> };
export function useHubRuntime(remote: Remote, active: Readonly<Ref<boolean>>, page: Readonly<Ref<HubPage>>, allowed: (command: Command) => boolean, visible: Readonly<Ref<boolean>> = active, monitorAllowed: Readonly<Ref<boolean>> = active, latency: () => number | null = () => null) {
  const values = ref<Record<string, number | null>>({});
  const history = ref<Record<string, number[]>>({});
  const sampledAt=ref(0), sampleCount=ref(0);
  let lastStamp=0, receivedAt:number|undefined;
  let lastLatencyAt: number | undefined;
  let latencyTimer:ReturnType<typeof setTimeout>|undefined;
  const updated = ref(0), issue = ref(""), busy = ref(false), clock = ref(Date.now()), progress = ref(0);
  let timer: ReturnType<typeof setTimeout> | undefined, request: AbortController | undefined, epoch = 0, failures = 0;
  let runEpoch = 0;
  let pendingDelay: {timer: ReturnType<typeof setTimeout>; resolve: () => void} | undefined;
  function cancel() { runEpoch++; if(pendingDelay){clearTimeout(pendingDelay.timer);pendingDelay.resolve();pendingDelay=undefined;} }
  let localClock: ReturnType<typeof setTimeout> | undefined;
  function tickClock() {
    clearTimeout(localClock);
    if(!visible.value || !page.value.widgets.some(w=>["clock","calendar","countdown"].includes(w.kind)))return;
    clock.value=Date.now();const interval=page.value.widgets.some(w=>w.kind==="clock"&&(w.clockFormat==="seconds"||w.clockFormat!=="date"&&widgetOptions(w).variant==="clock-dial"))?1000:60000;localClock=setTimeout(tickClock,interval-Date.now()%interval);
  }
  watch([visible,()=>page.value.widgets.filter(w=>["clock","calendar","countdown"].includes(w.kind)).map(w=>JSON.stringify([w.id,w.clockFormat,w.options?.variant])).join(",")],tickClock,{immediate:true});
  const needsPcMetrics=computed(()=>page.value.widgets.some(widget=>
    widget.kind==="metric"&&widget.metric!=="latency"||
    widget.kind==="system"&&widgetOptions(widget).metricFields.some(metric=>metric!=="latency")));
  const pcSampling=computed(()=>active.value&&monitorAllowed.value&&needsPcMetrics.value);
  const latencySampling=computed(()=>active.value&&page.value.widgets.some(widget=>widget.kind==="metric"&&widget.metric==="latency"));
  const allowedSampleGap = () => page.value.interval * 2000 + 4500;
  function sampleLatency(){
    if(!latencySampling.value)return;
    const value=safeMetric(latency());
    const now = performance.now();
    const continuous = lastLatencyAt !== undefined && now - lastLatencyAt <= allowedSampleGap();
    const samples = continuous ? history.value.latency ?? [] : [];
    history.value = {...history.value, latency: value === null ? [] : [...samples, value].slice(-hubLimits.history)};
    lastLatencyAt = now;
    latencyTimer=setTimeout(sampleLatency,page.value.interval*1000);
  }
  function clearPcReadings(){
    sampledAt.value=0; updated.value=0; sampleCount.value=0; values.value={};
    history.value=history.value.latency?{latency:history.value.latency}:{};
  }
  function acceptSample(metrics:Record<string,unknown>,stamp:number){
    const received=performance.now();
    const gapLimit=allowedSampleGap();
    if(stamp&&stamp===lastStamp){
      if(receivedAt!==undefined&&received-receivedAt>gapLimit){
        if(sampleCount.value)clearPcReadings();
        issue.value="unavailable";
      }else{
        issue.value="";
      }
      return;
    }
    const continuous=receivedAt!==undefined&&received-receivedAt<=gapLimit
      &&(!stamp||!lastStamp||(stamp>lastStamp&&stamp-lastStamp<=gapLimit));
    const next:Record<string,number|null>={};
    const series:Record<string,number[]>=history.value.latency?{latency:history.value.latency}:{};
    for(const key of pcMetrics){
      let value=safeMetric(metrics[key]);
      if((key==="cpu"||key==="memory"||key==="disk")&&value!==null&&value>100)value=null;
      next[key]=value;
      const previous=continuous?history.value[key]:undefined;
      series[key]=value===null?[]:[...(previous||[]),value].slice(-hubLimits.history);
    }
    lastStamp=stamp;receivedAt=received;
    values.value=next;history.value=series;sampledAt.value=stamp;updated.value=Date.now();
    sampleCount.value=continuous?Math.min(2,sampleCount.value+1):1;issue.value="";
  }
  async function poll(mark: number) {
    if(mark!==epoch||!pcSampling.value)return;
    {
      const abort = new AbortController(); request = abort;
      const deadline = setTimeout(() => abort.abort(), 4500);
      try {
        const response = await remote.api("/api/hub/status", { signal: abort.signal },4096);
        if(!response.ok)throw new Error(response.status===404?"unsupported":response.status===403?"forbidden":"unavailable");
        const bytes=await readResponseBytes(response,4096);
        const result=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
        if(result?.version!==1||!result.metrics||typeof result.metrics!=="object"||Array.isArray(result.metrics))throw new Error("unsupported");
        if(mark!==epoch)return;
        if(abort.signal.aborted)throw new Error("timeout");
        acceptSample(result.metrics,Number.isSafeInteger(result.timestamp)&&result.timestamp>0?result.timestamp:0);
        failures=0;
      } catch(error) {
        if(mark!==epoch)return;
        clearPcReadings();
        const message=error instanceof Error?error.message:"";
        issue.value=message==="unsupported"||message==="forbidden"?message:"unavailable";
        failures++;
      } finally { clearTimeout(deadline); if (request === abort) request = undefined; }
    }
    if (mark === epoch && active.value) timer = setTimeout(() => void poll(mark), Math.max(page.value.interval * 1000, Math.min(30000, failures ? 2000 * 2 ** Math.min(4, failures) : 0)));
  }
  function resetPcSampling() {
    epoch++;
    clearTimeout(timer);request?.abort();request=undefined;
    lastStamp=0;receivedAt=undefined;failures=0;issue.value="";
    clearPcReadings();
    if(pcSampling.value)void poll(epoch);
  }
  function resetLatencySampling() {
    clearTimeout(latencyTimer);lastLatencyAt=undefined;
    if(history.value.latency)delete history.value.latency;
    sampleLatency();
  }
  function reset() {
    cancel();resetLatencySampling();resetPcSampling();
  }
  const pageId=()=>page.value.id, interval=()=>page.value.interval;
  watch([pcSampling,pageId,interval],resetPcSampling,{immediate:true,flush:"sync"});
  watch([latencySampling,pageId,interval],resetLatencySampling,{immediate:true,flush:"sync"});
  watch(pageId,cancel,{flush:"sync"});
  async function execute(widget: HubWidget) {
    if (busy.value || !active.value || widget.kind !== "action" || !widget.steps.every(step => allowed(step.command))) return;
    const mark = runEpoch; busy.value = true;
    const stopWatching=watch(()=>active.value&&widget.steps.every(step=>allowed(step.command)),permitted=>{
      if(!permitted)cancel();
    },{flush:"sync"});
    try {
      for (const [index,step] of widget.steps.entries()) {
        if (mark !== runEpoch || !active.value || !allowed(step.command)) throw new Error("cancelled");
        progress.value=index+1;
        if (step.delay) await new Promise<void>(resolve => {pendingDelay={timer:setTimeout(()=>{pendingDelay=undefined;resolve();},step.delay),resolve};});
        if (mark !== runEpoch || !active.value || !allowed(step.command)) throw new Error("cancelled");
        const command = step.command.type === "launch" ? { ...step.command, request: hubId()+hubId() } : step.command;
        await remote.send(command);
        if (mark !== runEpoch || !active.value) throw new Error("cancelled");
      }
    } finally { stopWatching();busy.value = false; progress.value=0; }
  }
  function stop() { clearTimeout(latencyTimer);epoch++; cancel(); clearTimeout(timer); request?.abort(); }
  onScopeDispose(()=>{clearTimeout(localClock);stop();});
  return { values, history, updated, sampledAt, sampleCount, issue, busy, clock, progress, execute, reset, stop, cancel };
}
