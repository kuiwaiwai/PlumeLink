export function volumeLayout(width:number,height:number,padding:number,title:number,footer:number,preferColumn:boolean,mute:boolean){
  width=Math.max(0,width);height=Math.max(0,height);
  const column=width<104||preferColumn&&height>=104||height>width*1.3&&height>=160;
  const primary=mute&&column?104:48;
  const header=title>0&&height>=primary+title+8?title:0;
  const caption=footer>0&&height>=primary+header+(header>0?8:0)+footer+8?footer:0;
  const reserved=header+(header>0?8:0)+caption+(caption>0?8:0);
  const inset=Math.max(0,Math.min(padding,(width-(mute&&!column?104:48))/2,(height-primary-reserved)/2));
  return {column,header,caption,inset};
}
