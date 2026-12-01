import {widgetSizes, type WidgetSize} from './grid';
import {HUB_UNIT,gridSpan} from './grid-layout';

export interface FlowFrame { x:number; y:number; width:number; height:number }
type Placement = {id:string; x:number; y:number; size:WidgetSize};
type Item = Placement & {columns:number;rows:number};

export function flowLayout(placements:readonly Placement[],columns:number,gap:number){
  const items:Item[]=placements.map(item=>({...item,columns:widgetSizes[item.size][0],rows:widgetSizes[item.size][1]}));
  const frames:Record<string,FlowFrame>={};
  const bands:Item[][]=[];
  let bandEnd=-1;
  for(const item of [...items].sort((a,b)=>a.y-b.y||a.x-b.x)){
    if(item.y>=bandEnd)bands.push([]);
    bands[bands.length-1].push(item);
    bandEnd=Math.max(bandEnd,item.y+item.rows);
  }
  const step=HUB_UNIT+gap,width=columns*step-gap,rows=columns===4?8:4;
  let height=0;
  for(const band of bands){
    const top=Math.min(...band.map(item=>item.y)),bottom=Math.max(...band.map(item=>item.y+item.rows));
    for(const item of band)frames[item.id]={
      x:item.x*step,
      y:height+(item.y-top)*step,
      width:gridSpan(item.columns,HUB_UNIT,gap),
      height:gridSpan(item.rows,HUB_UNIT,gap),
    };
    height+=(bottom-top)*step;
  }
  return {width,height:Math.max(0,height-gap),fitHeight:rows*step-gap,frames};
}
