<script setup lang="ts">
import {onScopeDispose,ref,watch} from 'vue';
import {invoke} from '@tauri-apps/api/core';
import {Pipette} from '@lucide/vue';
import {t} from '../../../shared/i18n';
const props=defineProps<{value:string;label:string}>();
const emit=defineEmits<{change:[value:string]}>();
const picking=ref(false),error=ref('');let disposed=false,revision=0;
watch(()=>props.value,()=>revision++,{flush:'sync'});
onScopeDispose(()=>{disposed=true;});
async function sample(){
 if(picking.value)return;
 picking.value=true;error.value='';const mark=revision;
 try{
  const color=await invoke<string|null>('pick_screen_color');
  if(!disposed&&mark===revision&&color){if(!/^#[0-9a-f]{6}$/i.test(color))throw Error('invalid');emit('change',color);}
 }catch{if(!disposed)error.value=t('屏幕取色失败，请重试。');}
 finally{picking.value=false;}
}
</script>
<template>
 <div class="desktop-color-input">
  <input type="color" :aria-label="label" :value="value" :disabled="picking" @input="emit('change',($event.target as HTMLInputElement).value)"/>
  <button type="button" :disabled="picking" :aria-label="t('从屏幕取色')+' · '+label" :title="t('从屏幕取色')" @click="sample"><Pipette aria-hidden="true"/></button>
  <span v-if="picking" role="status" class="color-status">{{t('点击屏幕取色，Esc 或右键取消。')}}</span>
  <span v-if="error" role="alert" class="color-error">{{error}}</span>
 </div>
</template>
<style scoped>
.desktop-color-input{display:flex;align-items:center;gap:4px;flex:1;min-width:0;position:relative}
input[type=color]{box-sizing:border-box;flex:1;width:0;min-width:24px;height:36px;padding:3px;border:1px solid var(--border-strong);border-radius:8px;background:var(--control);cursor:pointer}
button{flex:none;width:28px;height:36px;min-height:36px;padding:5px;border:1px solid var(--border-strong);border-radius:8px;background:var(--control);color:var(--text)}
button:hover:not(:disabled){background:var(--control-hover)}button svg{width:16px;height:16px}
.color-status,.color-error{position:absolute;inset-inline-start:0;top:100%;z-index:5;min-width:180px;padding:6px 8px;border:1px solid var(--border);border-radius:8px;background:var(--surface-solid);font-size:12px;line-height:1.5;box-shadow:0 4px 12px #0002}
.color-error{color:var(--danger-text)}
</style>
