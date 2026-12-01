<script setup lang="ts">
import DesktopColorInput from './DesktopColorInput.vue';
import {computed} from 'vue';
import {t} from '../../../shared/i18n';
import {hubDesign,resolveBoardDesign,isCustomAppearance,changeBoardAppearance,type HubAppearance} from '../../../shared/hub/design';
const props=defineProps<{value?:HubAppearance;dark:boolean}>();
const emit=defineEmits<{change:[value:HubAppearance|undefined];unify:[];begin:[];end:[]}>();
const design=computed(()=>resolveBoardDesign(props.value));
const selectedPreset=computed(()=>isCustomAppearance(props.value)?'custom':props.value?.preset||'system');
function set<K extends keyof HubAppearance>(key:K,value:HubAppearance[K]){emit('change',changeBoardAppearance(props.value,key,value));}
function reset(key:Exclude<keyof HubAppearance,'preset'|'density'>){if(!props.value)return;const next={...props.value,custom:true};delete next[key];emit('change',next);}
function choosePreset(event:Event){const preset=(event.target as HTMLSelectElement).value;if(preset!=='custom')set('preset',preset as HubAppearance['preset']);}
function number(key:'gap'|'cornerRadius',event:Event){const input=event.target as HTMLInputElement;if(input.value===''){reset(key);return;}if(input.validity.valid&&Number.isFinite(input.valueAsNumber))set(key,input.valueAsNumber);}
const colors=[{key:'canvasColor',label:'画布颜色',fallback:'canvas'},{key:'surfaceColor',label:'组件背景色',fallback:'surface'},{key:'accentColor',label:'方案强调色',fallback:'accent'},{key:'textColor',label:'文字颜色',fallback:'ink'},{key:'mutedColor',label:'辅助文字颜色',fallback:'muted'}] as const;
</script>
<template>
 <section class="board-appearance" @focusin="emit('begin')" @focusout="emit('end')">
  <label>{{t('外观预设')}}<select :aria-label="t('外观预设')" aria-describedby="hub-appearance-preset-help" :value="selectedPreset" @change="choosePreset"><option v-for="(preset,id) in hubDesign.presets" :key="id" :value="id">{{t(preset.label as Parameters<typeof t>[0])}}</option><option value="custom" disabled>{{t('自定义')}}</option></select><span id="hub-appearance-preset-help" class="preset-help">{{t('选择预设会恢复方案默认外观；手动调整后显示为自定义，单个组件设置保留。')}}</span></label>
  <label>{{t('布局密度')}}<select :aria-label="t('布局密度')" :value="value?.density||'standard'" @change="set('density',($event.target as HTMLSelectElement).value as HubAppearance['density'])"><option v-for="(density,id) in hubDesign.densities" :key="id" :value="id">{{t(density.label as Parameters<typeof t>[0])}}</option></select></label>
  <div class="pair"><label>{{t('组件间距')}}<input type="number" :aria-label="t('组件间距')" min="4" max="12" :value="value?.gap" :placeholder="String(design.gap)" @input="number('gap',$event)" /></label><label>{{t('默认圆角')}}<input type="number" :aria-label="t('默认圆角')" min="0" max="40" :value="value?.cornerRadius" :placeholder="String(design.radius)" @input="number('cornerRadius',$event)" /></label></div>
  <label v-for="color in colors" :key="color.key">{{t(color.label)}}<div class="color-control"><DesktopColorInput :label="t(color.label)" :value="value?.[color.key]||design[color.fallback]" @change="set(color.key,$event)"/><button type="button" :disabled="!value?.[color.key]" @click="reset(color.key)">{{t('重置')}}</button></div></label>
  <button type="button" @click="emit('unify')">{{t('统一当前方向配色')}}</button>
  <label>{{t('默认字体')}}<select :aria-label="t('默认字体')" :value="value?.fontFamily||''" @change="($event.target as HTMLSelectElement).value?set('fontFamily',($event.target as HTMLSelectElement).value as HubAppearance['fontFamily']):reset('fontFamily')"><option value="">{{t('自动')}}</option><option value="system">{{t('系统字体')}}</option><option value="rounded">{{t('圆润')}}</option><option value="serif">{{t('衬线')}}</option><option value="mono">{{t('等宽')}}</option></select></label>
  <p>{{t('单个组件的自定义设置优先于方案外观。')}}</p>
  <button type="button" :disabled="!value" @click="emit('change',undefined)">{{t('恢复方案外观')}}</button>
 </section>
</template>
<style scoped>
.board-appearance{display:grid;gap:16px;min-width:0}.board-appearance label{display:grid;gap:7px;font-size:13px;min-width:0}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}.color-control{display:flex;align-items:center;gap:8px}.color-control input{height:38px;padding:3px}.color-control button{flex:none}.board-appearance p,.preset-help{font-size:12px;color:var(--muted);line-height:1.6;margin:0}.board-appearance input:invalid{border-color:var(--danger-text)}
</style>
