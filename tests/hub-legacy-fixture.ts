import {newWidget as create,type HubWidget} from '../shared/hub/model';
export function newWidget(kind:HubWidget['kind'],title:string){const {options:_options,...widget}=create(kind,title);return {...widget,size:kind==='text'||kind==='metric'?'2x2' as const:'2x1' as const};}

import {hubId,normalizeHub,type HubDocument} from '../shared/hub/model';
export function automaticHub():HubDocument {
 const items=[['clock','Clock','4x3',0,0],['metric','CPU','2x2',4,0],['metric','Memory','2x2',6,0],['media','Media','4x1',4,2],['action','Action','2x1',4,3],['volume','Volume','2x1',6,3]] as const;
 const widgets=items.map(([kind,title,size,x,y])=>({...create(kind,title),size,x,y}));
 return normalizeHub({version:8,mode:'auto',appearance:{preset:'night',density:'standard'},pages:[{id:hubId(),title:'HuB',interval:2,widgets,portrait:[],landscape:[]}]},true)!;
}
