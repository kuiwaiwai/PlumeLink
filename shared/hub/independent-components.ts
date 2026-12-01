import {parseHub,type HubDocument,type HubPage} from './model';

export function independentComponents(document:HubDocument):HubDocument|null {
 const next:HubDocument=JSON.parse(JSON.stringify(document));
 if(!next.appearances)next.appearances={portrait:next.appearance?{...next.appearance}:null,landscape:next.appearance?{...next.appearance}:null};
 delete next.appearance;
 function separate(pages:HubPage[]){
  const used=new Set(pages.flatMap(page=>[page.id,...page.widgets.map(widget=>widget.id)]));
  for(const page of pages){
   const portrait=new Set(page.portrait.map(position=>position.id));
   for(const position of page.landscape){
    if(!portrait.has(position.id))continue;
    const original=page.widgets.find(widget=>widget.id===position.id)!;
    let candidate=(BigInt('0x'+original.id)^0x9e3779b97f4a7c15n)&0xffffffffffffffffn;
    while(used.has(candidate.toString(16).padStart(16,'0')))candidate=(candidate+1n)&0xffffffffffffffffn;
    const id=candidate.toString(16).padStart(16,'0');used.add(id);
    page.widgets.push({...JSON.parse(JSON.stringify(original)),...position,id});position.id=id;
   }
  }
 }
 separate(next.pages);if(next.backup)separate(next.backup.pages);
 next.mode='separate';
 return parseHub(JSON.stringify(next));
}
