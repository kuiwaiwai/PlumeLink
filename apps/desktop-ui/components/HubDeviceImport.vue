<script setup lang="ts">
import {onMounted,onScopeDispose,ref,computed} from 'vue';
import {Smartphone,RefreshCw} from '@lucide/vue';
import {invokeWithTimeout} from '../bridge';
import {t,displayMessage} from '../../../shared/i18n';
import type {HubPlan} from '../../../shared/hub/library';
const props=defineProps<{available:number}>(),emit=defineEmits<{import:[HubPlan[]]}>();
type Device={id:string;name:string;ready:boolean;count:number};
const devices=ref<Device[]>([]),device=ref(''),plans=ref<{id:string;name:string}[]>([]),selected=ref<string[]>([]),busy=ref(false),issue=ref(''),progress=ref('');
const canImport=computed(()=>!busy.value&&selected.value.length>0&&selected.value.length<=props.available);
let revision=0,job='',timer:ReturnType<typeof setTimeout>|undefined,closed=false;
const call=<T,>(request:Record<string,unknown>)=>invokeWithTimeout<T>('hub_resource_action',{request});
async function refresh(){try{devices.value=await call<Device[]>({action:'devices'});if(!devices.value.some(d=>d.id===device.value))device.value=devices.value.find(d=>d.ready)?.id??devices.value[0]?.id??'';}catch(error){issue.value=displayMessage(String(error));}}
async function cancel(){revision++;clearTimeout(timer);const id=job;job='';busy.value=false;if(id)try{await call({action:'cancel',job:id});}catch{}}
async function load(){await cancel();const mark=revision;plans.value=[];selected.value=[];issue.value='';progress.value=t('正在读取手机方案…');busy.value=true;
 try{const result=await call<{id:string}>({action:'request-catalog',device:device.value});if(closed||mark!==revision){void call({action:'cancel',job:result.id});return;}job=result.id;await poll(mark,false,Date.now()+20000);}catch(error){if(mark===revision){issue.value=displayMessage(error instanceof Error?error.message:String(error));busy.value=false;}}
}
type Status={plans:{id:string;name:string}[]|null;error:string;ready:boolean;received:number;total:number};
async function poll(mark:number,importing:boolean,deadline:number){
 if(closed||mark!==revision)return;
 try{
  const status=await call<Status>({action:'catalog-status',job});if(closed||mark!==revision)return;if(status.error)throw Error(status.error);
  if(importing&&status.ready){const imported=await call<HubPlan[]>({action:'import-plans',job});if(closed||mark!==revision)return;job='';busy.value=false;emit('import',imported);return;}
  if(!importing&&status.plans){plans.value=status.plans;busy.value=false;progress.value='';return;}
  if(Date.now()>=deadline)throw Error(t('手机方案传输超时，请保持手机上的羽连处于打开状态后重试。'));
  progress.value=importing?t('正在接收方案素材 {0} / {1}',status.received,status.total):t('正在读取手机方案…');
  timer=setTimeout(()=>void poll(mark,importing,deadline),500);
 }catch(error){if(mark===revision){issue.value=displayMessage(error instanceof Error?error.message:String(error));busy.value=false;}}
}
async function importPlans(){if(!canImport.value)return;const mark=revision;busy.value=true;issue.value='';try{await call({action:'request-assets',job,plans:selected.value});await poll(mark,true,Date.now()+90000);}catch(error){if(mark===revision){busy.value=false;issue.value=displayMessage(String(error));}}}
function selection(id:string,checked:boolean){selected.value=checked?[...selected.value,id]:selected.value.filter(value=>value!==id);}
onMounted(refresh);onScopeDispose(()=>{closed=true;void cancel();});
</script>
<template>
 <section class="hub-device-import">
  <p>{{t('选择已连接的 Android 设备读取方案；同名方案会自动添加后缀。')}}</p>
  <div class="device-picker"><label>{{t('Android 设备')}}<select v-model="device" :aria-label="t('Android 设备')" :disabled="busy" @change="cancel();plans=[];selected=[]"><option v-if="!devices.length" value="">{{t('暂无已配对设备')}}</option><option v-for="entry in devices" :key="entry.id" :value="entry.id">{{entry.name}} · {{t(entry.ready?'可读取':'请打开手机端羽连')}}</option></select></label><button type="button" :aria-label="t('刷新设备')" :disabled="busy" @click="refresh"><RefreshCw/></button></div>
  <button type="button" :disabled="busy||!device||!devices.find(d=>d.id===device)?.ready" @click="load"><Smartphone/>{{t('读取设备方案')}}</button>
  <p v-if="progress" role="status">{{progress}}</p><p v-if="issue" class="error" role="alert">{{issue}}</p>
  <div v-if="plans.length" class="device-plans"><label v-for="plan in plans" :key="plan.id"><input type="checkbox" :disabled="busy" :checked="selected.includes(plan.id)" @change="selection(plan.id,($event.target as HTMLInputElement).checked)"/><span>{{plan.name}}</span></label></div>
  <p v-else-if="job&&!busy&&!issue">{{t('该设备没有可导入的方案。')}}</p>
  <p v-if="selected.length>available" class="error">{{t('方案数量超出限制，请减少选择。')}}</p>
  <button v-if="plans.length" class="accent" type="button" :disabled="!canImport" @click="importPlans">{{t('导入所选方案')}}</button>
 </section>
</template>
<style scoped>
.hub-device-import{display:grid;gap:14px;min-width:0}.hub-device-import p{margin:0;font-size:13px;color:var(--muted);line-height:1.6}.hub-device-import .error{color:var(--danger-text)}.device-picker{display:flex;align-items:end;gap:8px}.device-picker label{display:grid;gap:6px;flex:1;min-width:0}.device-picker select{min-width:0;width:100%}.hub-device-import button{display:flex;align-items:center;justify-content:center;gap:7px}.hub-device-import svg{width:16px;height:16px;flex:none}.device-plans{display:grid;gap:4px;max-height:300px;overflow:auto;border:1px solid var(--border);border-radius:10px;padding:6px}.device-plans label{display:flex;align-items:center;gap:10px;min-height:42px;padding:6px 8px;border-radius:6px}.device-plans label:hover{background:var(--control)}.device-plans span{overflow-wrap:anywhere;min-width:0}
</style>
