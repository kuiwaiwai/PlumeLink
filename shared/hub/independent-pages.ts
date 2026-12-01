import {cellMask, hubGrid, placeWidgets, portraitGrid, rotateWidgets, turnedSize, type Grid} from './grid';
import type {HubDocument, HubPage, HubWidget} from './model';

type Position=HubPage['portrait'][number];

function withoutWidgets(page:HubPage, removed:Set<string>):HubPage {
  return {...page,widgets:page.widgets.filter(w=>!removed.has(w.id)),
    portrait:page.portrait.filter(p=>!removed.has(p.id)),landscape:page.landscape.filter(p=>!removed.has(p.id))};
}

export function updatedBackup(backup:HubDocument['backup'], previous:HubDocument|undefined, pages:HubPage[]) {
  if(!backup||previous?.mode!=='auto')return backup;
  const current=new Map(pages.map(page=>[page.id,new Set(page.widgets.map(w=>w.id))]));
  const archived=backup.pages.filter(page=>current.has(page.id)).map(page=>{
    const before=previous.pages.find(p=>p.id===page.id);
    const removed=new Set(before?.widgets.map(w=>w.id).filter(id=>!current.get(page.id)!.has(id)));
    return removed.size?withoutWidgets(page,removed):page;
  });
  return archived.length?{pages:archived}:undefined;
}

function fit(fixed:Position[], additions:Position[], grid:Grid) {
  const reserved=fixed.reduce((mask,p)=>mask|cellMask(p.size,p.x,p.y,grid),0);
  return placeWidgets(additions,undefined,grid,false,reserved);
}

type Direction='portrait'|'landscape';

export function transferWidget(source:HubPage, target:HubPage, widget:HubWidget,
    edit?:{direction:Direction;automatic:boolean;resized:boolean}):Direction|undefined {
  const placement:Partial<Record<Direction,Position>>={};
  const first=edit?.direction??'portrait';
  const order:Direction[]=[first,first==='portrait'?'landscape':'portrait'];
  for(const direction of order){
    const old=source[direction].find(p=>p.id===widget.id);
    if(!old)continue;
    let size=old.size;
    if(edit?.resized)size=direction===first?widget.size:edit.automatic?turnedSize(widget.kind,widget.size):old.size;
    const grid=direction==='portrait'?portraitGrid:hubGrid;
    const chosen=placement[first];
    const rotated=edit?.automatic&&chosen?rotateWidgets([chosen],grid)?.[0]:undefined;
    const preferred=rotated?.size===size?rotated:{...old,size};
    const free=fit(target[direction],[preferred],grid)?.[0];
    if(!free)return direction;
    placement[direction]=free;
  }
  for(const direction of ['portrait','landscape'] as const){
    const next=placement[direction];
    if(next){
      target[direction].push(next);
      source[direction]=source[direction].filter(p=>p.id!==widget.id);
    }
  }
  const original=source.widgets.find(w=>w.id===widget.id)!;
  let size=original.size;
  if(edit?.resized)size=cellMask(widget.size,0,0)?widget.size:turnedSize(widget.kind,widget.size);
  target.widgets.push({...widget,size,x:0,y:0,...placement.landscape});
  source.widgets=source.widgets.filter(w=>w.id!==widget.id);
}

function continuationTitle(title:string, used:Set<string>) {
  for(let n=2;;n++){
    const suffix=' ('+n+')';
    const name=title.slice(0,48-suffix.length).replace(/[\uD800-\uDBFF]$/,'').trimEnd()+suffix;
    if(!used.has(name)){used.add(name);return name;}
  }
}

export function restorePages(pages:HubPage[], archived:HubPage[], newId:()=>string):HubPage[] {
  const result:HubPage[]=[],names=new Set(pages.map(p=>p.title));
  for(const page of pages){
    const saved=archived.find(p=>p.id===page.id);
    if(!saved){result.push(page);continue;}
    const current=new Map(page.widgets.map(w=>[w.id,w]));
    // A widget present in both former layouts was visible with either conversion basis.
    const both=new Set(saved.portrait.filter(p=>saved.landscape.some(l=>l.id===p.id)).map(p=>p.id));
    const layout=withoutWidgets(saved,new Set([...both].filter(id=>!current.has(id))));
    const restored:HubPage={...page,portrait:layout.portrait,landscape:layout.landscape,
      widgets:layout.widgets.map(w=>({...(current.get(w.id)??w),size:w.size,x:w.x,y:w.y}))};
    result.push(restored);
    const extra=page.widgets.filter(w=>!layout.widgets.some(original=>original.id===w.id));
    if(!extra.length)continue;
    const ids=new Set(extra.map(w=>w.id));
    const portrait=page.portrait.filter(p=>ids.has(p.id)),landscape=page.landscape.filter(p=>ids.has(p.id));
    const placedPortrait=fit(restored.portrait,portrait,portraitGrid),placedLandscape=fit(restored.landscape,landscape,hubGrid);
    const overflow=new Set<string>();
    for(const widget of extra){
      const id=widget.id;
      const p=placedPortrait&&placedLandscape?placedPortrait.find(p=>p.id===id)
        :fit(restored.portrait,[portrait.find(p=>p.id===id)!],portraitGrid)?.[0];
      const l=placedPortrait&&placedLandscape?placedLandscape.find(p=>p.id===id)
        :fit(restored.landscape,[landscape.find(p=>p.id===id)!],hubGrid)?.[0];
      if(!p||!l){overflow.add(id);continue;}
      restored.portrait.push(p);restored.landscape.push(l);restored.widgets.push({...widget,...l});
    }
    if(overflow.size)result.push({...page,id:newId(),title:continuationTitle(page.title,names),
      widgets:extra.filter(w=>overflow.has(w.id)),portrait:portrait.filter(p=>overflow.has(p.id)),landscape:landscape.filter(p=>overflow.has(p.id))});
  }
  return result;
}
