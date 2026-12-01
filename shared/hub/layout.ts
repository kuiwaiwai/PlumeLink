import policy from './layout-policy.json';
import catalog from './catalog.json';

const bound=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,Number.isFinite(value)?value:min));
const tokens=policy.tokens;
export function tileMetrics(width:number,height:number,font:string,variant='',fontScale=1){
  width=bound(width,0,8192);height=bound(height,0,8192);fontScale=bound(fontScale,.8,2);
  const structure=catalog.styles.find(style=>style.id===variant)?.layout||'metric.reading';
  const definition=policy.structures[structure as keyof typeof policy.structures];
  const scale=font==='small'?.82:font==='large'?1.18:1;
  const narrow=width<112,compact=height<120*fontScale,horizontal=width>=180&&width>=height*1.45;
  const inset=Math.round(Math.max(0,Math.min(tokens.maximumInset,definition.inset,width/9,height/7)));
  const gap=compact?tokens.compactGap:tokens.gap;
  const primary=Math.min(definition.primaryHeight,48)*fontScale;
  const headerHeight=Math.ceil(tokens.headerLine*fontScale),captionHeight=Math.ceil(tokens.captionLine*fontScale);
  const contentHeight=Math.max(0,height-inset*2);
  const showHeader=contentHeight>=primary+gap+headerHeight;
  const afterHeader=contentHeight-(showHeader?headerHeight+gap:0);
  const showCaption=afterHeader>=primary+gap+captionHeight;
  const plotAllowed=afterHeader>=primary+gap+tokens.plotMinimum;
  return {structure,narrow,compact,horizontal,inset,gap,showHeader,showCaption,plotAllowed,
    stackedClock:structure==='clock.digits'&&height>width*.9&&height>=112*fontScale,
    headerHeight,captionHeight,
    numberSize:Math.round(bound(Math.min(width*definition.widthScale,height*definition.heightScale)/fontScale,tokens.minimumReading,definition.maximumReading)*scale),
    badgeSize:Math.round(bound(Math.min(width-inset*2,height*.30),32,72)),
    controlHeight:Math.round(bound((height-inset*2-28*fontScale)*.7,tokens.target,96))};
}

export function innerRadius(radius:number,padding:number,shortSide:number){
 return Math.round(bound(radius-padding,0,Math.min(24,Math.max(0,shortSide)/2)));
}

export function controlMetrics(width:number,height:number,count:number,padding:number,layout:string,column=false){
 count=Math.max(1,Math.min(3,count));
 const gap=tokens.controlGap,target=tokens.target;
 const one={mode:'row',width:target*count+gap*(count-1),height:target};
 const stack={mode:'stack',width:target*2+gap,height:target*2+gap};
 const vertical={mode:'column',width:target,height:target*count+gap*(count-1)};
 const choices=count===1?[one]:column?[vertical,stack,one]:layout==='stack'?[stack,one,vertical]:[one,stack,vertical];
 const fitted=choices.find(p=>width>=p.width&&height>=p.height);
 const result=fitted||one;
 return {...result,gap,fits:!!fitted,inset:Math.max(0,Math.min(padding,Math.floor((width-result.width)/2),Math.floor((height-result.height)/2)))};
}
