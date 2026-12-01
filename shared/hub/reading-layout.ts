export function readingLayout(width:number,height:number,scale:number,presentation:string,hasCaption:boolean,chartPercent:number,segmented=false){
 width=Math.max(0,width);height=Math.max(0,height);scale=Math.max(.8,Math.min(2,Number.isFinite(scale)?scale:1));
 const gap=6,caption=hasCaption&&height>=64*scale?Math.min(30*scale,height/4):0;
 const ring=presentation==='ring'&&width>=88*scale&&height-caption-(caption>0?gap:0)>=88*scale;
 const remaining=Math.max(0,height-caption-(caption>0?gap:0)),bar=presentation==='bar'||presentation==='ring';
 const requested=presentation==='value'?0:bar?segmented?18:8:Math.max(12,height*Math.max(10,Math.min(80,chartPercent))/100);
 const candidate=ring?0:Math.max(0,Math.min(requested,remaining-32*scale-gap)),minimum=bar?8:12;
 const chart=candidate>=minimum?candidate:0;
 return {ring,caption,number:Math.max(0,remaining-(chart>0?chart+gap:0)),chart,gap};
}
