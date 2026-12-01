<script setup lang="ts">
import type {MediaPreviewState} from "../../../shared/hub/media-card-layout";
import {computed,onMounted,onScopeDispose,ref,watch,type CSSProperties} from 'vue';
import {Pause,SkipBack,SkipForward} from '@lucide/vue';
import {t} from '../../../shared/i18n';
import {hubIcon} from '../hub-icons';
import {tileMetrics} from '../../../shared/hub/layout';
import {resolveBoardDesign,type HubAppearance} from '../../../shared/hub/design';
import type {ResolvedWidgetOptions} from '../../../shared/hub/options';
import {mediaCardLayout,mediaCopyLayout,type MediaRect} from '../../../shared/hub/media-card-layout';
const props=defineProps<{options:ResolvedWidgetOptions;keyTarget?:number;mediaPreview?:MediaPreviewState;align?:string;fontSize?:string;heading?:string;showLabel?:boolean;icon?:string;appearance?:HubAppearance}>(),host=ref<HTMLElement>(),bounds=ref({width:320,height:160});let observer:ResizeObserver|undefined;
onMounted(()=>{observer=new ResizeObserver(entries=>{const box=entries[0]?.contentRect;if(box)bounds.value={width:box.width,height:box.height};});if(host.value)observer.observe(host.value);});
onScopeDispose(()=>observer?.disconnect());
const inset=computed(()=>props.options.padding??Math.max(4,Math.min(24,tileMetrics(bounds.value.width,bounds.value.height,(props.fontSize||'normal') as 'normal'|'small'|'large',props.options.variant).inset+resolveBoardDesign(props.appearance).insetOffset)));
const headerHeight=computed(()=>Math.max(16,(props.options.titleFontSize??11)*1.2));
const ready=computed(()=>props.mediaPreview!=='empty');
const headerOffset=computed(()=>(props.showLabel||props.options.showIcon)&&bounds.value.height>=headerHeight.value+(ready.value?Math.max(87,(props.keyTarget??48)+21):40)?headerHeight.value+5:0);
const hasTrack=computed(()=>ready.value&&props.mediaPreview!=='no-title');
const sourceText=computed(()=>[ready.value&&props.options.mediaSource?'PC · MUSIC':'',props.options.subtitle].filter(Boolean).join(' · '));
const geometry=computed(()=>mediaCardLayout(bounds.value.width,bounds.value.height-headerOffset.value,inset.value,props.options.variant,props.options.mediaCoverShare,!ready.value?0:props.options.mediaButtons==='play'?1:3,props.options.mediaArtwork&&(props.mediaPreview??'artwork')==='artwork',props.options.mediaTimeline&&hasTrack.value,props.keyTarget));
const transport=ref<HTMLElement>();
watch([transport,()=>geometry.value.keys.width,()=>props.keyTarget,()=>props.options.mediaButtons],()=>{
 const row=transport.value,play=row?.querySelector<HTMLElement>('.primary');
 if(row&&play&&row.scrollWidth>row.clientWidth)row.scrollLeft=play.offsetLeft+(play.offsetWidth-row.clientWidth)/2;
},{flush:'post'});
const position=(rect:MediaRect):CSSProperties=>({left:rect.x+'px',top:rect.y+headerOffset.value+'px',width:rect.width+'px',height:rect.height+'px',display:rect.width>0&&rect.height>0?'flex':'none'});
const titleMaximum=computed(()=>!ready.value?16:props.options.valueFontSize??20*(props.fontSize==='small'?.82:props.fontSize==='large'?1.18:1));
const showLabels=computed(()=>props.options.showControlLabels&&geometry.value.keys.height>=44);
const titleLines=computed(()=>Math.min(props.options.mediaTitleLines,Math.max(1,Math.ceil(Array.from(texts.value.title).reduce((sum,char)=>sum+((char.codePointAt(0)||0)>0x2e80?1:.55),0)*titleMaximum.value/Math.max(1,geometry.value.copy.width)))));
const rows=computed(()=>mediaCopyLayout(geometry.value.copy.height,titleMaximum.value,titleLines.value,hasTrack.value&&props.options.mediaArtist,hasTrack.value&&props.options.mediaAlbum,!!sourceText.value,props.options.verticalAlign));
const texts=computed(()=>({title:hasTrack.value?t('夜间航线'):t(ready.value?'正在播放':'没有正在播放的媒体'),artist:hasTrack.value?t('北岸 · 微光'):'',album:hasTrack.value?t('专辑')+' · '+t('夜间航线'):''}));
const fields=computed(()=>{let y=geometry.value.copy.y+rows.value.top+(ready.value?rows.value.source:0);return props.options.mediaOrder.map(name=>{const h=rows.value[name],field={name,text:texts.value[name],rect:{x:geometry.value.copy.x,y,width:geometry.value.copy.width,height:h}};y+=h;return field;});});
function font(name:'title'|'artist'|'album',text:string,rect:MediaRect){
 if(name!=='title')return '11px';const width=Array.from(text).reduce((sum,char)=>sum+((char.codePointAt(0)||0)>0x2e80?1:.55),0);
 for(let size=titleMaximum.value;size>=12;size--){const lines=Math.max(1,Math.ceil(width*size/Math.max(1,rect.width)));if(lines<=props.options.mediaTitleLines&&size*1.12*lines<=rect.height)return size+'px';}return '12px';
}

</script>
<template><div ref="host" class="media-card" :class="[options.variant,{center:align==='center'}]">
 <div v-if="headerOffset>0" class="media-heading" :style="{left:inset+'px',top:inset+'px',width:bounds.width-inset*2+'px',height:headerHeight+'px',fontSize:(options.titleFontSize??11)+'px'}"><component v-if="options.showIcon" :is="hubIcon(icon||'music')"/><span v-if="showLabel">{{heading}}</span></div>
 <div class="cover" :class="{vinyl:options.variant==='media-vinyl'}" :style="position(geometry.cover)"><i/><span/></div>
 <small class="source field" :style="position({x:geometry.copy.x,y:geometry.copy.y+rows.top+(ready?0:rows.title),width:geometry.copy.width,height:rows.source})">{{sourceText}}</small>
 <div v-for="field in fields" :key="field.name" class="field" :class="field.name" :style="{...position(field.rect),fontSize:font(field.name,field.text,field.rect)}"><span :style="{'-webkit-line-clamp':field.name==='title'?Math.max(1,Math.min(options.mediaTitleLines,Math.floor(field.rect.height/(parseFloat(font(field.name,field.text,field.rect))*1.12)))):1}">{{field.text}}</span></div>
 <div class="timeline" :style="position(geometry.time)"><i/><small>{{options.mediaTimeMode==='remaining'?'−0:54':'2:40'}}</small><small>3:34</small></div>
 <div ref="transport" class="transport" :class="{labelled:showLabels}" :style="{...position(geometry.keys),'--media-key-width':(keyTarget??48)+'px','--media-key-radius':options.buttonShape==='square'?'4px':options.buttonShape==='pill'?'999px':'14px'}"><div v-if="options.mediaButtons==='full'" class="key"><span class="glyph"><SkipBack/></span><small v-if="showLabels">{{t('上一首')}}</small></div><div class="key primary"><span class="glyph"><Pause/></span><small v-if="showLabels">{{t('暂停')}}</small></div><div v-if="options.mediaButtons==='full'" class="key"><span class="glyph"><SkipForward/></span><small v-if="showLabels">{{t('下一首')}}</small></div></div>
</div></template>
<style scoped>
.media-heading{box-sizing:border-box;padding-inline:var(--header-inset,0px)}
.media-heading{position:absolute;display:flex;align-items:center;gap:6px;color:var(--custom-muted);font-weight:600;white-space:nowrap;overflow:hidden}.media-heading svg{width:16px;height:16px;flex:none;color:var(--widget-accent)}.media-heading span{overflow:hidden;text-overflow:ellipsis}.center .media-heading{justify-content:center}.media-card{position:relative;flex:1;min-width:0;min-height:0;width:100%;height:100%;overflow:hidden}.cover,.field,.timeline,.transport{position:absolute;box-sizing:border-box}.cover{border-radius:14px;overflow:hidden;background:linear-gradient(150deg,#b5c3b5,#789482 48%,#344d49);align-items:center;justify-content:center}.cover i{width:42%;aspect-ratio:1;border-radius:50%;position:absolute;left:30%;top:20%;background:#e4d8ab;box-shadow:0 0 35px #dcd6b740}.cover span{position:absolute;inset:62% -50% -70%;border-radius:50%;background:linear-gradient(135deg,#4e6460,#192e32);transform:rotate(-16deg)}.cover.vinyl{border-radius:50%;background:repeating-radial-gradient(#2a302a 0 2px,#3f493c 3px 4px)}.vinyl i{width:45%;top:28%;left:28%;background:#b8ba80}.vinyl i:after{content:'';position:absolute;inset:42%;background:#252c27;border-radius:50%}.vinyl span{display:none}.field{align-items:center;text-align:start;min-width:0;line-height:1.12;color:var(--custom-muted);overflow:hidden}.field>span{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.media-card.center .field{justify-content:center;text-align:center}.field.title{color:var(--custom-ink);font-weight:var(--font-weight,500);letter-spacing:-.025em}.source{font-size:10px;font-weight:600;letter-spacing:.055em;white-space:nowrap}.timeline{justify-content:space-between;align-items:end;padding-bottom:2px;color:var(--custom-muted);font-size:11px}.timeline:before,.timeline i{content:'';position:absolute;left:0;right:0;top:0;height:3px;border-radius:2px;background:var(--custom-muted);opacity:.22}.timeline i{right:26%;background:var(--widget-accent);opacity:1}.transport{align-items:center;overflow:auto;gap:0}.key{flex:1;min-width:var(--media-key-width,48px);height:100%;flex-direction:column;gap:3px;display:flex;align-items:center;justify-content:center;color:var(--custom-ink)}.key svg{width:22px;height:22px;flex:none}.glyph{width:48px;height:48px;display:flex;align-items:center;justify-content:center;flex:none;border-radius:var(--media-key-radius)}.primary>.glyph{background:var(--widget-accent);color:var(--widget-on-accent)}.labelled .glyph{width:18px;height:18px}.labelled .glyph svg{width:18px;height:18px}.labelled .key{border-radius:var(--media-key-radius)}.labelled .primary{background:var(--widget-accent);color:var(--widget-on-accent)}.labelled .primary>.glyph{background:transparent}.key small{font-size:11px;line-height:13px;max-width:calc(100% - 8px);white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
</style>
