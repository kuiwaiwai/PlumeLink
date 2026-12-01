<script setup lang="ts">
import { computed, ref, onScopeDispose } from 'vue';
import { X,Upload } from '@lucide/vue';
import { t, displayMessage } from '../../../shared/i18n';
import type { HubWidget } from '../../../shared/hub/model';
import { widgetOptions } from '../../../shared/hub/options';
import { usePetLibrary, type PetLibraryEntry } from '../composables/usePetLibrary';
import { petStates, petStateLabels, petSheetRows, petFrameCounts } from '../../../shared/hub/pet';
import HubPetPreview from './HubPetPreview.vue';
import HubImageOptions from './HubImageOptions.vue';
const props=defineProps<{widget:HubWidget}>();
const options=computed(()=>widgetOptions(props.widget));
const issue=ref(''),loading=ref(false),query=ref('');
const library=usePetLibrary();
const pets=computed(()=>library.entries.value.filter(pet=>pet.name.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())));
function choose(pet:PetLibraryEntry){
 const next={...props.widget.options};
 if(pet.asset){next.petAsset=pet.asset;delete next.petSheet;}else{next.petSheet=pet.sheet;delete next.petAsset;}
 props.widget.options=next;
}
function remove(id:string){if(!library.remove(id))issue.value=t('伙伴库无法保存，原数据已保留。');}
let revision=0;
onScopeDispose(()=>revision++);
function set(key:string,value:unknown){props.widget.options={...props.widget.options,[key]:value};}
async function importSheet(event:Event){
 const input=event.target as HTMLInputElement,file=input.files?.[0];input.value='';
 if(!file)return;
 const mark=++revision;loading.value=true;issue.value='';
 try{
  if(!['image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw new Error(t('请使用不超过 20 MB 的 PNG 或 WebP 动画图。'));
  const source=await new Promise<string>((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(new Error(t('伙伴动画无法读取，请重新导入。')));
   reader.onerror=()=>reject(new Error(t('伙伴动画无法读取，请重新导入。')));
   reader.onabort=()=>reject(new Error(t('伙伴动画无法读取，请重新导入。')));
   reader.readAsDataURL(file);
  });
  if(mark!==revision)return;
  const image=new Image();image.src=source;
  await image.decode().catch(()=>{throw new Error(t('伙伴动画无法读取，请重新导入。'));});
  const rows=petSheetRows(image.width,image.height);
  if(!rows)throw new Error(t('动画图需为 8 列、9 或 11 行，单帧比例为 192×208。'));
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
  if(!context)throw new Error(t('伙伴动画无法读取，请重新导入。'));
  canvas.width=image.width;canvas.height=image.height;context.drawImage(image,0,0);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
  const frameWidth=image.width/8,frameHeight=image.height/rows;
  const counts=rows===11?[...petFrameCounts,8,8]:petFrameCounts;
  for(let row=0;row<rows;row++)for(let column=0;column<counts[row];column++){
   let occupied=0;
   for(let y=0;y<frameHeight;y+=2)for(let x=0;x<frameWidth;x+=2)
    if(pixels[((row*frameHeight+y)*image.width+column*frameWidth+x)*4+3]>16)occupied++;
   if(occupied<4)throw new Error(t('动画图缺少必要动作帧，请检查后重新导入。'));
  }
  canvas.width=96;canvas.height=104;
  context.clearRect(0,0,96,104);context.drawImage(image,0,0,frameWidth,frameHeight,0,0,96,104);
  const thumbnail=canvas.toDataURL('image/png');
  if(mark===revision){
   const entry=await library.add(file.name.replace(/\.[^.]+$/,''),source,rows===11?2:1,thumbnail);
   if(mark!==revision)return;
   choose(entry);
   if(library.issue.value)issue.value=t('角色已用于组件，但未能保存到伙伴库。请检查空间或移除不用的角色。');
  }
 }catch(error){if(mark===revision)issue.value=displayMessage(error instanceof Error?error.message:String(error));}
 finally{if(mark===revision)loading.value=false;}
}
const value=(event:Event)=>(event.target as HTMLInputElement).value;
</script>
<template>
 <section class="pet-options" :aria-busy="loading">
  <HubImageOptions :widget="widget" background/>
  <div class="pet-sandbox"><HubPetPreview :widget="widget" interactive/></div>
  <p>{{t('点击互动，拖动移动；新版动画图支持观察方向。')}}</p>
  <label class="pet-import"><Upload aria-hidden="true"/>{{t(loading?'正在读取…':'导入伙伴动画图')}}<input type="file" accept="image/png,image/webp" :disabled="loading" :aria-label="t('导入伙伴动画图')" @change="importSheet"/></label>
  <p v-if="issue" role="alert" class="error">{{issue}}</p>
  <details v-if="library.entries.value.length" class="pet-library" open>
   <summary>{{t('伙伴库')}} <small>{{library.entries.value.length}} / 32</small></summary>
   <input v-if="library.entries.value.length>6" v-model="query" type="search" :aria-label="t('搜索伙伴')" :placeholder="t('搜索伙伴')"/>
   <div class="pet-library-grid">
    <article v-for="pet in pets" :key="pet.id">
     <button type="button" class="pet-library-select" :aria-pressed="pet.asset?options.petAsset===pet.asset:options.petSheet===pet.sheet" @click="choose(pet)">
      <img v-if="pet.thumbnail" class="pet-thumbnail" :src="pet.thumbnail" alt=""/><span v-else class="pet-thumbnail" :style="{backgroundImage:'url('+pet.sheet+')',backgroundSize:'800% '+(pet.version===2?'1100%':'900%')}" aria-hidden="true"/>
      <span>{{pet.name}}</span><small>V{{pet.version}}<template v-if="pet.width"> · {{pet.width}}×{{pet.height}}</template></small>
     </button>
     <button type="button" class="pet-library-remove" :aria-label="t('移除 {0}',pet.name)" @click="remove(pet.id)"><X aria-hidden="true"/></button>
    </article>
   </div>
  </details>
  <label>{{t('角色大小')}} {{options.petScale}}%<input type="range" min="35" max="100" :value="options.petScale" @input="set('petScale',Number(value($event)))"/></label>
  <label>{{t('播放速度')}}<input type="number" min="4" max="16" :value="options.petFps" @change="set('petFps',Math.max(4,Math.min(16,Number(value($event))||8)))"/></label>
  <label>{{t('动作状态')}}<select :aria-label="t('动作状态')" :value="options.petState" @change="set('petState',value($event))"><option value="auto">{{t('跟随状态')}}</option><option v-for="(state,index) in petStates" :key="state" :value="state">{{t(petStateLabels[index])}}</option></select></label>
  <label>{{t('点击互动')}}<select :aria-label="t('点击互动')" :value="options.petInteraction" @change="set('petInteraction',value($event))"><option value="waving">{{t('挥手')}}</option><option value="jumping">{{t('跳跃')}}</option><option value="random">{{t('随机动作')}}</option></select></label>
  <label v-for="entry in [['petMotion','播放动画'],['petWander','自主走动'],['petFollow','跟随观察'],['petPixelated','像素显示']] as const" :key="entry[0]" class="check"><input type="checkbox" :checked="options[entry[0]]" @change="set(entry[0],($event.target as HTMLInputElement).checked)"/>{{t(entry[1] as Parameters<typeof t>[0])}}</label>
 </section>
</template>
<style scoped>
.pet-options{display:grid;gap:12px;min-width:0}
.pet-sandbox{height:180px;border:1px solid var(--border);border-radius:12px;background:var(--control);padding:8px}
label{display:grid;gap:6px;font-size:13px}.check{display:flex;align-items:center;gap:8px}

input[type=range]{padding:0;border:0}.pet-import{box-sizing:border-box;position:relative;display:flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:5px 10px;border:1px solid var(--border-strong);border-radius:8px;background:var(--control);color:var(--text);cursor:pointer;font-size:14px}.pet-import:hover{background:var(--control-hover)}.pet-import:focus-within{outline:2px solid var(--focus);outline-offset:2px}.pet-import input[type=file]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.pet-import:has(input:disabled){opacity:.45;cursor:default}.pet-import svg{width:16px;height:16px;flex:none}p{margin:0;font-size:12px;line-height:1.6;color:var(--muted)}.error{color:var(--danger-text)}
.pet-library{display:grid;gap:8px}.pet-library summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;padding:8px 0;font-size:13px}.pet-library small{color:var(--muted);font-size:10px}
.pet-library-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.pet-library-grid article{position:relative;min-width:0}
.pet-library-select{display:flex;flex-direction:column;align-items:center;gap:5px;width:100%;min-width:0;padding:8px;border:1px solid var(--border);border-radius:10px;background:var(--control)}
.pet-library-select[aria-pressed=true]{border-color:var(--accent);color:var(--accent)}
.pet-library-select>span:not(.pet-thumbnail){max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:11px}
.pet-thumbnail{display:block;width:48px;height:52px;background-repeat:no-repeat}
.pet-library-remove{position:absolute;right:1px;top:1px;display:grid;place-items:center;width:26px;height:26px;min-height:26px;padding:0;font-size:18px;border:0;background:var(--surface-solid);border-radius:8px;color:var(--muted)}
.pet-library-remove svg{width:14px;height:14px}
</style>
