export const hubGrid = {columns:8,rows:4} as const;
export const portraitGrid = {columns:4,rows:8} as const;
export const gridCells=32;
type Dimension=1|2|3|4|5|6|7|8;
export type WidgetSize=`${Dimension}x${Dimension}`;
export const widgetSizes=Object.fromEntries(Array.from({length:8},(_,w)=>Array.from({length:8},(_,h)=>[`${w+1}x${h+1}`,[w+1,h+1]])).flat()) as Record<WidgetSize,readonly [number,number]>;
export type Grid={columns:number;rows:number};
export type Cell={kind?:string;id:string;size:WidgetSize;x:number;y:number};
export function validSize(value:string):value is WidgetSize {if(!/^[1-8]x[1-8]$/.test(value))return false;const [w,h]=widgetSizes[value as WidgetSize];return w<=4||h<=4;}
export function area(size:WidgetSize){const [w,h]=widgetSizes[size];return w*h;}
export function supportedSizes(kind?:string):WidgetSize[]{
 const preferred:WidgetSize[]=['1x1','2x1','1x2','2x2','3x2','2x3','4x2','2x4','4x3','3x4','4x4','8x2','2x8','8x4','4x8'];
 return [...new Set([...preferred,...Object.keys(widgetSizes) as WidgetSize[]])].filter(size=>{if(!validSize(size))return false;const [w,h]=widgetSizes[size];return kind==='calendar'||kind==='dpad'?w>=3&&h>=3:kind==='countdown'||kind==='text'||kind==='system'||kind==='pet'?w>=2&&h>=2:kind==='media'||kind==='volume'||kind==='clock'||kind==='action'||kind==='connection'||kind==='timer'?w*h>=2:kind==='launcher'?w*h>=4:true;});
}
export function cellMask(size:WidgetSize,x:number,y:number,grid:Grid=hubGrid):number {
 const shape=widgetSizes[size];if(!shape||grid.columns*grid.rows>32)return 0;const [w,h]=shape;
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+w>grid.columns||y+h>grid.rows)return 0;
 let mask=0;for(let r=y;r<y+h;r++)for(let c=x;c<x+w;c++)mask|=1<<(r*grid.columns+c);return mask>>>0;
}
export function validGrid(widgets:readonly Cell[],grid:Grid=hubGrid){let occupied=0;for(const widget of widgets){const mask=cellMask(widget.size,widget.x,widget.y,grid);if(!mask||(occupied&mask)!==0)return false;occupied=(occupied|mask)>>>0;}return true;}
export function turnedSize(kind:string|undefined,size:WidgetSize):WidgetSize{const [w,h]=widgetSizes[size];const next=`${h}x${w}` as WidgetSize;return supportedSizes(kind).includes(next)?next:size;}
export function placeWidgets<T extends Cell>(widgets:readonly T[],fixed?:{id:string;x:number;y:number},grid:Grid=hubGrid,rotate=false,reserved=0):T[]|null {
 if(widgets.length>32||widgets.reduce((sum,w)=>sum+area(w.size),0)>grid.columns*grid.rows)return null;
 const placed=widgets.map(w=>({...w}));if(!reserved&&!fixed&&validGrid(placed,grid))return placed;
 let occupied=reserved;if(fixed){const w=placed.find(w=>w.id===fixed.id);if(!w)return null;const mask=cellMask(w.size,fixed.x,fixed.y,grid);if(!mask||(mask&occupied))return null;occupied|=mask;w.x=fixed.x;w.y=fixed.y;}
 const remaining=placed.filter(w=>w.id!==fixed?.id).sort((a,b)=>area(b.size)-area(a.size));
 const failed=new Set<string>();let budget=30000;
 function search(index:number,used:number):boolean {
  if(index===remaining.length)return true;if(--budget<0)return false;const key=`${index}:${used}`;if(failed.has(key))return false;
  const w=remaining[index],original=w.size,turned=turnedSize(w.kind,original),choices=rotate&&turned!==original?[original,turned]:[original];
  const positions=new Set([w.y*grid.columns+w.x,...Array.from({length:grid.columns*grid.rows},(_,i)=>i)]);
  for(const size of choices)for(const cell of positions){const x=cell%grid.columns,y=Math.floor(cell/grid.columns),mask=cellMask(size,x,y,grid);if(mask&&!(used&mask)){w.x=x;w.y=y;w.size=size;if(search(index+1,(used|mask)>>>0))return true;}}
  w.size=original;failed.add(key);return false;
 }
 return search(0,occupied)?placed:null;
}
export function relocateWidgets<T extends Cell>(widgets:readonly T[],id:string,x:number,y:number,grid:Grid):T[]|null {
 const source=widgets.find(widget=>widget.id===id);
 if(!source)return null;
 const target=cellMask(source.size,x,y,grid);
 if(!target)return null;
 const displaced:T[]=[];
 let reserved=target;
 for(const widget of widgets){
  if(widget.id===id)continue;
  const mask=cellMask(widget.size,widget.x,widget.y,grid);
  if(!mask||(mask&reserved)!==0)displaced.push(widget);
  else reserved|=mask;
 }
 const moved={...source,x,y};
 if(!displaced.length)return widgets.map(widget=>widget.id===id?moved:widget);
 const preferred=displaced.map(widget=>({...widget,x:source.x+widget.x-x,y:source.y+widget.y-y}));
 const exchange=preferred.every(widget=>{const mask=cellMask(widget.size,widget.x,widget.y,grid);return mask!==0&&!(mask&reserved);})&&validGrid(preferred,grid);
 const replacements=exchange?preferred:placeWidgets(displaced,undefined,grid,false,reserved);
 if(!replacements)return placeWidgets(widgets,{id,x,y},grid);
 const byId=new Map(replacements.map(widget=>[widget.id,widget]));
 return widgets.map(widget=>widget.id===id?moved:byId.get(widget.id)||widget);
}
export function rotateWidgets<T extends Cell>(widgets:readonly T[],grid:Grid):T[]|null {
 const portrait=grid.rows>grid.columns;
 const preferred=widgets.map(w=>{const [width,height]=widgetSizes[w.size];return {...w,size:turnedSize(w.kind,w.size),x:portrait?grid.columns-w.y-height:w.y,y:portrait?w.x:grid.rows-w.x-width};});
 return validGrid(preferred,grid)?preferred:placeWidgets(preferred,undefined,grid,true);
}
