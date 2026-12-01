<script setup lang="ts">
import {computed,onScopeDispose,ref,watch} from 'vue';
import {Upload,RotateCcw,Trash2} from '@lucide/vue';
import type {HubWidget} from '../../../shared/hub/model';
import {widgetOptions} from '../../../shared/hub/options';
import {t,displayMessage} from '../../../shared/i18n';
import {importHubImage} from '../composables/useHubImages';
import HubImagePreview from './HubImagePreview.vue';
const props=defineProps<{widget:HubWidget;background?:boolean}>();
const options=computed(()=>widgetOptions(props.widget)),loading=ref(false),issue=ref('');let revision=0;
watch(()=>props.widget.id,()=>{revision++;loading.value=false;issue.value='';});onScopeDispose(()=>revision++);
async function upload(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];input.value='';if(!file)return;const mark=++revision;loading.value=true;issue.value='';try{const image=await importHubImage(file);if(mark===revision)props.widget.options={...props.widget.options,imageAsset:image.id,imageScale:100,imageX:0,imageY:0};}catch(error){if(mark===revision)issue.value=displayMessage(error instanceof Error?error.message:String(error));}finally{if(mark===revision)loading.value=false;}}
function reset(){props.widget.options={...props.widget.options,imageFit:'cover',imageScale:100,imageX:0,imageY:0};}
function remove(){revision++;loading.value=false;issue.value='';const next={...props.widget.options};delete next.imageAsset;props.widget.options=next;}
function number(key:'imageScale'|'imageX'|'imageY',event:Event){props.widget.options={...props.widget.options,[key]:Number((event.target as HTMLInputElement).value)};}
</script>
<template>
 <section class="image-options" :aria-busy="loading">
  <strong v-if="background">{{t('伙伴背景图片')}}</strong>
  <label class="image-upload"><Upload aria-hidden="true"/>{{t(loading?'正在读取…':background?'选择背景图片':'选择图片')}}<input type="file" accept="image/png,image/jpeg,image/webp,image/bmp,image/gif,.jpg,.jpeg,.png,.webp,.bmp,.gif" :disabled="loading" :aria-label="t(background?'选择背景图片':'选择图片')" @change="upload"/></label>
  <p class="image-limits">{{t('支持 PNG、JPEG、WebP、BMP（不超过 2.5 MB）及 GIF（不超过 3.5 MB），宽高均不超过 1000 像素。')}}</p>
  <p v-if="issue" class="error" role="alert">{{issue}}</p>
  <template v-if="options.imageAsset">
   <div class="image-stage" :style="{aspectRatio:widget.size.replace('x',' / '),width:`min(100%,${300*Number(widget.size[0])/Number(widget.size[2])}px)`}"><HubImagePreview :widget="widget" interactive hide-label/></div>
   <p class="image-limits">{{t('拖动图片调整位置，预览与手机使用相同显示规则。')}}</p>
   <label>{{t('图片显示')}}<select :aria-label="t('图片显示')" :value="options.imageFit" @change="widget.options={...widget.options,imageFit:($event.target as HTMLSelectElement).value as 'cover'|'contain'}"><option value="cover">{{t('铺满裁切')}}</option><option value="contain">{{t('完整显示')}}</option></select></label>
   <label v-for="row in [['imageScale','图片缩放',25,400],['imageX','水平位置',-100,100],['imageY','垂直位置',-100,100]] as const" :key="row[0]">{{t(row[1])}} <output>{{options[row[0]]}}%</output><input type="range" :aria-label="t(row[1])" :min="row[2]" :max="row[3]" :value="options[row[0]]" @input="number(row[0],$event)"/></label>
   <div class="image-actions"><button type="button" @click="reset"><RotateCcw aria-hidden="true"/>{{t('重置图片位置')}}</button><button type="button" @click="remove"><Trash2 aria-hidden="true"/>{{t('移除图片')}}</button></div>
  </template>
 </section>
</template>
<style scoped>
.image-options{display:grid;gap:10px;min-width:0}.image-options strong{font-size:13px}.image-options label{display:grid;gap:6px;font-size:13px}.image-options output{float:right;color:var(--muted)}.image-options .image-upload{position:relative;display:flex;align-items:center;justify-content:center;gap:7px;min-height:36px;border:1px solid var(--border-strong);border-radius:8px;background:var(--control);cursor:pointer}.image-upload input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}.image-upload:focus-within{outline:2px solid var(--focus);outline-offset:2px}.image-upload svg,.image-actions svg{width:16px;height:16px;flex:none}.image-limits,.error{margin:0;font-size:12px;line-height:1.6;color:var(--muted)}.error{color:var(--danger-text)}.image-stage{min-height:0;justify-self:center;overflow:hidden;border-radius:12px;background:var(--control);border:1px solid var(--border)}.image-actions{display:flex;flex-wrap:wrap;gap:8px}.image-actions button{display:flex;align-items:center;gap:6px}.image-options input[type=range]{padding:0;border:0}
</style>
