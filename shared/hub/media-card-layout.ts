export type MediaPreviewState = 'artwork' | 'no-cover' | 'no-title' | 'empty';
export type MediaRect={x:number;y:number;width:number;height:number};
export function mediaCardLayout(width:number,height:number,padding:number,variant:string,share:number,count:number,artwork:boolean,timeline:boolean,target=48){
 const rect=(x=0,y=0,width=0,height=0):MediaRect=>({x,y,width:Math.max(0,width),height:Math.max(0,height)});
 const pad=Math.max(0,Math.min(padding,Math.min(Math.min(width,height)/6,(Math.min(width,height)-target)/2))),x=pad,y=pad,w=Math.max(0,width-pad*2),h=Math.max(0,height-pad*2),gap=8;
 if (count === 0) return {cover:rect(),copy:rect(x,y,w,h),keys:rect(),time:rect(),stacked:false,side:false};
 const keysCount=Math.max(1,Math.min(3,count)),keyH=Math.min(target,h),transport=variant==='media-transport',editorial=variant==='media-editorial'||variant==='media-split',vinyl=variant==='media-vinyl';
 const side=(transport||!artwork||h<100)&&h<180&&w>=keysCount*target+(transport?108:80);
 if(side){const keyW=keysCount*target,copyW=w-keyW-gap,timeH=timeline&&h>=110?28:0;return {cover:rect(),copy:rect(x,y,copyW,h-(timeH?timeH+4:0)),keys:rect(x+w-keyW,y+(h-keyH)/2,keyW,keyH),time:timeH?rect(x,y+h-timeH,copyW,timeH):rect(),stacked:false,side:true};}
 const keyW=Math.min(width,Math.max(w,keysCount*target)),keys=rect((width-keyW)/2,y+h-keyH,keyW,keyH);
 const hasArt=artwork&&!transport;
 if(hasArt&&w<180){const coverSize=Math.min(w,h-keyH-38,Math.max(40,Math.round(w*share/100)));if(coverSize>=40){return {cover:rect(x+(w-coverSize)/2,y,coverSize,coverSize),copy:rect(x,y+coverSize+gap,w,Math.max(0,keys.y-y-coverSize-gap-4)),keys,time:rect(),stacked:true,side:false};}}
 let coverW=hasArt&&w>=180&&h>=100?Math.min(Math.round(w*Math.max(25,Math.min(66,share))/100),w-80-gap):0;
 const fullControls=coverW>0&&w-coverW-gap<keysCount*target;
 const coverH=fullControls?Math.max(0,h-keyH-4):h;
 if(vinyl)coverW=Math.min(coverW,coverH);
 const copyW=w-(coverW>0?coverW+gap:0),copyX=coverW&&!editorial?x+coverW+gap:x;
 const available=fullControls?coverH:h-keyH-4,timeH=timeline&&available>=74?28:0;
 const copy=rect(copyX,y,copyW,available-(timeH?timeH+4:0));
 return {cover:coverW?rect(editorial?x+w-coverW:x,y+(coverH-(vinyl?coverW:coverH))/2,coverW,vinyl?coverW:coverH):rect(),copy,keys:fullControls||!coverW?keys:rect(copyX,keys.y,copyW,keyH),time:timeH?rect(copyX,y+available-timeH,copyW,timeH):rect(),stacked:false,side:false};
}
export function mediaTextRows(height:number,artist:boolean,album:boolean,source:boolean){
 let budget=Math.max(0,height)-(height>=64?42:26);
 const artistH=artist&&budget>=17?17:0;budget-=artistH;
 const albumH=album&&budget>=16?16:0;budget-=albumH;
 const sourceH=source&&budget>=16?16:0;
 return {source:sourceH,artist:artistH,album:albumH,title:Math.max(0,height-sourceH-artistH-albumH)};
}
export function mediaCopyLayout(height:number,maximum:number,lines:number,artist:boolean,album:boolean,source:boolean,vertical='center',scale=1){
 const allocation=mediaTextRows(height/scale,artist,album,source);
 const title=height<16*scale?0:Math.min(allocation.title,maximum*1.2*lines)*scale,sourceH=allocation.source*scale,artistH=allocation.artist*scale,albumH=allocation.album*scale;
 const used=title+sourceH+artistH+albumH,top=vertical==='top'?0:Math.max(0,height-used)/(vertical==='bottom'?1:2);
 return {source:sourceH,artist:artistH,album:albumH,title,top};
}
