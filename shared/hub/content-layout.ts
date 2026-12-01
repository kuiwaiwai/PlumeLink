export function keyTarget(scale=1){
 return scale>0&&Number.isFinite(scale)?Math.max(48,Math.ceil(48/scale)):48;
}
export function controlFrame(width:number,height:number,padding:number,showTitle:boolean,titleHeight:number,caption:boolean,minimumWidth=48,minimumHeight=48){
 const inset=Math.max(0,Math.min(padding,(width-minimumWidth)/2,(height-minimumHeight)/2));
 const innerHeight=Math.max(0,height-inset*2),innerWidth=Math.max(0,width-inset*2);
 const header=showTitle&&innerHeight>=minimumHeight+titleHeight+5?titleHeight:0;
 const available=innerHeight-(header?header+5:0);
 const footer=caption&&available>=minimumHeight+22?Math.min(32,available-minimumHeight-6):0;
 return {inset,width:innerWidth,height:Math.max(0,available-(footer?footer+4:0)),header,footer};
}
export function timerLayout(width:number,height:number,padding:number,title:boolean,titleHeight:number,caption:boolean,target:number){
 const pair=2*target+6;
 const beside=height<Math.max(96,target+42)&&width>=target+52;
 const labelWidth=beside?52:0,columns=width>=pair+labelWidth?2:1;
 const keysWidth=columns===2?pair:target;
 const frame=controlFrame(width,height,padding,title&&!beside&&height>=144,titleHeight,caption&&!beside,keysWidth+labelWidth,beside?target:target+42);
 const controlsWidth=beside?keysWidth:frame.width,rowsHeight=columns===2?target:pair;
 const controlsHeight=Math.min(rowsHeight,beside?frame.height:Math.min(frame.height,Math.max(target,frame.height-42)));
 return {frame,beside,columns,controlsWidth,controlsHeight,copyWidth:beside?Math.max(0,frame.width-controlsWidth-8):frame.width,copyHeight:beside?frame.height:Math.max(0,frame.height-controlsHeight-8),target};
}
function keyColumns(width:number,count:number,list:boolean,dock:boolean,target:number){
 return list?1:Math.max(1,Math.min(dock?count:2,count,Math.floor((width+6)/(target+6))));
}
export function keyMinimumWidth(width:number,count:number,list:boolean,dock:boolean,target=48){
 const columns=keyColumns(width,count,list,dock,target);
 return columns*target+(columns-1)*6;
}
export function clockLayout(width:number,height:number,scale:number,variant:string,hasDate:boolean){
 const stacked=variant==='clock-stack'&&height>=112*scale&&height>width*.9;
 const paired=variant==='clock-world';
 const beside=paired&&(width>=height*1.2||height<80*scale);
 const date=hasDate&&height>=(paired?(beside?80:130):64)*scale?Math.min(30*scale,height/4):0;
 const available=Math.max(0,height-(date?date+6:0));
 const number=paired&&!beside?Math.max(0,(available-8)/2):available;
 return {stacked,beside,world:paired?number:0,date,number};
}
export function keyGridLayout(width:number,height:number,count:number,list:boolean,dock:boolean,target=48){
 const columns=keyColumns(width,count,list,dock,target);
 const rows=Math.max(1,Math.ceil(count/columns)),visible=Math.min(rows,Math.max(1,Math.floor((height+6)/(target+6))));
 const spare=Math.max(0,height-visible*target-(visible-1)*6);
 const peek=target>48&&rows>visible&&spare>=12?Math.min(18,spare):0;
 const cellHeight=Math.max(0,(height-peek-(visible-1)*6)/visible);
 return {columns,rows,cellHeight,scrollable:rows>visible};
}
