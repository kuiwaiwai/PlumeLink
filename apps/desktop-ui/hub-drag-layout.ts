import type {FlowFrame} from '../../shared/hub/flow-layout';
import {widgetSizes,type Cell} from '../../shared/hub/grid';

export function compactDropCell(widgets:readonly Cell[],frames:Record<string,FlowFrame>,point:{x:number;y:number},size:Cell['size'],anchor:{x:number;y:number},columns:number,rows:number,gap=0){
 let nearest:Cell|undefined,distance=Infinity;
 for(const widget of widgets){
  const frame=frames[widget.id];if(!frame)continue;
  const dx=Math.max(frame.x-point.x,0,point.x-frame.x-frame.width);
  const dy=Math.max(frame.y-point.y,0,point.y-frame.y-frame.height);
  const next=dx*dx+dy*dy;if(next<distance){distance=next;nearest=widget;}
 }
 if(!nearest)return null;
 const frame=frames[nearest.id],[targetWidth,targetHeight]=widgetSizes[nearest.size],[width,height]=widgetSizes[size];
 const stepX=(frame.width+gap)/targetWidth,stepY=(frame.height+gap)/targetHeight;
 return {
  x:Math.max(0,Math.min(columns-width,Math.round(nearest.x+(point.x-frame.x-anchor.x*(width*stepX-gap))/stepX))),
  y:Math.max(0,Math.min(rows-height,Math.round(nearest.y+(point.y-frame.y-anchor.y*(height*stepY-gap))/stepY))),
 };
}
