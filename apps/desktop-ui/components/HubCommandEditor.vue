<script setup lang="ts">
import {computed} from 'vue';
import HubApplicationPicker from './HubApplicationPicker.vue';
import {ArrowUp,ArrowDown,Copy,X,Plus,ChevronDown} from '@lucide/vue';
import {t} from '../../../shared/i18n';
import {keyboardKeys} from '../../../shared/keyboard';
import {shortcuts} from '../../mobile/shortcuts';
import {allowedHubAction} from '../../../shared/hub/actions';
import type {Command} from '../../../shared/protocol';
type Step={command:Command;delay:number};
const props=defineProps<{steps:Step[];active?:boolean}>();
const emit=defineEmits<{'update:steps':[steps:Step[]]}>();
const choices=computed(()=>shortcuts.filter(s=>s.command&&allowedHubAction(s.command)));
const total=computed(()=>props.steps.reduce((n,s)=>n+s.delay,0));
function update(edit:(steps:Step[])=>void){const next=JSON.parse(JSON.stringify(props.steps)) as Step[];edit(next);emit('update:steps',next);}
function change(index:number,type:string){update(steps=>{steps[index].command=type==='text'?{type:'text',text:''}:type==='launch'?{type:'launch',id:''}:type==='combo'?{type:'combo',key:'c',modifiers:['ctrl']}:type==='key'?{type:'key',key:'enter'}:{type:'desktop'};});}
function key(index:number,value:string){update(steps=>{const command=steps[index].command;if(command.type==='key'||command.type==='combo')command.key=value as typeof command.key;});}
function modifier(index:number,name:'ctrl'|'alt'|'shift'|'win',checked:boolean){update(steps=>{const command=steps[index].command;if(command.type==='combo'){const next=checked?[...new Set([...command.modifiers,name])]:command.modifiers.filter(v=>v!==name);if(next.length)command.modifiers=next;}});}
function move(index:number,by:number){update(steps=>steps.splice(index+by,0,steps.splice(index,1)[0]));}
const input=(event:Event)=>(event.target as HTMLInputElement).value;
</script>
<template><div class="steps">
 <section v-for="(step,index) in steps" :key="index" class="step">
  <header v-if="steps.length>1"><strong>{{t('步骤 {0}',index+1)}}</strong><button type="button" :disabled="index===0" :aria-label="t('步骤上移')" :title="t('步骤上移')" @click="move(index,-1)"><ArrowUp/></button><button type="button" :disabled="index===steps.length-1" :aria-label="t('步骤下移')" :title="t('步骤下移')" @click="move(index,1)"><ArrowDown/></button><button type="button" :aria-label="t('移除步骤')" :title="t('移除步骤')" @click="update(s=>s.splice(index,1))"><X/></button></header>
  <label>{{t('操作类型')}}<select :aria-label="t('操作类型')" :value="['key','combo','text','launch'].includes(step.command.type)?step.command.type:'shortcut'" @change="change(index,input($event))"><option value="shortcut">{{t('快捷操作')}}</option><option value="key">{{t('按键')}}</option><option value="combo">{{t('组合键')}}</option><option value="text">{{t('发送文字')}}</option><option value="launch">{{t('快捷启动')}}</option></select></label>
  <label v-if="!['key','combo','text','launch'].includes(step.command.type)">{{t('快捷操作')}}<select :aria-label="t('快捷操作')" :value="JSON.stringify(step.command)" @change="update(s=>s[index].command=JSON.parse(input($event)))"><option :value="JSON.stringify({type:'desktop'})">{{t('显示桌面')}}</option><option v-for="choice in choices" :key="choice.value" :value="JSON.stringify(choice.command)">{{t(choice.label)}}</option></select></label>
  <label v-if="step.command.type==='key'||step.command.type==='combo'">{{t('按键')}}<select :aria-label="t('按键')" :value="step.command.key" @change="key(index,input($event))"><option v-for="key in keyboardKeys" :key="key" :value="key">{{key.toUpperCase()}}</option></select></label>
  <div v-if="step.command.type==='combo'" class="modifiers" role="group" :aria-label="t('修饰键')"><label v-for="name in ['ctrl','alt','shift','win'] as const" :key="name"><input type="checkbox" :checked="step.command.modifiers.includes(name)" :disabled="step.command.modifiers.length===1&&step.command.modifiers.includes(name)" @change="modifier(index,name,($event.target as HTMLInputElement).checked)"/>{{name.toUpperCase()}}</label></div>
  <label v-if="step.command.type==='text'">{{t('文字内容')}}<textarea :value="step.command.text" :aria-label="t('文字内容')" maxlength="1000" rows="3" @input="update(s=>(s[index].command as {text:string}).text=input($event))"/></label>
  <HubApplicationPicker v-if="step.command.type==='launch'" :active="active" :model-value="step.command.id" @update:model-value="update(s=>(s[index].command as {id:string}).id=$event)"/>
  <details class="step-options"><summary>{{t('步骤设置')}}<ChevronDown/></summary><label>{{t('执行前等待')}}<input type="number" min="0" max="1000" step="100" :value="step.delay" @change="update(s=>s[index].delay=Math.max(0,Math.min(1000,Math.round(Number(input($event)))||0)))"/> ms</label><button type="button" :disabled="steps.length>=8" @click="update(s=>s.splice(index+1,0,JSON.parse(JSON.stringify(step))))"><Copy/>{{t('复制步骤')}}</button></details>
 </section>
 <button type="button" class="add-step" :aria-label="t('添加步骤')" :disabled="steps.length>=8" @click="update(s=>s.push({command:{type:'key',key:'enter'},delay:0}))"><Plus/>{{t('添加步骤')}}</button>
 <small v-if="steps.length>1||total>0" :class="{error:total>5000}">{{t('总等待 {0} / 5 秒',total/1000)}}</small>
</div></template>
<style scoped>
.steps,.step{display:grid;gap:12px;min-width:0}.step{padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--control)}header{display:flex;gap:4px;align-items:center}header strong{flex:1;font-size:12px}header button{box-sizing:border-box;width:32px;height:32px;min-height:32px;padding:7px}svg{width:16px;height:16px;flex:none}label{display:grid;gap:6px;font-size:12px}.modifiers{display:flex;gap:8px;flex-wrap:wrap}.modifiers label{display:flex;align-items:center;gap:5px;font-size:11px}.modifiers input{width:15px;height:15px;accent-color:var(--accent)}.step-options summary{box-sizing:border-box;min-height:30px;padding:4px 0;border-bottom:0;font-size:12px;color:var(--muted);cursor:pointer}.step-options[open]{display:grid;gap:10px}.step-options[open] summary{margin-bottom:10px}.step-options button{margin-top:10px}small{color:var(--muted)}small.error{color:var(--danger-text)}.add-step{justify-self:start;color:var(--accent)}
</style>
