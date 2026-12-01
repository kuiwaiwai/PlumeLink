export const hubGrid = { columns: 4, rows: 3 } as const;
export const widgetSizes = { "1x2": [1, 2], "2x1": [2, 1], "2x2": [2, 2], "2x3": [2, 3], "3x2": [3, 2] } as const;
export type WidgetSize = keyof typeof widgetSizes;
export type Grid = {columns:number;rows:number};
export const portraitGrid:Grid={columns:3,rows:4};
export type Cell = { kind?:string; id: string; size: WidgetSize; x: number; y: number };
export function cellMask(size: WidgetSize, x: number, y: number, grid:Grid=hubGrid): number {
  const [width, height] = widgetSizes[size];
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + width > grid.columns || y + height > grid.rows) return 0;
  let mask = 0;
  for (let row = y; row < y + height; row++) for (let column = x; column < x + width; column++) mask |= 1 << (row * grid.columns + column);
  return mask;
}
export function validGrid(widgets: readonly Cell[], grid:Grid=hubGrid): boolean {
  let occupied = 0;
  for (const widget of widgets) {
    const mask = cellMask(widget.size, widget.x, widget.y,grid);
    if (!mask || occupied & mask) return false;
    occupied |= mask;
  }
  return true;
}
export function placeWidgets<T extends Cell>(widgets: readonly T[], fixed?: { id: string; x: number; y: number }, grid:Grid=hubGrid, rotate=false): T[] | null {
  if (widgets.length > 6 || widgets.reduce((sum, w) => sum + widgetSizes[w.size][0] * widgetSizes[w.size][1], 0) > 12) return null;
  const placed = widgets.map(widget => ({ ...widget }));
  let occupied = 0;
  if (fixed) {
    const widget = placed.find(w => w.id === fixed.id);
    if (!widget || !(occupied = cellMask(widget.size, fixed.x, fixed.y,grid))) return null;
    widget.x = fixed.x; widget.y = fixed.y;
  }
  const remaining = placed.filter(w => w.id !== fixed?.id).sort((a, b) => {
    const area = (w: Cell) => widgetSizes[w.size][0] * widgetSizes[w.size][1];
    return area(b) - area(a);
  });
  const failed = new Set<number>();
  function search(index: number, used: number): boolean {
    if (index === remaining.length) return true;
    const key = index * 4096 + used;
    if (failed.has(key)) return false;
    const widget = remaining[index];
    const positions = [widget.y * grid.columns + widget.x, ...Array.from({ length: 12 }, (_, i) => i)];
    const original=widget.size;
    const choices=rotate?[original,...supportedSizes(widget.kind).filter(size=>size!==original&&area(size)===area(original))]:[original];
    for(const size of choices)for (const cell of new Set(positions)) {
      const x = cell % grid.columns, y = Math.floor(cell / grid.columns), mask = cellMask(size, x, y,grid);
      if (mask && !(used & mask)) {
        widget.x = x; widget.y = y;widget.size=size;
        if (search(index + 1, used | mask)) return true;
      }
    }
    widget.size=original;
    failed.add(key); return false;
  }
  return search(0, occupied) ? placed : null;
}

export function area(size:WidgetSize){const [w,h]=widgetSizes[size];return w*h;}
export function supportedSizes(kind?:string):WidgetSize[] {
  if(kind==="media"||kind==="volume")return ["2x1","2x2"];
  if(kind==="clock")return ["2x1","2x2"];
  if(kind==="text")return ["2x2","2x3","3x2"];
  if(kind==="action")return ["1x2","2x1","2x2"];
  return Object.keys(widgetSizes) as WidgetSize[];
}
export function turnedSize(kind:string|undefined,size:WidgetSize):WidgetSize {
  const [w,h]=widgetSizes[size];const rotated=`${h}x${w}` as WidgetSize;
  return supportedSizes(kind).includes(rotated)?rotated:size;
}
export function rotateWidgets<T extends Cell>(widgets:readonly T[], grid:Grid):T[]|null {
  if(widgets.length>6)return null;
  const preferred=widgets.map(widget=>{
    const [width,height]=widgetSizes[widget.size];
    return {...widget,size:turnedSize(widget.kind,widget.size),
      x:grid.columns===3?grid.columns-widget.y-height:widget.y,
      y:grid.columns===3?widget.x:grid.rows-widget.x-width};
  });
  if(validGrid(preferred,grid))return preferred;
  if(preferred.reduce((sum,w)=>sum+area(w.size),0)>12)return null;
  type Step={cost:number;x:number;y:number;size:WidgetSize};
  const memo=new Map<number,Step|null>();
  function solve(index:number,used:number):Step|null {
    if(index===preferred.length)return {cost:0,x:0,y:0,size:"2x1"};
    const key=index*4096+used;if(memo.has(key))return memo.get(key)!;
    const widget=preferred[index],[width,height]=widgetSizes[widget.size];let best:Step|null=null;
    const sizes=[widget.size,...supportedSizes(widget.kind).filter(size=>size!==widget.size&&area(size)===area(widget.size))];
    for(const size of sizes){const [w,h]=widgetSizes[size];
      for(let y=0;y+h<=grid.rows;y++)for(let x=0;x+w<=grid.columns;x++){
        const mask=cellMask(size,x,y,grid);if(used&mask)continue;
        const distance=Math.abs(2*x+w-(2*widget.x+width))+Math.abs(2*y+h-(2*widget.y+height));
        const cost=(size===widget.size?0:10000)+(x===widget.x&&y===widget.y?0:100)+distance;
        if(best&&cost>=best.cost)continue;
        const rest=solve(index+1,used|mask);if(rest&&(!best||cost+rest.cost<best.cost))best={cost:cost+rest.cost,x,y,size};
      }
    }
    memo.set(key,best);return best;
  }
  if(!solve(0,0))return null;
  let occupied=0;
  return preferred.map((widget,index)=>{
    const step=memo.get(index*4096+occupied)!;occupied|=cellMask(step.size,step.x,step.y,grid);
    return {...widget,size:step.size,x:step.x,y:step.y};
  });
}
