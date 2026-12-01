<script setup lang="ts">
import {invoke as nativeInvoke} from '@tauri-apps/api/core';
import HubDeviceImport from './HubDeviceImport.vue';
import HubStorageInfo from './HubStorageInfo.vue';
import {displayHubPlanId,type HubPlan} from '../../../shared/hub/library';
import type {MediaPreviewState} from "../../../shared/hub/media-card-layout";
import {computed,nextTick,onMounted,onScopeDispose,reactive,ref,shallowRef,watch} from 'vue';
import {Activity,Monitor,Keyboard,Clock,FileText,Volume2,Play,Plus,Trash2,Copy,Save,RefreshCw,ArrowLeft,ArrowRight,ArrowUp,ArrowDown,X,Layers,Settings2,Upload,Download,FileInput,FileOutput,Smartphone,Undo2,Redo2,MoreHorizontal,ChevronDown,ListFilter,Move,Ban,Pencil,ArrowDownRight,PanelRightClose,PanelRightOpen} from '@lucide/vue';
import {t,displayMessage} from '../../../shared/i18n';
import {shortcutIconNames,shortcutIconLabels} from '../../../shared/hub/icons';
import {metrics,metricNames,parseHub,newWidget,defaultHub,viewHub,type HubWidget} from '../../../shared/hub/model';
import {supportedSizes,widgetSizes} from '../../../shared/hub/grid';
import {compactDropCell} from '../hub-drag-layout';
import {flowLayout} from '../../../shared/hub/flow-layout';
import {HUB_UNIT,gridSpan,fixedGrid,fixedWidget} from '../../../shared/hub/grid-layout';
import {exportPetPlan,importPetPlan,importedPlanName,planPackageLimit} from '../composables/hub-plan-package';
import {useHubEditor} from '../composables/useHubEditor';
import {resolveBoardDesign,resolveTileColors,hasWidgetBorder,mixColor} from '../../../shared/hub/design';
import {displayHubTitle} from '../../../shared/hub/labels';
import {hubIcon} from '../hub-icons';
import {stylesFor,restyleWidget,layoutDefinition,type WidgetKind} from '../../../shared/hub/styles';
import {widgetOptions} from '../../../shared/hub/options';
import HubBoardAppearance from './HubBoardAppearance.vue';
import HubDeepOptions from './HubDeepOptions.vue';
import HubWidgetOptions from './HubWidgetOptions.vue';
import HubWidgetPreview from './HubWidgetPreview.vue';
import HubCommandEditor from './HubCommandEditor.vue';
import '../hub-editor-controls.css';
const props=defineProps<{active:boolean}>(),e=reactive(useHubEditor({independentOrientations:true}));
const mediaPreview=ref<MediaPreviewState>("artwork");
const syncScope=ref<'all'|'current'>('all');try{if(localStorage.getItem('plumelink-hub-sync-scope')==='current')syncScope.value='current';}catch{}
watch(syncScope,value=>{try{localStorage.setItem('plumelink-hub-sync-scope',value);}catch{}});
function savePlan(){return e.save('local');}
function saveAndSync(){return e.save(syncScope.value);}
const showRaw=ref(false);let packageEpoch=0;
function importedDevice(plans:HubPlan[]){if(e.importPlans(plans)){modal.value='';e.notice=t('方案已加入草稿，请保存，或保存并同步至手机。');}}

const workspace=ref<HTMLElement>(),inspectorPanel=ref<HTMLElement>(),toolsMenu=ref<HTMLDetailsElement>();
const inspector=ref<'widget'|'board'>('widget'),inspectorOpen=ref(true),previewZoom=ref('fit');
const boardDesign=computed(()=>resolveBoardDesign(e.view?.appearance));
const boardCanvasStyle=computed(()=>({...canvasStyle.value,background:boardDesign.value.canvas,color:boardDesign.value.canvasInk,colorScheme:boardDesign.value.dark?'dark':'light','--text':boardDesign.value.canvasInk,'--muted':boardDesign.value.canvasMuted,'--secondary':boardDesign.value.canvasMuted,'--accent':boardDesign.value.accent,'--border':boardDesign.value.edge,'--surface':boardDesign.value.surface,'--surface-solid':boardDesign.value.surface,'--control':boardDesign.value.surface,'--control-hover':mixColor(boardDesign.value.surface,boardDesign.value.accent,.10),'--control-active':mixColor(boardDesign.value.surface,boardDesign.value.accent,.18),'--focus':boardDesign.value.accent,borderColor:boardDesign.value.edge,gap:previewGrid.value.gap+'px','--border-strong':boardDesign.value.edge,'--hub-shadow':boardDesign.value.shadow?`0 ${boardDesign.value.shadow*previewGrid.value.scale}px ${boardDesign.value.shadow*4*previewGrid.value.scale}px #00000018`:'none'}));
const kinds=[{kind:'metric',label:'监控组件',icon:Activity},{kind:'action',label:'操作按钮',icon:Keyboard},{kind:'clock',label:'时钟',icon:Clock},{kind:'text',label:'文字卡片',icon:FileText},{kind:'media',label:'媒体控制',icon:Play},{kind:'volume',label:'音量',icon:Volume2},{kind:'system',label:'复合监控',icon:Activity},{kind:'launcher',label:'应用启动器',icon:Layers},{kind:'connection',label:'电脑连接',icon:Monitor},{kind:'timer',label:'专注计时',icon:Clock},{kind:'pet',label:'桌面伙伴',icon:Layers},{kind:'image',label:'图片',icon:Layers},{kind:'calendar',label:'日历',icon:Layers},{kind:'countdown',label:'日期倒数',icon:Clock},{kind:'dpad',label:'方向控制',icon:Keyboard}] as const;
const pickerKind=ref<WidgetKind>('metric'),showExisting=ref(false),libraryNewPage=ref(false),addPosition=ref<{x:number;y:number}>();
const styleSamples=computed(()=>new Map(stylesFor(pickerKind.value).map(style=>[style.id,newWidget(pickerKind.value,t(kinds.find(k=>k.kind===pickerKind.value)!.label),style.id)])));
const stylePreview=(id:string)=>styleSamples.value.get(id)!;
function thumbStyle(id:string){const [columns,rows]=widgetSizes[stylePreview(id).size],width=gridSpan(columns,HUB_UNIT,boardDesign.value.gap),height=gridSpan(rows,HUB_UNIT,boardDesign.value.gap);return {width:width+'px',height:height+'px',transform:`translate(-50%,-50%) scale(${Math.min(180/width,120/height)})`};}
const sizeGroups=computed(()=>{if(!e.draft)return [];const legal=supportedSizes(e.draft.kind).filter(size=>widgetSizes[size][0]<=(e.wide?8:4)&&widgetSizes[size][1]<=(e.wide?4:8));const preferred=new Set(layoutDefinition(e.draft)?.recommendedSizes||[]);return [{label:'推荐尺寸' as const,sizes:legal.filter(size=>preferred.has(size))},{label:'其它尺寸' as const,sizes:legal.filter(size=>!preferred.has(size))}].filter(group=>group.sizes.length);});
const available=computed(()=>e.plan?.document.mode==='separate'?(e.plan.document.pages.find(p=>p.id===e.page?.id)?.widgets||[]).filter(w=>!e.page?.widgets.some(v=>v.id===w.id)):[]);
const previewDevice=ref('phone'),previewDimensions=computed(()=>{const size=previewDevice.value==='tablet'?[800,1200]:previewDevice.value==='tall'?[412,900]:[360,720];return e.wide?[size[1],size[0]]:size;});
const previewViewport=ref<HTMLElement>(),previewWidth=ref(360),previewHeight=ref(720);let previewObserver:ResizeObserver|undefined;
watch(previewViewport,element=>{previewObserver?.disconnect();if(!element)return;const measure=()=>{previewWidth.value=element.clientWidth;previewHeight.value=element.clientHeight;};measure();previewObserver=new ResizeObserver(measure);previewObserver.observe(element);});
onScopeDispose(()=>previewObserver?.disconnect());
const previewScale=computed(()=>previewZoom.value==='fit'?Math.min(1,previewWidth.value/previewDimensions.value[0],previewHeight.value/previewDimensions.value[1]):Number(previewZoom.value));
const previewFrameStyle=computed(()=>({width:Math.max(previewWidth.value,previewDimensions.value[0]*previewScale.value)+'px',height:previewDimensions.value[1]*previewScale.value+'px'}));
const previewGrid=computed(()=>{
  const width=previewDimensions.value[0]-22,height=previewDimensions.value[1]-22,columns=e.wide?8:4,rows=e.wide?4:8;
  if(!compactLayout.value)return fixedGrid(width,height,columns,rows,boardDesign.value.gap);
  const scale=fitFlow(compactLayout.value),cell=HUB_UNIT*scale,gap=boardDesign.value.gap*scale,step=cell+gap;
  const boardWidth=columns*step-gap,boardHeight=rows*step-gap;
  return {cell,gap,step,scale,width:boardWidth,height:boardHeight,left:Math.max(0,(width-boardWidth)/2),top:Math.max(0,(height-boardHeight)/2)};
});
const editingCells=ref(false),dragging=ref(false),previewCanvas=ref<HTMLElement>();
const modeScroll={preview:0,grid:0};
function toggleGrid(){
  const canvas=previewCanvas.value;if(canvas)modeScroll[editingCells.value?'grid':'preview']=canvas.scrollTop;
  editingCells.value=!editingCells.value;
  nextTick(()=>{if(canvas)canvas.scrollTop=modeScroll[editingCells.value?'grid':'preview'];});
}
watch([()=>e.page?.id,()=>e.wide,()=>e.page?.compact],()=>{editingCells.value=false;modeScroll.preview=modeScroll.grid=0;});
const compactLayout=computed(()=>e.page?.compact&&e.page.widgets.length?flowLayout(e.page.widgets,e.wide?8:4,boardDesign.value.gap):undefined);
const flow=computed(()=>editingCells.value?undefined:compactLayout.value);
function fitFlow(layout:ReturnType<typeof flowLayout>){
  const widthScale=(previewDimensions.value[0]-26)/layout.width;
  const heightScale=(previewDimensions.value[1]-18)/layout.fitHeight;
  return e.wide&&heightScale>=widthScale*.90?Math.min(widthScale,heightScale):widthScale;
}
const flowScale=computed(()=>flow.value?fitFlow(flow.value):1);
function flowOrigin(layout:ReturnType<typeof flowLayout>,scale=fitFlow(layout)){
  return {left:(previewDimensions.value[0]-2-layout.width*scale)/2,
    top:Math.max(8,(previewDimensions.value[1]-2-layout.height*scale)/2)};
}
const flowOffset=computed(()=>flow.value?flowOrigin(flow.value):{left:0,top:0});
function tileScale(widget:HubWidget){
  const frame=flow.value?.frames[widget.id];
  return frame?flowScale.value:previewGrid.value.scale;
}
const canvasStyle=computed(()=>({'--columns':e.wide?8:4,'--rows':e.wide?4:8,width:previewDimensions.value[0]+'px',height:previewDimensions.value[1]+'px',gridTemplateColumns:`repeat(${e.wide?8:4},${previewGrid.value.cell}px)`,gridTemplateRows:`repeat(${e.wide?4:8},${previewGrid.value.cell}px)`,transform:`translateX(-50%) scale(${previewScale.value})`}));
function fixedWidgetStyle(widget:Pick<HubWidget,'id'|'size'>){
  const frame=flow.value?.frames[widget.id];
  if(frame){
    const scale=flowScale.value;
    return {position:'absolute' as const,left:flowOffset.value.left+frame.x*scale+'px',top:flowOffset.value.top+frame.y*scale+'px',width:frame.width*scale+'px',height:frame.height*scale+'px'};
  }
  const [columns,rows]=widgetSizes[widget.size],size=fixedWidget(previewGrid.value,columns,rows);return {width:size.width+'px',height:size.height+'px'};}
function widgetDesignStyle(widget:HubWidget){const [columns,rows]=widgetSizes[widget.size],frame=flow.value?.frames[widget.id],grid=previewGrid.value,box=fixedWidget(grid,columns,rows);return {width:(frame?frame.width:box.width/grid.scale)+'px',height:(frame?frame.height:box.height/grid.scale)+'px',transform:`scale(${tileScale(widget)})`};}
const managerKind=ref(''),planQuery=ref('');
const filteredPlans=computed(()=>e.library.plans.filter(plan=>(plan.name+' '+plan.id+' '+displayHubPlanId(plan.id)).toLocaleLowerCase().includes(planQuery.value.trim().toLocaleLowerCase())));
const managerQuery=ref(''),managerPage=ref(''),copyTarget=ref(''),styleQuery=ref('');
const filteredStyles=computed(()=>stylesFor(pickerKind.value).filter(style=>(t(style.title as Parameters<typeof t>[0])+' '+t(style.description as Parameters<typeof t>[0])).toLocaleLowerCase().includes(styleQuery.value.trim().toLocaleLowerCase())));
const alternateView=computed(()=>e.plan?viewHub(e.plan.document,!e.wide):undefined);
const managedWidgets=computed(()=>e.plan?.document.pages.flatMap(page=>page.widgets.map(widget=>({pageId:page.id,pageTitle:page.title,widget,alternate:alternateView.value?.pages.find(p=>p.id===page.id)?.widgets.find(w=>w.id===widget.id),current:e.view?.pages.find(p=>p.id===page.id)?.widgets.find(w=>w.id===widget.id)}))).filter(entry=>!!entry.current&&(!managerPage.value||entry.pageId===managerPage.value)&&(!managerKind.value||entry.widget.kind===managerKind.value)&&[label(entry.widget),entry.pageTitle,t(kinds.find(k=>k.kind===entry.widget.kind)!.label)].join(' ').toLocaleLowerCase().includes(managerQuery.value.trim().toLocaleLowerCase()))||[]);
function manageWidgets(){if(!commitDraft())return;managerQuery.value='';managerPage.value='';managerKind.value='';e.error='';openModal('manager');}
function managePlans(){if(!commitDraft())return;planQuery.value='';openModal('plans');}
function selectPlan(id:string){if(e.choose(id))modal.value='';}
function duplicateManagedPlan(id:string){if(e.choose(id))e.duplicatePlan();}
function deleteManagedPlan(id:string){if(e.choose(id))openModal('delete-plan');}
function switchWidget(event:Event){
  changeSelection(event,id=>{
    const widget=e.page?.widgets.find(widget=>widget.id===id);
    return !!widget&&e.edit(widget);
  },e.draft?.id||'');
}
function locateManaged(entry:{pageId:string;widget:HubWidget},close=true){if(!commitDraft())return false;e.choosePage(entry.pageId);if(!e.page?.widgets.some(w=>w.id===entry.widget.id))e.orient(!e.wide);const widget=e.page?.widgets.find(w=>w.id===entry.widget.id);if(!widget)return false;e.edit(widget);inspector.value='widget';if(close){focusAdded=true;modal.value='';}return true;}
function restoreManaged(entry:{pageId:string;widget:HubWidget}){if(!commitDraft())return;e.choosePage(entry.pageId);e.includeWidget(entry.widget.id);}
function removeManaged(entry:{pageId:string;widget:HubWidget}){if(locateManaged(entry,false))e.removeWidget();}
const modal=ref(''),json=ref(''),pageName=ref(''),pageInterval=ref(1),pageCompact=ref(false),renameDraft=ref(''),modalElement=ref<HTMLElement>();
let previousFocus:HTMLElement|undefined,focusAdded=false;
function resolved(widget:HubWidget){return widgetOptions(e.draft?.id===widget.id?e.draft:widget,e.view?.appearance);}
function widgetBorder(widget:HubWidget){const current=e.draft?.id===widget.id?e.draft:widget,options=resolved(current);return resolveTileColors(boardDesign.value,current.tone,options.surface,options).border;}
function icon(name:string){return hubIcon(name);}function label(widget:HubWidget){return displayHubTitle(widget.title);}
function commitDraft(){return !e.draft||e.applyWidget();}
function selectWidget(widget:HubWidget){if(e.edit(widget)){inspector.value='widget';inspectorOpen.value=true;}}
function closeInspector(){if(e.clearSelection())inspector.value='widget';}
const planNameInput=ref<HTMLInputElement>();
async function renameCurrentPlan(){
  closeTools();if(!e.plan||!commitDraft())return;
  renameDraft.value=e.plan.name;openModal('rename-plan');await nextTick();planNameInput.value?.select();
}
function renamePlan(){
  const name=renameDraft.value.trim();
  if(!name||name.length>48||/[\x00-\x1f\x7f]/.test(name)){e.error=t('名称需为 1–48 个可见字符。');return;}
  planName.value=name;renamingPlan='';modal.value='';
}
let renamingPlan='';
const planName=computed({
  get:()=>e.plan?.name??'',
  set(value:string){
    if(!e.plan||e.busy||value===e.plan.name)return;
    if(renamingPlan!==e.plan.id){e.checkpoint();renamingPlan=e.plan.id;}
    e.plan.name=value;e.changed();
  },
});
async function showBoard(){if(commitDraft()){inspector.value='board';inspectorOpen.value=true;await nextTick();if(inspectorPanel.value)inspectorPanel.value.scrollTop=0;}}
watch([()=>e.page?.id,()=>e.view?.pages.map(p=>p.id).join(',')],()=>{
  if(!e.view?.pages.some(p=>p.id===copyTarget.value&&p.id!==e.page?.id))
    copyTarget.value=e.view?.pages.find(p=>p.id!==e.page?.id)?.id||'';
},{immediate:true});
watch(()=>e.draft?.id,async id=>{mediaPreview.value="artwork";if(id){inspector.value='widget';inspectorOpen.value=true;}await nextTick();if(inspectorPanel.value)inspectorPanel.value.scrollTop=0;});
watch(()=>e.plan?.id,()=>{inspector.value='widget';if(inspectorPanel.value)inspectorPanel.value.scrollTop=0;});
watch(()=>props.active,active=>{if(active)void e.load(true);},{immediate:true});
function changeSelection(event:Event,change:(id:string)=>boolean,current:string){
  const select=event.target as HTMLSelectElement;
  if(!change(select.value))select.value=current;
}
function closeTools(){if(toolsMenu.value)toolsMenu.value.open=false;}
function openModal(value:string){closeTools();e.error='';modal.value=value;}
function openLibrary(cell?:number){if(!commitDraft())return;e.error='';showExisting.value=false;styleQuery.value='';libraryNewPage.value=e.occupied>=32;addPosition.value=cell?{x:(cell-1)%(e.wide?8:4),y:Math.floor((cell-1)/(e.wide?8:4))}:undefined;openModal('library');}
function pickKind(kind:WidgetKind){pickerKind.value=kind;styleQuery.value='';showExisting.value=false;e.error='';void nextTick(()=>modalElement.value?.querySelector('.hub-style-list')?.scrollTo({top:0}));}
function clearStyleSearch(){styleQuery.value='';void nextTick(()=>modalElement.value?.querySelector<HTMLInputElement>('.hub-style-search')?.focus());}
function addPicked(style:string){if(e.addWidget(pickerKind.value,t(kinds.find(k=>k.kind===pickerKind.value)!.label),style,{position:addPosition.value,newPage:libraryNewPage.value})){focusAdded=true;modal.value='';}}
function restoreWidget(id:string){if(e.includeWidget(id)){focusAdded=true;modal.value='';}}
function newBlank(){const doc=defaultHub();doc.pages[0].widgets=[];doc.pages[0].portrait=[];doc.pages[0].landscape=[];closeTools();e.addPlan(t('空白方案'),doc);}
function changeStyle(id:string){if(e.draft){e.draft=restyleWidget(e.draft,id);commitDraft();}}
function cellOccupied(cell:number){const x=(cell-1)%(e.wide?8:4),y=Math.floor((cell-1)/(e.wide?8:4));return e.page?.widgets.some(w=>{const [width,height]=widgetSizes[w.size];return x>=w.x&&x<w.x+width&&y>=w.y&&y<w.y+height;});}
type Grip={id:string;x:number;y:number;startX:number;startY:number;lastX:number;lastY:number;scrollX:number;scrollY:number;canvasLeft:number;canvasTop:number;resize:boolean;pointer:number;button:HTMLElement};
let grip:Grip|undefined,skipClick=false;
type DropPreview={id:string;x:number;y:number;size:HubWidget['size'];positions:Map<string,HubWidget>|null};
const dropPreview=shallowRef<DropPreview>();
function endDrag(cancelled:unknown=true){
  const old=grip;
  grip=undefined;dragging.value=false;dropPreview.value=undefined;
  if(old){if(cancelled)skipClick=true;if(old.button.hasPointerCapture(old.pointer))old.button.releasePointerCapture(old.pointer);}
}
function cancelPointer(event:PointerEvent){if(grip?.pointer===event.pointerId)endDrag();}
function visibilityChanged(){if(document.hidden)endDrag();}
watch([()=>e.page,()=>props.active,previewDevice,previewWidth,previewHeight,previewZoom,editingCells,modal,()=>e.busy,()=>boardDesign.value.gap],endDrag,{flush:'sync'});
onScopeDispose(endDrag);
function beginDrag(event:PointerEvent,id:string,resize=false){
  if(!event.isPrimary||event.button!==0||e.busy)return;
  endDrag();skipClick=false;
  const button=(event.currentTarget as HTMLElement).closest('button')!;
  button.focus({preventScroll:true});
  const rect=button.getBoundingClientRect(),canvas=button.closest<HTMLElement>('.hub-canvas')!;
  grip={id,resize,x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height,
    startX:event.clientX,startY:event.clientY,lastX:event.clientX,lastY:event.clientY,scrollX:canvas.scrollLeft,scrollY:canvas.scrollTop,canvasLeft:canvas.getBoundingClientRect().left,canvasTop:canvas.getBoundingClientRect().top,pointer:event.pointerId,button};
  try{button.setPointerCapture(event.pointerId);}catch{endDrag();}
}
function hoverTarget(event:Pick<PointerEvent,'pointerId'|'clientX'|'clientY'|'currentTarget'>){
  const anchor=grip;
  if(!anchor||event.pointerId!==anchor.pointer||e.busy)return;
  anchor.lastX=event.clientX;anchor.lastY=event.clientY;
  if(!dragging.value&&Math.hypot(event.clientX-anchor.startX,event.clientY-anchor.startY)<5)return;
  dragging.value=true;skipClick=true;
  const widget=e.draft?.id===anchor.id?e.draft:e.page?.widgets.find(w=>w.id===anchor.id);
  if(!widget)return;
  const element=event.currentTarget as HTMLElement,rect=element.getBoundingClientRect(),scale=rect.width/element.offsetWidth;
  if(!anchor.resize&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)){
    dropPreview.value=undefined;return;
  }
  const [w,h]=widgetSizes[widget.size],grid=previewGrid.value,size=fixedWidget(grid,w,h);
  if(anchor.resize){
    const columns=e.wide?8:4,rows=e.wide?4:8;
    const frame=flow.value?.frames[widget.id];
    const stepX=frame?(HUB_UNIT+boardDesign.value.gap)*flowScale.value:grid.step;
    const stepY=stepX;
    const deltaX=(event.clientX-anchor.startX-rect.left+anchor.canvasLeft)/scale+element.scrollLeft-anchor.scrollX;
    const deltaY=(event.clientY-anchor.startY-rect.top+anchor.canvasTop)/scale+element.scrollTop-anchor.scrollY;
    const width=Math.max(1,Math.min(columns-widget.x,w+Math.round(deltaX/stepX)));
    const height=Math.max(1,Math.min(rows-widget.y,h+Math.round(deltaY/stepY)));
    const requested=(width+'x'+height) as HubWidget['size'];
    const last=dropPreview.value;
    if(last&&last.id===widget.id&&last.x===widget.x&&last.y===widget.y&&last.size===requested)return last;
    const placed=supportedSizes(widget.kind).includes(requested)?e.previewMove(widget.id,widget.x,widget.y,requested):null;
    return dropPreview.value={id:widget.id,x:widget.x,y:widget.y,size:requested,positions:placed?new Map(placed.map(w=>[w.id,w])):null};
  }
  const cell=(client:number,start:number,inset:number,span:number,extent:number,grip:number,tracks:number,scroll:number)=>{
    const offset=(client-start)/scale+scroll-11-inset-grip*extent;
    return Math.max(0,Math.min(tracks-span,Math.round(offset/grid.step)));
  };
  const compact=flow.value?compactDropCell(e.page!.widgets,flow.value.frames,{
    x:((event.clientX-rect.left)/scale+element.scrollLeft-element.clientLeft-flowOffset.value.left)/flowScale.value,
    y:((event.clientY-rect.top)/scale+element.scrollTop-element.clientTop-flowOffset.value.top)/flowScale.value,
  },widget.size,anchor,e.wide?8:4,e.wide?4:8,boardDesign.value.gap):null;
  const x=compact?.x??cell(event.clientX,rect.left,grid.left,w,size.width,anchor.x,e.wide?8:4,element.scrollLeft);
  const y=compact?.y??cell(event.clientY,rect.top,grid.top,h,size.height,anchor.y,e.wide?4:8,element.scrollTop);
  const last=dropPreview.value;
  if(last&&last.x===x&&last.y===y&&last.id===anchor.id&&last.size===widget.size)return last;
  const placed=e.previewMove(widget.id,x,y);
  return dropPreview.value={id:widget.id,x,y,size:widget.size,positions:placed?new Map(placed.map(w=>[w.id,w])):null};
}
function scrollPreview(event:Event){
  const source=event.currentTarget as HTMLElement,canvas=source.matches('.hub-canvas')?source:source.querySelector<HTMLElement>('.hub-canvas');
  if(grip&&dragging.value&&canvas)hoverTarget({pointerId:grip.pointer,clientX:grip.lastX,clientY:grip.lastY,currentTarget:canvas});
}
function finishDrag(event:PointerEvent){
  if(grip?.pointer!==event.pointerId)return;
  const target=hoverTarget(event);
  if(target?.positions&&e.move(target.id,target.x,target.y,grip?.resize?target.size:undefined)){
    const moved=e.page?.widgets.find(w=>w.id===target.id);
    if(moved&&e.edit(moved))inspector.value='widget';
  }
  endDrag(false);
}
function changeSize(event:Event){
  const widget=e.draft,select=event.target as HTMLSelectElement;
  if(!widget)return;
  const size=select.value as HubWidget['size'],dimensions=widgetSizes[size];
  if(!dimensions||!supportedSizes(widget.kind).includes(size)){select.value=widget.size;return;}
  const [w,h]=dimensions;
  if(!e.move(widget.id,Math.min(widget.x,(e.wide?8:4)-w),Math.min(widget.y,(e.wide?4:8)-h),size))select.value=widget.size;
}
function tooLarge(size:HubWidget['size']){
  if(!e.draft)return true;
  const [w,h]=widgetSizes[size],[oldW,oldH]=widgetSizes[e.draft.size];
  return w*h>32-e.occupied+oldW*oldH;
}
function clickWidget(event:MouseEvent,widget:HubWidget){
  if(skipClick&&event.detail){skipClick=false;return;}
  selectWidget(widget);
}
function gridPosition(widget:Pick<HubWidget,'x'|'y'|'size'>){
  const grid=previewGrid.value,[columns,rows]=widgetSizes[widget.size];return {gridColumn:(widget.x+1)+' / span '+columns,gridRow:(widget.y+1)+' / span '+rows,position:'absolute' as const,left:10+grid.left+widget.x*grid.step+'px',top:10+grid.top+widget.y*grid.step+'px'};
}
function emptyCellStyle(cell:number){const grid=previewGrid.value;return {...gridPosition({x:(cell-1)%(e.wide?8:4),y:Math.floor((cell-1)/(e.wide?8:4)),size:'1x1'}),width:grid.cell+'px',height:grid.cell+'px'};}
function displayedPosition(widget:HubWidget){
  const preview=dropPreview.value;
  const position=gridPosition((preview?.id!==widget.id&&preview?.positions?.get(widget.id))||widget);
  return flow.value?{gridColumn:position.gridColumn,gridRow:position.gridRow}:position;
}
const dropTargetStyle=computed(()=>{
  const target=dropPreview.value;if(!target)return {};
  if(!flow.value)return {...gridPosition(target),...fixedWidgetStyle(target)};
  const candidate=target.positions?flowLayout([...target.positions.values()],e.wide?8:4,boardDesign.value.gap):undefined;
  const original=e.page?.widgets.find(widget=>widget.id===target.id),base=flow.value.frames[target.id];
  let frame=candidate?.frames[target.id];
  if(!frame&&base&&original){const [nw,nh]=widgetSizes[target.size];frame={...base,width:gridSpan(nw,HUB_UNIT,boardDesign.value.gap),height:gridSpan(nh,HUB_UNIT,boardDesign.value.gap)};}
  if(!frame)return {};
  const layout=candidate??flow.value,scale=fitFlow(layout),origin=flowOrigin(layout,scale);
  return {position:'absolute' as const,left:origin.left+frame.x*scale+'px',top:origin.top+frame.y*scale+'px',width:frame.width*scale+'px',height:frame.height*scale+'px'};
});
const moveDirections=[
  {label:'左移',icon:ArrowLeft,dx:-1,dy:0},{label:'上移',icon:ArrowUp,dx:0,dy:-1},
  {label:'下移',icon:ArrowDown,dx:0,dy:1},{label:'右移',icon:ArrowRight,dx:1,dy:0},
] as const;
function insideGrid(widget:HubWidget,dx:number,dy:number){
  const [width,height]=widgetSizes[widget.size],x=widget.x+dx,y=widget.y+dy;
  return x>=0&&y>=0&&x+width<=(e.wide?8:4)&&y+height<=(e.wide?4:8);
}
function nudge(widget:HubWidget,dx:number,dy:number){
  if(insideGrid(widget,dx,dy))e.move(widget.id,widget.x+dx,widget.y+dy);
}
function metricChanged(){if(e.draft&&!['cpu','memory','disk'].includes(e.draft.metric)&&['bar','ring'].includes(e.draft.presentation))e.draft.presentation='value';}
function pageSettings(){if(!e.page||!commitDraft())return;pageName.value=e.page.title;pageInterval.value=e.page.interval;pageCompact.value=!!e.page.compact;openModal('page');}
async function importPlan(){if(e.busy)return;e.busy=true;try{const document=await importPetPlan(json.value);if(!document)throw Error('invalid');e.busy=false;if(e.addPlan(importedPlanName(json.value,t('导入的方案')),document))modal.value='';}catch{e.error=t('HuB 配置超出限制或包含无效内容。');}finally{e.busy=false;}}
async function exportPlan(){if(!commitDraft()||!e.plan||e.busy)return;e.busy=true;try{json.value=await exportPetPlan(e.plan.document,e.plan.name);openModal('export');}catch{e.error=t('HuB 配置超出限制或包含无效内容。');}finally{e.busy=false;}}
async function importFile(event:Event){
 const input=event.target as HTMLInputElement,file=input.files?.[0];input.value='';if(!file||e.busy)return;const mark=++packageEpoch;e.busy=true;e.error='';
 try{if(file.size>planPackageLimit)throw Error(t('HuB 配置超出限制或包含无效内容。'));const source=await file.text(),document=await importPetPlan(source);if(mark!==packageEpoch)return;if(!document)throw Error(t('HuB 配置超出限制或包含无效内容。'));const fallback=file.name.replace(/(?:\.plumelink-hub)?\.json$/i,'').slice(0,48).replace(/[\uD800-\uDBFF]$/,'')||t('导入的方案');e.busy=false;if(e.addPlan(importedPlanName(source,fallback),document))modal.value='';}
 catch(error){if(mark===packageEpoch)e.error=error instanceof Error?error.message:String(error);}finally{if(mark===packageEpoch)e.busy=false;}
}
async function exportFile(){if(e.busy||!e.plan)return;e.busy=true;try{const path=await nativeInvoke<string|null>('hub_resource_action',{request:{action:'export-file',name:e.plan.name,source:json.value}});if(path){modal.value='';e.notice=t('方案文件已保存。');}}catch(error){e.error=error instanceof Error?error.message:String(error);}finally{e.busy=false;}}
async function copy(){try{await navigator.clipboard.writeText(json.value);e.notice=t('已复制');}catch{e.error=t('复制失败，请手动选择并复制。');}}
function removePlan(){e.removePlan();modal.value='';}
function reload(){closeTools();if(e.dirty)modal.value='reload';else void e.load();}
let inertRoot:HTMLElement|null=null,previousInert=false;
function restoreBackground(){if(inertRoot){inertRoot.inert=previousInert;inertRoot=null;}}onScopeDispose(restoreBackground);
watch(modal,async (value,previous)=>{if(!value&&(previous==='import'||previous==='export')){packageEpoch++;json.value='';showRaw.value=false;e.busy=false;}if(value&&!inertRoot){inertRoot=document.getElementById('app');if(inertRoot){previousInert=inertRoot.inert;inertRoot.inert=true;}}if(!value)restoreBackground();if(value){previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:undefined;await nextTick();(value==='library'?modalElement.value?.querySelector<HTMLElement>('.hub-kind-list button[aria-pressed=true]'):modalElement.value?.querySelector<HTMLElement>('input,textarea,select'))?.focus();}else{await nextTick();if(focusAdded){focusAdded=false;inspectorPanel.value?.querySelector<HTMLElement>('input')?.focus();}else if(previousFocus?.isConnected)previousFocus.focus();}});
function modalKeys(event:KeyboardEvent){if(event.key!=='Tab')return;const nodes=Array.from(modalElement.value?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled)')||[]).filter(node=>node.getClientRects().length);const first=nodes[0],last=nodes.at(-1);if(!modalElement.value?.contains(document.activeElement)){event.preventDefault();(event.shiftKey?last:first)?.focus();}else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}
function historyKeys(event:KeyboardEvent){if(props.active&&grip&&event.key==='Escape'&&!event.isComposing){event.preventDefault();endDrag();return;}if(props.active&&modal.value&&event.key==='Escape'&&!event.isComposing){event.preventDefault();modal.value='';return;}if(!props.active||modal.value||event.isComposing||!(event.ctrlKey||event.metaKey)||event.altKey)return;const key=event.key.toLowerCase();if(key==='s'){event.preventDefault();if(!e.busy)void (event.shiftKey?saveAndSync():savePlan());return;}const target=event.target;if(target instanceof Element&&target.closest('input,textarea,select,[contenteditable=true]'))return;if(key!=='z'&&key!=='y')return;event.preventDefault();if(key==='y'||event.shiftKey)e.redo();else e.undo();}
function outsideTools(event:PointerEvent){if(toolsMenu.value&&!toolsMenu.value.contains(event.target as Node))closeTools();}
onMounted(()=>{window.addEventListener('keydown',historyKeys);window.addEventListener('blur',endDrag);document.addEventListener('visibilitychange',visibilityChanged);document.addEventListener('pointerdown',outsideTools);});
onScopeDispose(()=>{packageEpoch++;window.removeEventListener('keydown',historyKeys);window.removeEventListener('blur',endDrag);document.removeEventListener('visibilitychange',visibilityChanged);document.removeEventListener('pointerdown',outsideTools);});
</script>

<template>
 <section ref="workspace" class="hub-workspace hub-editor-controls" :aria-busy="e.busy">
  <header class="hub-planbar"><div class="hub-plan-picker"><label><span>{{t('方案')}}</span><select :aria-label="t('方案')" :value="e.selected" :disabled="e.busy" @change="changeSelection($event,e.choose,e.selected)"><option v-if="!e.library.plans.length" value="">{{t('尚无方案')}}</option><option v-for="plan in e.library.plans" :key="plan.id" :value="plan.id">{{plan.name}}</option></select></label><span v-if="e.plan" class="hub-save-state" :class="{pending:e.dirty}" :role="!e.dirty&&!e.busy?'status':undefined" :title="e.notice||t(e.dirty?'未保存':'已保存')"><i/>{{t(e.dirty?'未保存':'已保存')}}</span></div>
   <button :disabled="e.busy||e.library.plans.length>=16" @click="e.addPlan()"><Plus/>{{t('新建方案')}}</button>
   <button v-if="e.plan" class="hub-board-button" :disabled="e.busy" @click="showBoard"><Settings2 aria-hidden="true"/>{{t('方案设计')}}</button>
   <details ref="toolsMenu" class="hub-tools" @keydown.esc.stop="closeTools"><summary :aria-label="t('方案操作')" :title="t('方案操作')"><MoreHorizontal/></summary><div class="hub-tools-menu"><button :disabled="e.busy" @click="managePlans"><Layers/>{{t('管理方案')}}</button><button v-if="e.plan" :disabled="e.busy" @click="renameCurrentPlan"><Pencil/>{{t('重命名方案')}}</button><button :disabled="e.busy||e.library.plans.length>=16" @click="newBlank"><Plus/>{{t('新建空白方案')}}</button><button :disabled="e.busy" @click="json='';showRaw=false;openModal('import')"><FileInput/>{{t('导入方案')}}</button><button v-if="e.plan" :disabled="e.busy" @click="showRaw=false;exportPlan()"><FileOutput/>{{t('导出方案')}}</button><button :disabled="e.busy||e.library.plans.length>=16" @click="openModal('device-import')"><Smartphone/>{{t('从 Android 导入')}}</button><button v-if="e.plan" :disabled="e.busy||e.library.plans.length>=16" @click="closeTools();e.duplicatePlan()"><Copy/>{{t('复制方案')}}</button><button :disabled="e.busy" @click="openModal('storage')"><Layers/>{{t('素材存储')}}</button><button :disabled="e.busy" @click="reload"><RefreshCw/>{{t('重新读取')}}</button><button v-if="e.plan" class="hub-remove" :disabled="e.busy" @click="openModal('delete-plan')"><Trash2/>{{t('删除方案')}}</button></div></details>
   <div class="hub-history" role="group" :aria-label="t('编辑历史')"><button :disabled="e.busy||!e.canUndo" :aria-label="t('撤销修改')" :title="t('撤销修改')+' (Ctrl+Z)'" @click="e.undo"><Undo2/></button><button :disabled="e.busy||!e.canRedo" :aria-label="t('重做修改')" :title="t('重做修改')+' (Ctrl+Shift+Z)'" @click="e.redo"><Redo2/></button></div>
   <div class="hub-save-group"><select v-model="syncScope" :aria-label="t('同步范围')" :disabled="e.busy"><option value="all">{{t('全量覆盖同步')}}</option><option value="current">{{t('仅覆盖同步当前方案')}}</option></select><div class="hub-save-buttons" role="group" :aria-label="t('保存')"><button class="hub-save-local" :title="t('仅保存到电脑')+' (Ctrl+S)'" :disabled="e.busy||!e.dirty" @click="savePlan"><Save/>{{t('保存')}}</button><button class="accent hub-save" :title="t('保存并同步')+' (Ctrl+Shift+S)'" :disabled="e.busy||!e.plan&&!e.dirty" @click="saveAndSync"><RefreshCw/>{{t('保存并同步')}}</button></div></div>
  </header>
  <div v-if="e.plan" class="hub-plan-identity"><span>{{t('方案 ID')}}</span><code>{{displayHubPlanId(e.plan.id)}}</code></div>
  <div v-if="e.conflict&&!modal" class="hub-merge">
   <p role="status">{{t('方案已在其它位置更新。合并可保留双方修改的布局。')}}</p>
   <button :disabled="e.busy" @click="e.mergeLatest">{{t('合并到最新版本')}}</button>
  </div>
  <p v-else-if="e.mergeNotice&&!modal" role="status" class="hub-merge-result">{{e.mergeNotice}}</p>
  <p v-if="e.error&&!modal" class="error" role="alert">{{displayMessage(e.error)}}</p>
  <div v-if="!e.plan" class="hub-empty"><Layers/><h3>{{t('创建你的第一个 HuB 方案')}}</h3><p>{{t('添加监控和控制组件，保存后即可在手机选择。')}}</p><button class="accent" :disabled="e.busy" @click="e.addPlan()">{{t('新建方案')}}</button><button :disabled="e.busy" @click="newBlank">{{t('从空白开始')}}</button></div>
  <div v-else class="hub-workbench" :class="{'inspector-hidden':!inspectorOpen}">
   <div class="hub-preview">
    <div class="hub-preview-toolbar">
     <div class="hub-page-controls">
      <select :value="e.page?.id" :aria-label="t('页面')" :disabled="e.busy" @change="changeSelection($event,e.choosePage,e.page?.id||'')"><option v-for="page in e.view?.pages" :key="page.id" :value="page.id">{{page.title}}</option></select>
      <button class="hub-icon-button" :aria-label="t('新建页面')" :title="t('新建页面')" :disabled="e.busy" @click="e.addPage"><Plus aria-hidden="true"/></button>
      <button class="hub-icon-button" :aria-label="t('页面设置')" :title="t('页面设置')" :disabled="e.busy" @click="pageSettings"><Settings2 aria-hidden="true"/></button>
     </div>
     <div class="hub-component-actions">
      <button class="hub-manager-button" :aria-label="t('管理组件')" :title="t('管理组件')" :disabled="e.busy" @click="manageWidgets"><ListFilter aria-hidden="true"/></button>
      <button class="accent" :disabled="e.busy||!e.page" @click="openLibrary()"><Plus aria-hidden="true"/>{{t('添加组件')}}</button>
     </div>
    </div>
    <div class="hub-pagebar">
     <div class="hub-view-controls">
      <div class="hub-segment" role="group" :aria-label="t('预览方向')">
       <button :aria-pressed="!e.wide" :class="{selected:!e.wide}" :disabled="e.busy" @click="e.orient(false)">{{t('竖屏')}} <small>4×8</small></button>
       <button :aria-pressed="e.wide" :class="{selected:e.wide}" :disabled="e.busy" @click="e.orient(true)">{{t('横屏')}} <small>8×4</small></button>
      </div>
      <select v-model="previewDevice" class="hub-device-picker" :aria-label="t('预览尺寸')" :title="t('预览尺寸')"><option value="phone">{{t('标准手机')}}</option><option value="tall">{{t('长屏手机')}}</option><option value="tablet">{{t('平板')}}</option></select>
     </div>
     <div class="hub-view-status">
      <button class="hub-icon-button hub-inspector-toggle" :aria-label="t(inspectorOpen?'收起属性面板':'展开属性面板')" :title="t(inspectorOpen?'收起属性面板':'展开属性面板')" :aria-expanded="inspectorOpen" @click="inspectorOpen=!inspectorOpen"><component :is="inspectorOpen?PanelRightClose:PanelRightOpen"/></button>
      <button v-if="e.page?.compact&&e.page.widgets.length" class="hub-grid-toggle" :aria-pressed="editingCells" :disabled="e.busy" @click="toggleGrid"><span aria-hidden="true" class="hub-grid-label-size">{{t('编辑格位')}}</span><span aria-hidden="true" class="hub-grid-label-size">{{t('预览排布')}}</span><span>{{t(editingCells?'预览排布':'编辑格位')}}</span></button>
      <span class="hub-capacity">{{t('已用 {0} / 32 格',e.occupied)}}</span>
     </div>
    </div>
          <div ref="previewViewport" class="hub-canvas-viewport" :style="{'--hub-preview-ratio':previewDimensions[0]/previewDimensions[1]}" @scroll="scrollPreview"><div class="hub-canvas-frame" :style="previewFrameStyle"><div ref="previewCanvas" class="hub-canvas" :class="{landscape:e.wide,flow:!!flow}" :style="boardCanvasStyle" @scroll="scrollPreview" @pointermove="hoverTarget" @pointerup="finishDrag" @pointercancel="cancelPointer" @lostpointercapture="cancelPointer" @keydown.esc="endDrag"><button type="button" v-for="cell in 32" :key="'cell-'+cell" class="hub-cell" v-show="!flow" :style="{...emptyCellStyle(cell),visibility:cellOccupied(cell)?'hidden':'visible'}"  :aria-label="t('在此处添加组件')" @click="openLibrary(cell)"><Plus/></button><button v-for="widget in e.page?.widgets" :key="widget.id" class="hub-preview-widget" :class="[widget.tone,{chosen:e.draft?.id===widget.id,'drag-source':dropPreview?.id===widget.id,outlined:resolved(widget).surface==='outline',bare:resolved(widget).surface==='bare'}]" :style="{...fixedWidgetStyle(widget),...displayedPosition(widget),borderRadius:resolved(widget).cornerRadius*tileScale(widget)+'px',borderColor:widgetBorder(widget),borderWidth:'0px','--hub-border-width':hasWidgetBorder(boardDesign,resolved(widget).surface,resolved(widget).showBorder)?'1px':'0px',textAlign:widget.align==='center'?'center':'start'}" :aria-label="label(widget)" :aria-pressed="e.draft?.id===widget.id" @pointerdown="beginDrag($event,widget.id)" @click="clickWidget($event,widget)" @keydown.alt.up.prevent="nudge(widget,0,-1)" @keydown.alt.down.prevent="nudge(widget,0,1)" @keydown.alt.left.prevent="nudge(widget,-1,0)" @keydown.alt.right.prevent="nudge(widget,1,0)"><div class="hub-widget-design" :style="widgetDesignStyle(widget)"><HubWidgetPreview :media-preview="inspector==='widget'&&e.draft?.id===widget.id?mediaPreview:undefined" :device-scale="tileScale(widget)" :appearance="e.view?.appearance" :dark="boardDesign.dark" :widget="e.draft?.id===widget.id?e.draft:widget" :label="label(e.draft?.id===widget.id?e.draft:widget)" :icon="icon(e.draft?.id===widget.id?e.draft.icon:widget.icon)" /></div><span v-if="e.draft?.id===widget.id&&inspector==='widget'" class="hub-resize" :title="t('拖动调整尺寸')" aria-hidden="true" @pointerdown.stop="beginDrag($event,widget.id,true)"><ArrowDownRight/></span></button><div v-if="dropPreview" class="hub-drop-target" :class="{blocked:!dropPreview.positions}" :style="dropTargetStyle" aria-hidden="true"><component :is="dropPreview.positions?Move:Ban"/><b v-if="grip?.resize">{{dropPreview.size.replace('x',' × ')}}</b></div></div></div>

    </div><div class="hub-preview-caption"><button v-if="e.draft&&inspector==='widget'" class="hub-inspector-link" @click="inspectorOpen=true">{{t('组件属性')}}</button><small>{{t('预览数值为示例，仅用于排版。')}}</small><select v-model="previewZoom" :aria-label="t('预览缩放')"><option value="fit">{{t('适合窗口')}}</option><option v-for="scale in [.5,.75,1,1.25,1.5,2]" :key="scale" :value="String(scale)">{{scale*100}}%</option></select></div>
   </div>
   <aside v-show="inspectorOpen" ref="inspectorPanel" class="hub-properties" :aria-label="t('编辑面板')">
    <header class="hub-property-heading"><div><component :is="inspector==='board'?Settings2:e.draft?icon(e.draft.icon):Layers"/><h3>{{t(inspector==='board'?'方案设计':e.draft?'组件属性':'页面组件')}}<small v-if="inspector==='board'">{{t(e.wide?'横屏':'竖屏')}}</small></h3></div><button v-if="inspector==='board'||e.draft" :aria-label="t('收起属性面板')" :title="t('收起属性面板')" @click="inspectorOpen=false"><X/></button></header>
    <label v-if="inspector==='widget'&&e.page?.widgets.length" class="hub-widget-switch">{{t('选择组件')}}<select :aria-label="t('选择组件')" :value="e.draft?.id||''" :disabled="e.busy" @change="switchWidget"><option value="" disabled>{{t('选择组件')}}</option><option v-for="widget in e.page.widgets" :key="widget.id" :value="widget.id">{{label(widget)}} · {{t(kinds.find(kind=>kind.kind===widget.kind)!.label)}} · {{widget.size.replace('x',' × ')}}</option></select></label>
    <fieldset v-if="inspector==='board'" class="hub-board-settings" :disabled="e.busy"><p class="hint">{{t('只调整当前方向的方案外观。')}}</p><HubBoardAppearance :value="e.view?.appearance" :dark="boardDesign.dark" @change="e.appearance" @unify="e.unifyColors" @begin="e.beginAppearance" @end="e.endAppearance"/></fieldset>
    <template v-else-if="!e.draft"><p class="hint">{{t('选择预览中的组件以修改属性。')}}</p><div class="hub-widget-list"><button v-for="widget in e.page?.widgets" :key="widget.id" @click="selectWidget(widget)"><component :is="icon(widget.icon)"/><span>{{label(widget)}}</span><small>{{widget.size.replace('x',' × ')}}</small></button></div></template>
    <fieldset v-else :key="e.draft.id" :disabled="e.busy">
     <label>{{t('名称')}}<input v-model="e.draft.title" maxlength="48"/></label>
     <label class="hub-check"><input v-model="e.draft.showLabel" type="checkbox"/>{{t('显示组件名称')}}</label>
     <div class="hub-property-pair"><label>{{t('基础样式')}}<select :aria-label="t('基础样式')" :value="resolved(e.draft).variant" @change="changeStyle(($event.target as HTMLSelectElement).value)"><option v-for="style in stylesFor(e.draft.kind)" :key="style.id" :value="style.id">{{t(style.title as Parameters<typeof t>[0])}}</option></select></label><label>{{t('组件尺寸')}}<select :aria-label="t('组件尺寸')" :value="e.draft.size" @change="changeSize"><optgroup v-for="group in sizeGroups" :key="group.label" :label="t(group.label)"><option v-for="size in group.sizes" :disabled="tooLarge(size)" :key="size" :value="size">{{size.replace('x',' × ')}}</option></optgroup></select></label></div>
     <label v-if="e.draft.kind==='media'">{{t('播放器预览')}}<select v-model="mediaPreview" :aria-label="t('播放器预览')">
      <option value="artwork">{{t('有封面')}}</option><option value="no-cover">{{t('无封面')}}</option>
      <option value="no-title">{{t('未提供曲名')}}</option><option value="empty">{{t('没有正在播放的媒体')}}</option>
     </select></label>
     <section class="hub-edit-content"><h4>{{t('内容与操作')}}</h4>
      <template v-if="e.draft.kind==='metric'"><label>{{t('监控项目')}}<select :aria-label="t('监控项目')" v-model="e.draft.metric" @change="metricChanged"><option v-for="(metric,i) in metrics" :key="metric" :value="metric">{{t(metricNames[i])}}</option></select></label><div class="hub-property-pair"><label>{{t('显示形式')}}<select :aria-label="t('显示形式')" v-model="e.draft.presentation"><option value="value">{{t('数值')}}</option><option value="bar" :disabled="!['cpu','memory','disk'].includes(e.draft.metric)">{{t('进度条')}}</option><option value="history">{{t('趋势图')}}</option><option value="ring" :disabled="!['cpu','memory','disk'].includes(e.draft.metric)">{{t('圆环')}}</option></select></label><label>{{t('小数位数')}}<select :aria-label="t('小数位数')" v-model.number="e.draft.decimals"><option v-for="n in [0,1,2]" :key="n" :value="n">{{n}}</option></select></label></div><label v-if="['cpu','memory','disk'].includes(e.draft.metric)">{{t('高占用提醒阈值')}}<input v-model.number="e.draft.threshold" type="number" min="0" max="100"/></label></template>
      <label v-if="e.draft.kind==='text'&&resolved(e.draft).variant!=='text-checklist'">{{t('卡片内容')}}<textarea v-model="e.draft.text" maxlength="1000" rows="4"/></label>
      <label v-if="e.draft.kind==='clock'">{{t('时钟格式')}}<select :aria-label="t('时钟格式')" v-model="e.draft.clockFormat"><option value="time">{{t('时间')}}</option><option v-if="resolved(e.draft).variant==='clock-editorial'" value="date">{{t('日期')}}</option><option v-if="resolved(e.draft).variant==='clock-editorial'" value="dateTime">{{t('日期和时间')}}</option><option value="seconds">{{t('显示秒')}}</option></select></label>
      <template v-if="e.draft.kind==='action'&&!['action-deck','action-keys','action-list'].includes(resolved(e.draft).variant)"><label>{{t('图标')}}<select :aria-label="t('图标')" v-model="e.draft.icon"><option v-for="name in shortcutIconNames" :key="name" :value="name">{{t(shortcutIconLabels[name])}}</option></select></label><label class="hub-check"><input v-model="e.draft.confirm" type="checkbox"/>{{t('执行前确认')}}</label><HubCommandEditor :steps="e.draft.steps" :active="active" @update:steps="e.draft.steps=$event"/></template>
      <HubDeepOptions :active="active" :widget="e.draft" section="edit"/><HubWidgetOptions section="content" :appearance="e.view?.appearance" :dark="boardDesign.dark" :widget="e.draft"/>
     </section>
     <details class="hub-appearance"><summary>{{t('外观与细节')}}<ChevronDown/></summary><div class="hub-appearance-content"><div class="hub-property-pair"><label>{{t('配色')}}<select :aria-label="t('配色')" v-model="e.draft.tone"><option value="neutral">{{t('默认')}}</option><option value="blue">{{t('蓝色')}}</option><option value="green">{{t('绿色')}}</option><option value="amber">{{t('琥珀色')}}</option><option value="rose">{{t('玫瑰色')}}</option><option value="violet">{{t('紫罗兰')}}</option><option value="cyan">{{t('青色')}}</option></select></label><label>{{t('对齐方式')}}<select :aria-label="t('对齐方式')" v-model="e.draft.align"><option value="start">{{t('左对齐')}}</option><option value="center">{{t('居中')}}</option></select></label><label>{{t('文字大小')}}<select :aria-label="t('文字大小')" v-model="e.draft.fontSize"><option value="small">{{t('小号')}}</option><option value="normal">{{t('标准')}}</option><option value="large">{{t('大号')}}</option></select></label></div><HubWidgetOptions section="appearance" :appearance="e.view?.appearance" :dark="boardDesign.dark" :widget="e.draft"/></div></details>
     <details class="hub-position"><summary>{{t('位置与页面')}}<ChevronDown/></summary><div class="hub-move" role="group" :aria-label="t('调整位置')"><button v-for="direction in moveDirections" :key="direction.label" :aria-label="t(direction.label)" :title="t(direction.label)" :disabled="!insideGrid(e.draft,direction.dx,direction.dy)" @click="nudge(e.draft,direction.dx,direction.dy)"><component :is="direction.icon"/></button></div><div class="hub-copy-target">
       <label v-if="(e.view?.pages.length||0)>1">{{t('目标页面')}}<select v-model="copyTarget" :aria-label="t('目标页面')"><option v-for="page in e.view?.pages.filter(p=>p.id!==e.page?.id)" :key="page.id" :value="page.id">{{page.title}}</option><option value="">{{t('新页面')}}</option></select></label>
       <div class="hub-transfer-actions"><button @click="e.moveWidgetToPage(copyTarget||undefined)"><Move/>{{t(copyTarget?'移动到页面':'移动到新页面')}}</button><button @click="e.duplicateWidget(!copyTarget,copyTarget||undefined)"><Copy/>{{t(copyTarget?'复制到页面':'复制到新页面')}}</button></div>
     </div></details>
     <footer class="hub-widget-actions"><button :disabled="e.occupied+widgetSizes[e.draft.size][0]*widgetSizes[e.draft.size][1]>32||e.page!.widgets.length>=32" @click="e.duplicateWidget()"><Copy/>{{t('复制组件')}}</button><button class="hub-remove" @click="e.removeWidget"><Trash2/>{{t(e.plan.document.mode==='separate'?'从此布局移除':'删除组件')}}</button></footer>
    </fieldset>
   </aside>
  </div>
    <Teleport to="body"><div v-if="modal" class="hub-modal-backdrop" @click.self="modal=''"><section ref="modalElement" class="hub-modal hub-editor-controls" :class="{'hub-picker-modal':modal==='library','hub-manager-modal':modal==='manager'||modal==='plans'}" @keydown="modalKeys" role="dialog" aria-modal="true" :aria-label="t('HuB 方案')" @keydown.esc.stop="modal=''"><header><h2>{{ t(modal==='rename-plan'?'重命名方案':modal==='plans'?'管理方案':modal==='manager'?'管理组件':modal==='library'?'添加组件':modal==='page'?'页面设置':modal==='import'?'导入方案':modal==='export'?'导出方案':modal==='device-import'?'从 Android 导入':modal==='storage'?'素材存储':'确认操作') }}</h2><button :aria-label="t('关闭')" @click="modal=''"><X /></button></header><p v-if="e.error" class="error" role="alert">{{ displayMessage(e.error) }}</p><template v-if="modal==='rename-plan'"><label>{{t('方案名称')}}<input ref="planNameInput" v-model="renameDraft" maxlength="48" @keydown.enter="renamePlan"/></label><div class="hub-actions"><button @click="modal=''">{{t('取消')}}</button><button class="accent" @click="renamePlan">{{t('保存')}}</button></div></template><template v-else-if="modal==='plans'">
 <input v-model="planQuery" type="search" :aria-label="t('搜索方案')" :placeholder="t('搜索方案')"/>
 <div class="hub-manager-list"><div v-for="plan in filteredPlans" :key="plan.id" class="hub-managed-widget"><button class="hub-managed-open" :aria-pressed="e.selected===plan.id" @click="selectPlan(plan.id)"><Layers/><span><strong>{{plan.name}}</strong><small class="hub-plan-id-value">{{t('方案 ID')}}: {{displayHubPlanId(plan.id)}}</small><small>{{t('{0} 个页面 · {1} 个组件',plan.document.pages.length,plan.document.pages.reduce((count,page)=>count+page.widgets.length,0))}}</small></span><ArrowRight/></button><button :disabled="e.busy||e.library.plans.length>=16" :aria-label="t('复制方案')+' '+plan.name" @click="duplicateManagedPlan(plan.id)"><Copy/></button><button class="hub-remove" :disabled="e.busy" :aria-label="t('删除方案')+' '+plan.name" @click="deleteManagedPlan(plan.id)"><Trash2/></button></div><p v-if="!filteredPlans.length" class="hint">{{t('没有匹配的方案')}}</p></div>
 </template><template v-if="modal==='manager'">
 <div class="hub-manager-tools"><input v-model="managerQuery" type="search" :aria-label="t('搜索组件')" :placeholder="t('搜索组件')"/><select v-model="managerPage" :aria-label="t('页面')"><option value="">{{t('全部页面')}}</option><option v-for="page in e.plan?.document.pages" :key="page.id" :value="page.id">{{page.title}}</option></select><select v-model="managerKind" :aria-label="t('组件类型')"><option value="">{{t('全部类型')}}</option><option v-for="kind in kinds" :key="kind.kind" :value="kind.kind">{{t(kind.label)}}</option></select></div>
 <div class="hub-manager-list"><div v-for="entry in managedWidgets" :key="entry.widget.id" class="hub-managed-widget"><button :title="!entry.current&&entry.alternate?t(e.wide?'在竖屏中编辑':'在横屏中编辑'):label(entry.widget)" class="hub-managed-open" :aria-pressed="e.draft?.id===entry.widget.id" @click="locateManaged(entry)"><component :is="icon(entry.widget.icon)"/><span><strong>{{label(entry.widget)}}</strong><small>{{entry.pageTitle}} · {{t(kinds.find(k=>k.kind===entry.widget.kind)!.label)}} · {{entry.current?entry.current.size.replace('x',' × '):t(e.wide?'仅竖屏':'仅横屏')}}<span class="hub-orientation-tag" v-if="entry.current">{{t(entry.alternate?'横竖屏均显示':e.wide?'仅横屏':'仅竖屏')}}</span></small></span><ArrowRight/></button><button v-if="!entry.current" :aria-label="t('添加到当前布局')+' '+label(entry.widget)" :title="t('添加到当前布局')" @click="restoreManaged(entry)"><Plus/></button><button v-else class="hub-remove" :aria-label="t(e.plan?.document.mode==='separate'?'从此布局移除':'删除组件')+' '+label(entry.widget)" :title="t(e.plan?.document.mode==='separate'?'从此布局移除':'删除组件')" @click="removeManaged(entry)"><Trash2/></button></div><p v-if="!managedWidgets.length" class="hint">{{t('没有匹配的组件')}} <button @click="managerQuery='';managerPage='';managerKind=''">{{t('清除筛选')}}</button></p></div>
 </template><template v-else-if="modal==='library'">
 <div class="hub-library"><nav class="hub-kind-list" :aria-label="t('组件类型')"><button v-for="kind in kinds" :key="kind.kind" :aria-pressed="!showExisting&&pickerKind===kind.kind" @click="pickKind(kind.kind)"><component :is="kind.icon"/><span>{{t(kind.label)}}</span></button><button v-if="available.length" :aria-pressed="showExisting" @click="showExisting=true;libraryNewPage=false">{{t('从另一方向复制')}} <small>{{available.length}}</small></button></nav>
 <div class="hub-picker-content"><template v-if="showExisting"><h3>{{t('从另一方向复制')}}</h3><div class="hub-existing-list"><button v-for="widget in available" :key="widget.id" @click="restoreWidget(widget.id)"><component :is="icon(widget.icon)"/><span>{{label(widget)}}</span><Plus/></button></div></template><template v-else><div class="hub-picker-heading"><h3>{{t(kinds.find(k=>k.kind===pickerKind)!.label)}}</h3><span>{{t('选择样式即可添加')}}</span></div><input v-model="styleQuery" class="hub-style-search" type="search" :aria-label="t('搜索样式')" :placeholder="t('搜索样式')"/><div v-if="!filteredStyles.length" class="hub-style-empty" role="status"><p>{{t('没有匹配的组件')}}</p><button @click="clearStyleSearch">{{t('清除搜索')}}</button></div><div v-else class="hub-style-list"><button v-for="style in filteredStyles" :key="style.id" :aria-label="t('添加 {0}',t(style.title as Parameters<typeof t>[0]))" @click="addPicked(style.id)"><div class="hub-style-thumb" aria-hidden="true"><div class="hub-style-stage" :style="thumbStyle(style.id)"><HubWidgetPreview :appearance="e.view?.appearance" :dark="boardDesign.dark" :widget="stylePreview(style.id)" :label="t(style.title as Parameters<typeof t>[0])" :icon="icon(stylePreview(style.id).icon)"/></div></div><div class="hub-style-title"><strong>{{t(style.title as Parameters<typeof t>[0])}}</strong><Plus class="hub-style-plus"/></div><small>{{t(style.description as Parameters<typeof t>[0])}}</small></button></div></template></div></div>
 <footer class="hub-picker-footer"><label v-if="!showExisting" class="hub-check"><input v-model="libraryNewPage" type="checkbox"/>{{t('添加到新页面')}}</label><span>{{t('已用 {0} / 32 格',e.occupied)}}</span><button @click="modal=''">{{t('取消')}}</button></footer>
 </template><template v-else-if="modal==='page'"><label>{{ t('名称') }}<input v-model="pageName" maxlength="48" /></label><label>{{ t('刷新间隔') }}<select :aria-label="t('刷新间隔')" v-model.number="pageInterval"><option v-for="seconds in [1,2,5,10]" :key="seconds" :value="seconds">{{ seconds }} s</option></select></label><label class="hub-check"><input type="checkbox" v-model="pageCompact" />{{t('紧凑排布')}}</label><div class="hub-actions"><button class="accent" @click="e.renamePage(pageName,pageInterval,pageCompact)&&(modal='')">{{ t('保存') }}</button><button :disabled="e.plan!.document.pages.length<2" @click="openModal('delete-page')">{{ t('删除页面') }}</button></div></template><template v-else-if="modal==='storage'"><HubStorageInfo :protected="e.assetReferences()"/></template><template v-else-if="modal==='device-import'"><HubDeviceImport :available="16-e.library.plans.length" @import="importedDevice"/></template><template v-else-if="modal==='import'||modal==='export'">
 <p class="hint">{{t(modal==='import'?'方案文件包含布局和图片素材，导入不会覆盖已有方案。':'导出文件包含当前方案及其图片、伙伴素材。')}}</p>
 <label v-if="modal==='import'" class="hub-file-import"><FileInput/>{{t('选择方案文件')}}<input type="file" accept=".json,application/json" :aria-label="t('选择方案文件')" :disabled="e.busy" @change="importFile"/></label>
 <button v-else class="accent" :disabled="e.busy" @click="exportFile"><FileOutput/>{{t('保存到文件')}}</button>
 <button class="hub-text-toggle" :aria-expanded="showRaw" :disabled="e.busy" @click="showRaw=!showRaw">{{t(modal==='import'?'粘贴配置文本':'查看配置文本')}}</button>
 <template v-if="showRaw"><textarea v-model="json" :readonly="modal==='export'" :maxlength="planPackageLimit" rows="8" :aria-label="t('布局配置')"></textarea><button v-if="modal==='import'" class="accent" :disabled="e.busy" @click="importPlan">{{t('导入方案')}}</button><button v-else @click="copy">{{t('复制')}}</button></template>
 </template><template v-else-if="modal==='reload'"><p>{{ t('重新读取会放弃尚未保存的修改。') }}</p><button @click="modal='';e.load()">{{ t('重新读取') }}</button></template><template v-else-if="modal==='delete-page'"><p>{{t('删除页面“{0}”及其 {1} 个组件？',e.page?.title||'',e.plan?.document.pages.find(page=>page.id===e.page?.id)?.widgets.length||0)}}</p><div class="hub-actions"><button @click="modal='page'">{{t('取消')}}</button><button class="hub-remove" @click="e.removePage();modal=''">{{t('删除页面')}}</button></div></template><template v-else-if="modal==='delete-plan'"><p class="hub-confirm-name">{{e.plan?.name}}</p><p>{{ t('删除方案并保存后，手机会切换到其它可用方案。') }}</p><div class="hub-actions"><button @click="modal=''">{{t('取消')}}</button><button class="hub-remove" @click="removePlan">{{ t('删除方案') }}</button></div></template></section></div></Teleport>
 </section>
</template>
<style scoped>
.hub-widget-switch{margin-bottom:14px}.hub-confirm-name{font-weight:600;overflow-wrap:anywhere}
.hub-manager-tools>input{grid-column:1 / -1}

.hub-inspector-link{display:none!important}@container hub-editor (max-width:680px){.hub-inspector-link{display:inline-flex!important;justify-self:center}}
.hub-preview-widget{touch-action:none;user-select:none;cursor:grab}.hub-preview-widget.drag-source{cursor:grabbing;opacity:.28}
.hub-drop-target{box-sizing:border-box;place-self:center;z-index:3;display:grid;place-items:center;pointer-events:none;min-width:0;min-height:0;border:2px dashed var(--accent);border-radius:10px;color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,transparent)}
.hub-resize{position:absolute;right:0;bottom:0;display:grid;place-items:center;width:26px;height:26px;background:var(--accent);color:white;border-top-left-radius:10px;cursor:nwse-resize;z-index:2;font:14px/1 sans-serif}.hub-drop-target b{position:absolute;left:50%;bottom:3px;transform:translateX(-50%);background:var(--surface-solid);color:var(--text);padding:1px 4px;border-radius:4px;white-space:nowrap;font-size:12px}.hub-drop-target.blocked{border-color:var(--danger-text);color:var(--danger-text);background:color-mix(in srgb,var(--danger-text) 12%,transparent)}
.hub-drop-target svg{width:24px;height:24px;padding:4px;border-radius:6px;background:var(--surface-solid)}

.hub-modal.hub-manager-modal{display:flex;flex-direction:column;width:min(760px,94vw);max-height:85vh;overflow:hidden;grid-template-rows:auto auto minmax(0,1fr)}.hub-manager-tools{display:grid;grid-template-columns:minmax(0,1fr) minmax(120px,.65fr);gap:10px}.hub-manager-list{flex:1;overflow:auto;min-height:0;display:grid;align-content:start;gap:6px;max-height:55vh}.hub-managed-widget{display:flex;align-items:center;gap:6px;border:1px solid var(--border);border-radius:12px;padding:4px;min-width:0}.hub-managed-open{flex:1;min-width:0;justify-content:flex-start;text-align:start;border:0;background:transparent;padding:10px}.hub-managed-open[aria-pressed=true]{background:var(--control-active);color:var(--accent)}.hub-managed-open>span{display:grid;gap:4px;min-width:0;flex:1}.hub-managed-open strong{font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hub-managed-open small{font-size:11px;line-height:1.5;color:var(--muted);white-space:normal;overflow-wrap:anywhere}.hub-orientation-tag{display:inline-block;margin-left:6px;padding:1px 5px;border-radius:5px;background:var(--control);color:var(--muted);font-size:10px}.hub-managed-widget>button:not(.hub-managed-open){box-sizing:border-box;flex:none;width:32px;height:32px;min-height:32px;padding:7px;border-color:transparent;border-radius:8px;background:transparent}.hub-managed-widget>button:not(.hub-managed-open):hover:not(:disabled){background:var(--control-hover)}.hub-managed-widget>button.hub-remove:hover:not(:disabled){background:var(--danger-bg)}.hub-managed-widget>.hub-remove{color:var(--danger-text)}.hub-transfer-actions{display:flex;flex-wrap:wrap;gap:8px}.hub-transfer-actions button{flex:1 1 auto}.hub-copy-target{display:grid;gap:8px;margin-top:14px}.hub-style-search{flex:none}.hub-manager-button{font-size:12px}
.hub-workspace{container:hub-editor / inline-size;display:grid;gap:16px;min-width:0}.hub-workspace svg,.hub-modal svg{width:16px;height:16px;flex:none}.hub-workspace label,.hub-modal label{display:grid;gap:6px;font-size:13px;min-width:0}.hub-planbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px;border:1px solid var(--border);border-radius:14px;background:var(--surface-solid)}.hub-plan-picker{display:flex;align-items:center;gap:10px;flex:1 1 260px;min-width:220px}.hub-plan-picker>label{display:flex;align-items:center;gap:10px;flex:1;min-width:0;max-width:320px}.hub-plan-picker select{width:0;flex:1;max-width:270px}.hub-plan-picker>label>span{flex:none}.hub-plan-picker>.hub-save-state{flex:none}.hub-history{display:flex;gap:4px;margin-left:4px;padding-left:8px;border-left:1px solid var(--border)}.hub-history button{box-sizing:border-box;width:36px;height:36px;min-height:36px;padding:8px}.hub-save-state{font-size:11px;color:var(--muted);display:flex;align-items:center;gap:6px;white-space:nowrap}.hub-save-state i{width:5px;height:5px;border-radius:50%;background:currentColor}.hub-save-state.pending{color:var(--accent)}.hub-tools{position:relative}.hub-tools summary{box-sizing:border-box;width:36px;min-height:36px;height:36px;display:flex;justify-content:center;list-style:none;cursor:pointer;padding:8px;border:1px solid var(--border-strong);border-radius:8px;background:var(--control)}.hub-tools[open]>summary>svg{transform:none}.hub-tools summary:hover{background:var(--control-hover)}.hub-tools summary::-webkit-details-marker{display:none}.hub-tools-menu{position:absolute;top:calc(100% + 8px);left:0;z-index:20;width:200px;display:grid;gap:3px;padding:6px;border:1px solid var(--border);border-radius:12px;background:var(--surface-solid);box-shadow:0 10px 30px #0002}.hub-tools-menu button{justify-content:flex-start;border-color:transparent;background:transparent;text-align:start}.hub-workbench{display:grid;grid-template-columns:minmax(0,1fr) 320px;align-items:start;gap:20px}.hub-preview{min-width:0;border:1px solid var(--border);border-radius:18px;background:var(--control);padding:16px;box-sizing:border-box}.hub-preview-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.hub-board-button{font-size:12px}.hub-segment{display:flex;gap:3px;padding:3px;border:1px solid var(--border);border-radius:11px;background:var(--surface-solid)}.hub-segment button{padding:6px 8px;font-size:12px;border-color:transparent;background:transparent}.hub-segment .selected{background:var(--accent);color:white}.hub-pagebar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:16px}.hub-pagebar select{width:0;flex:1;min-width:85px;max-width:180px}.hub-pagebar button{padding:8px;font-size:12px}.hub-capacity{font-size:11px;color:var(--muted);margin-left:auto;white-space:nowrap}.hub-canvas-frame{position:relative;min-width:0;width:100%;overflow:visible}.hub-canvas{box-sizing:border-box;position:absolute;left:50%;top:0;display:block;overflow:auto;overflow-anchor:none;scrollbar-width:none;grid-template-columns:repeat(var(--columns),minmax(0,1fr));grid-template-rows:repeat(var(--rows),minmax(0,1fr));padding:10px;border:1px solid var(--border);border-radius:20px;transform-origin:top center;isolation:isolate}.hub-cell{min-width:0;min-height:0;padding:0;display:grid;place-items:center;border:1px dashed var(--border-strong);border-radius:10px;background:transparent;color:var(--muted)}.hub-cell svg{opacity:0}.hub-cell:hover svg,.hub-cell:focus-visible svg{opacity:1}.hub-cell:hover{border-color:var(--accent);color:var(--accent)}.hub-preview-widget{align-self:center;justify-self:center;display:flex;align-items:stretch;justify-content:center;padding:0;min-width:0;min-height:0;width:100%;height:100%;position:relative;overflow:hidden;box-sizing:border-box;background:var(--surface-solid);color:var(--text);line-height:1.4;box-shadow:var(--hub-shadow)}.hub-preview-widget::after{content:"";position:absolute;inset:0;box-sizing:border-box;border:var(--hub-border-width,0px) solid;border-color:inherit;border-radius:inherit;pointer-events:none;z-index:1}.hub-widget-design{position:absolute;left:0;top:0;transform-origin:0 0}.hub-preview-widget.bare{box-shadow:none;background:transparent;border-color:transparent}.hub-preview-widget.chosen{outline:2px solid var(--accent);outline-offset:2px}.hub-preview-caption{display:grid;gap:4px;margin-top:14px;text-align:center;font-size:12px;line-height:1.5;color:var(--muted)}.hub-preview-caption small{font-size:11px;color:var(--subtle)}.hub-properties{position:sticky;top:12px;max-height:calc(100vh - 150px);overflow:auto;scrollbar-gutter:stable;min-width:0;border:1px solid var(--border);border-radius:16px;background:var(--surface-solid);padding:16px;box-sizing:border-box}.hub-property-heading{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:18px}.hub-property-heading>div{display:flex;align-items:center;gap:8px;min-width:0}.hub-property-heading h3{font-size:14px;font-weight:600;margin:0}.hub-property-heading>div>svg{color:var(--accent)}.hub-property-heading button{width:32px;height:32px;min-height:32px;padding:7px;border-color:transparent;background:transparent;border-radius:8px;flex:none}.hub-property-heading button:hover:not(:disabled){background:var(--control-hover)}.hub-properties fieldset{border:0;padding:0;margin:0;display:grid;gap:16px;min-width:0}.hub-property-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.hub-edit-content{display:grid;gap:14px;padding-top:16px;border-top:1px solid var(--border)}.hub-edit-content h4{font-size:12px;color:var(--muted);font-weight:600;margin:0}.hub-check{display:flex!important;align-items:center;gap:7px!important;min-height:30px}.hub-check input{width:16px;height:16px;accent-color:var(--accent)}.hub-appearance,.hub-position{padding-top:14px;border-top:1px solid var(--border)}.hub-appearance>summary,.hub-position>summary{box-sizing:border-box;min-height:36px;padding:6px 0;cursor:pointer;font-size:13px;font-weight:500}.hub-appearance-content{display:grid;gap:14px;margin-top:14px}.hub-position[open]>button{margin-top:10px}.hub-move{display:flex;gap:6px;margin-top:12px}.hub-move button{flex:1;justify-content:center}.hub-widget-actions{display:flex;gap:8px;flex-wrap:wrap;padding-top:14px;border-top:1px solid var(--border)}.hub-widget-actions button{font-size:12px;padding:8px}.hub-remove{color:var(--danger-text)}.hub-widget-list{display:grid;gap:5px}.hub-widget-list button{display:flex;align-items:center;gap:8px;border-color:transparent;background:transparent;text-align:start}.hub-widget-list span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.hub-widget-list small{color:var(--muted);font-size:10px}.hub-properties .hint{font-size:12px;color:var(--muted);line-height:1.6;margin:0 0 12px}.hub-notice{color:var(--accent);font-size:13px;margin:0}.hub-empty{display:grid;justify-items:center;gap:12px;padding:48px 20px;text-align:center;border:1px dashed var(--border);border-radius:18px;background:var(--surface-solid)}.hub-empty>svg{width:38px;height:38px;color:var(--accent)}.hub-empty h3,.hub-empty p{margin:0}.hub-empty p{color:var(--muted)}.hub-modal-backdrop{position:fixed;inset:0;z-index:70;background:#111b3670;display:flex;align-items:center;justify-content:center;padding:24px}.hub-modal{display:grid;gap:18px;width:100%;max-width:560px;max-height:85vh;overflow:auto;border:1px solid var(--border);border-radius:20px;padding:24px;box-sizing:border-box;background:var(--surface-solid);box-shadow:0 18px 70px #0003}.hub-modal>header{display:flex;align-items:center;justify-content:space-between;gap:16px}.hub-modal h2{font-size:18px;margin:0}.hub-modal>header>button{width:32px;height:32px;min-height:32px;flex:none;padding:7px;border-color:transparent;background:transparent;border-radius:8px}.hub-modal>header>button:hover:not(:disabled){background:var(--control-hover)}.hub-modal p{line-height:1.6;margin:0}.hub-modal textarea{font:12px/1.5 monospace;resize:vertical}.hub-actions{display:flex;gap:8px;flex-wrap:wrap}.hub-picker-modal{display:flex;flex-direction:column;height:min(760px,88vh);max-width:980px;max-height:88vh;overflow:hidden;gap:20px}.hub-picker-modal>.hub-library{flex:1}.hub-picker-modal>header,.hub-picker-modal>.error,.hub-picker-modal>.hub-picker-footer{flex:none}.hub-library{display:grid;grid-template-columns:150px minmax(0,1fr);gap:20px;min-height:0;overflow:hidden}.hub-kind-list{display:flex;flex-direction:column;gap:4px;overflow:auto;min-width:0}.hub-kind-list button{display:flex;gap:8px;align-items:center;justify-content:flex-start;min-width:0;padding:10px;font-size:12px;border-color:transparent;background:transparent;text-align:start;white-space:normal}.hub-kind-list [aria-pressed=true]{color:var(--accent);background:var(--control);border-color:var(--border)}.hub-picker-content{display:flex;flex-direction:column;gap:14px;min-width:0;min-height:0;overflow:hidden;padding:0 4px 4px 0}.hub-picker-content>h3{flex:none;margin:0;font-size:14px}.hub-picker-heading{display:flex;flex:none;align-items:baseline;gap:10px;justify-content:space-between}.hub-picker-heading h3{font-size:14px;margin:0}.hub-picker-heading span{font-size:11px;color:var(--muted)}.hub-style-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:max-content;align-content:start;gap:12px;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding:2px 4px 4px 2px}.hub-style-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:0;padding:20px;text-align:center;color:var(--muted)}.hub-style-empty button{flex:none}.hub-style-list>button:focus-visible{outline-offset:-3px}.hub-style-list>button{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:7px;padding:8px;min-width:0;border:1px solid var(--border);border-radius:14px;background:var(--control);white-space:normal;text-align:start}.hub-style-list>button:hover{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}.hub-style-thumb{position:relative;flex:none;height:130px;width:100%;overflow:hidden;border-radius:8px;background:var(--surface-solid);pointer-events:none}.hub-style-stage{position:absolute;top:50%;left:50%;transform-origin:center}.hub-style-stage :deep(.widget-content){width:100%;height:100%}.hub-style-title{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}.hub-style-list strong{font-size:12px;font-weight:600}.hub-style-list small{font-size:11px;line-height:1.5;color:var(--muted)}.hub-style-plus{width:15px!important;height:15px!important;flex:none;color:var(--accent)}.hub-picker-footer{display:flex;flex-direction:row;justify-content:flex-start;gap:12px;align-items:center;margin:0;border-top:1px solid var(--border);padding:12px 0 0}.hub-picker-footer>span{font-size:11px;color:var(--muted)}.hub-picker-footer>button{margin-left:auto}.hub-existing-list{display:grid;align-content:start;gap:8px;min-height:0;overflow:auto;overscroll-behavior:contain}.hub-existing-list button{display:flex;gap:10px;align-items:center;justify-content:flex-start}.hub-existing-list span{flex:1;overflow:hidden;text-overflow:ellipsis}.hub-workspace button:focus-visible,.hub-tools summary:focus-visible,.hub-modal button:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
@container hub-editor (max-width:900px){.hub-workbench{grid-template-columns:minmax(0,1fr) 300px;gap:14px}.hub-preview{padding:12px}.hub-board-button svg{width:18px}}
@container hub-editor (max-width:680px){.hub-workbench{grid-template-columns:1fr}.hub-properties{position:static;max-height:none;overflow:visible}.hub-plan-picker{flex-basis:100%}}
@media(max-width:760px){.hub-picker-modal{padding:16px;max-height:92vh;gap:14px}.hub-modal-backdrop{padding:12px}.hub-library{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr);gap:14px;overflow:hidden}.hub-kind-list{flex-direction:row;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;padding-bottom:4px;scrollbar-width:thin}.hub-kind-list button{padding:8px;flex:none;white-space:nowrap}.hub-style-list{grid-template-columns:repeat(2,minmax(0,1fr))}.hub-picker-heading{flex-wrap:wrap;gap:4px 12px}.hub-picker-footer{flex-wrap:wrap}.hub-style-thumb{height:120px}}
.hub-preview{container:hub-preview / inline-size}
.hub-preview-toolbar{gap:12px;margin-bottom:12px}
.hub-page-controls{display:flex;align-items:center;gap:6px;flex:1 1 160px;min-width:0}
.hub-page-controls select{flex:1;width:0;min-width:90px;max-width:240px}
.hub-component-actions{display:flex;align-items:center;gap:8px;margin-inline-start:auto}
.hub-preview-toolbar button,.hub-preview-toolbar select{min-height:36px;height:36px;font-size:14px}
.hub-preview-toolbar .hub-icon-button{width:36px;min-width:36px;padding:8px;border-color:var(--border-strong);background:var(--control);color:var(--text)}
.hub-preview-toolbar .hub-icon-button:hover:not(:disabled){background:var(--control-hover)}
.hub-component-actions .hub-manager-button{border-color:var(--border-strong);background:var(--control);color:var(--text);padding:5px 10px}
.hub-component-actions .hub-manager-button:hover:not(:disabled){background:var(--control-hover)}
.hub-pagebar{gap:8px;justify-content:space-between;padding:12px 0 0;margin-bottom:16px;border:0;border-top:1px solid var(--border);border-radius:0;background:transparent}
.hub-view-controls,.hub-view-status{display:flex;align-items:center;gap:8px;min-width:0}
.hub-view-controls{flex:1 1 auto}
.hub-view-status{margin-inline-start:auto}
.hub-pagebar .hub-segment{flex:none;border:1px solid var(--border);border-radius:8px;background:var(--window);padding:2px;gap:2px}
.hub-pagebar .hub-segment button{min-height:30px;height:30px;padding:4px 8px;border-radius:6px;gap:4px;line-height:20px}
.hub-segment small{font-size:10px;opacity:.7}
.hub-pagebar .hub-segment .selected{color:var(--accent);background:var(--control-active)}
.hub-pagebar .hub-device-picker{width:132px;min-width:96px;max-width:160px;flex:1 1 110px;height:36px;min-height:36px;font-size:13px;border-color:var(--border-strong);background:var(--control);padding:5px 24px 5px 10px}
.hub-pagebar .hub-device-picker:hover:not(:disabled){background:var(--control-hover)}
.hub-pagebar .hub-grid-toggle{min-height:36px;border-color:var(--border-strong);background:var(--control);color:var(--text);padding:5px 9px;font-size:13px}
.hub-pagebar .hub-grid-toggle[aria-pressed=true]{background:var(--control-active);color:var(--accent)}
.hub-pagebar .hub-capacity{padding-inline:4px;font-variant-numeric:tabular-nums}
.hub-planbar .hub-board-button{font-size:14px}
@container hub-preview (max-width:360px){
 .hub-page-controls{flex-basis:100%}
 .hub-page-controls select{max-width:none}
 .hub-component-actions{width:100%;justify-content:flex-end}
 .hub-pagebar{row-gap:6px}
 .hub-view-controls{flex-basis:100%}
 .hub-pagebar .hub-device-picker{max-width:none}
 .hub-view-status{width:100%;justify-content:space-between}
 .hub-view-status .hub-capacity{margin-inline-start:auto}
}
.hub-canvas.flow{padding:10px}.hub-canvas::-webkit-scrollbar{display:none}.hub-grid-toggle{display:inline-grid;flex-shrink:0}.hub-grid-toggle>span{grid-area:1/1}.hub-grid-label-size{visibility:hidden}
.hub-canvas.flow::-webkit-scrollbar{display:none}
.hub-merge{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:12px 16px;border:1px solid var(--border);border-radius:12px;background:var(--control)}.hub-merge p,.hub-merge-result{margin:0;font-size:13px;line-height:1.5}.hub-merge button{margin-inline-start:auto}.hub-merge-result{color:var(--muted)}

.hub-workbench{grid-template-columns:minmax(0,1fr) 280px;gap:16px;min-height:0;position:relative}
.hub-workbench.inspector-hidden{grid-template-columns:minmax(0,1fr)}
.hub-preview{display:flex;flex-direction:column;min-height:0;padding:12px}
.hub-preview-toolbar{gap:8px;margin-bottom:8px;flex:none}
.hub-component-actions .hub-manager-button{width:36px;padding:8px}
.hub-pagebar{padding-top:8px;margin-bottom:10px;flex:none}
.hub-page-controls select{max-width:none}
.hub-view-status{flex-wrap:wrap;justify-content:flex-end}
.hub-canvas-viewport{position:relative;overflow:auto;overscroll-behavior:contain;min-width:0;min-height:0;flex:1;height:min(72vh,780px);scrollbar-gutter:stable both-edges}
.hub-canvas-frame{flex:none;min-width:100%}
.hub-preview-caption{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:10px;flex:none;text-align:start}
.hub-preview-caption small{flex:1}
.hub-preview-caption select{width:110px;min-height:30px;height:30px;padding:3px 24px 3px 8px;font-size:12px}
.hub-properties{top:0;max-height:none;padding:14px}
.hub-property-heading{margin-bottom:14px}
.hub-properties fieldset{gap:12px}
.hub-properties .hub-widget-switch{margin-bottom:12px}
.hub-inspector-toggle{width:34px;height:34px;padding:7px!important}
@container hub-editor (max-width:680px){.hub-workbench{grid-template-columns:1fr}.hub-properties{max-height:65vh;overflow:auto}.hub-canvas-viewport{flex:none;height:auto;aspect-ratio:var(--hub-preview-ratio);max-height:65vh}}
@media(min-width:901px) and (min-height:601px){
 .hub-workspace{height:100%;display:flex;flex-direction:column;min-height:0;gap:12px}
 .hub-planbar{flex:none;margin:0}
 .hub-workbench{flex:1;min-height:0;align-items:stretch}
 .hub-preview,.hub-properties{height:100%;min-height:0}
 .hub-properties{position:relative;overflow:auto}
 .hub-canvas-viewport{height:0;min-height:80px}
}
.hub-property-heading small{font-size:11px;padding:3px 7px;border-radius:6px;background:var(--control-active);color:var(--accent);white-space:nowrap}
.hub-plan-identity{display:flex;align-items:center;gap:8px;min-width:0;margin:-4px 0 12px;color:var(--muted);font-size:12px}.hub-plan-identity>span{flex:none}.hub-plan-identity code,.hub-plan-id-value{font-family:ui-monospace,Consolas,monospace;overflow-wrap:anywhere;word-break:break-all;user-select:text}.hub-plan-identity code{min-width:0}
</style>

<style scoped>
.hub-save-group{display:flex;align-items:center;gap:8px;min-width:0;margin-left:auto}
.hub-save-group>select{width:180px;flex:0 1 180px;min-width:0;max-width:100%}
.hub-save-buttons{box-sizing:border-box;display:grid;grid-template-rows:repeat(2,minmax(0,1fr));height:var(--hub-field-height);min-width:112px;flex:none;overflow:hidden;border:1px solid var(--border-strong);border-radius:var(--hub-field-radius)}
.hub-save-buttons>button{box-sizing:border-box;min-height:0;height:100%;margin:0;padding:0 10px;border:0;border-radius:0;font-size:11px;line-height:13px;gap:4px;white-space:nowrap;box-shadow:none}
.hub-save-buttons>.hub-save-local{border-bottom:1px solid var(--border-strong)}
.hub-save-buttons>button svg{width:12px;height:12px}
.hub-save-buttons>button:focus-visible{position:relative;z-index:1;outline:2px solid var(--focus);outline-offset:-2px}
@container hub-editor (max-width:680px){.hub-save-group{width:100%}.hub-save-group>select{width:0;flex:1}.hub-plan-picker>label{max-width:320px}}
.hub-modal .hub-file-import{position:relative;display:flex;align-items:center;justify-content:center;gap:8px;min-height:38px;border:1px solid var(--border-strong);border-radius:8px;background:var(--control);cursor:pointer}.hub-file-import:focus-within{outline:2px solid var(--focus);outline-offset:2px}.hub-file-import input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.hub-file-import svg{width:16px;height:16px}.hub-text-toggle{justify-self:start;background:transparent;color:var(--accent);border:0}
</style>
