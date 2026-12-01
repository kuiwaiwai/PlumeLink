import {expect,it,vi} from 'vitest';
import {defaultHub,newWidget} from '../shared/hub/model';
import {exportPetPlan,importPetPlan} from '../apps/desktop-ui/composables/hub-plan-package';
vi.mock('../apps/desktop-ui/bridge',()=>({invokeWithTimeout:vi.fn(async(_command:string,args:{action:string;source?:string;id?:string})=>{
 if(args.action==='read'||args.action==='image-read')return {source:(args.action==='read'?'data:image/webp;base64,':'data:image/png;base64,')+(args.id==='a'.repeat(64)?'AA==':args.id==='b'.repeat(64)?'AQ==':Buffer.from(args.id!,'hex').toString('base64'))};
 const bytes=args.source!.split(',')[1];return {id:bytes==='AA=='?'a'.repeat(64):bytes==='AQ=='?'b'.repeat(64):Buffer.from(bytes,'base64').toString('hex')};
})}));
function document(){const doc=defaultHub();const widget=newWidget('pet','Companion','pet-companion');widget.x=0;widget.y=0;widget.size='2x2';widget.options={...widget.options,petAsset:'a'.repeat(64)};doc.pages=[{...doc.pages[0],widgets:[widget],portrait:[{id:widget.id,x:0,y:0,size:'2x2'}],landscape:[{id:widget.id,x:0,y:0,size:'2x2'}]}];return doc;}
it('bundles originals with exported layouts without inflating the layout schema',async()=>{
 const doc=document();const encoded=await exportPetPlan(doc),bundle=JSON.parse(encoded);
 expect(bundle.document).toEqual(doc);expect(bundle.assets['a'.repeat(64)]).toBe('data:image/webp;base64,AA==');
 expect(await importPetPlan(encoded)).toEqual(doc);
});
it('rejects bundles missing or substituting a referenced original',async()=>{
 const doc=document();expect(await importPetPlan(JSON.stringify({format:'plumelink-hub',version:1,document:doc,assets:{}}))).toBeNull();
 doc.pages[0].widgets[0].options!.petAsset='b'.repeat(64);
 expect(await importPetPlan(JSON.stringify({format:'plumelink-hub',version:1,document:doc,assets:{['b'.repeat(64)]:'data:image/webp;base64,AA=='}}))).toBeNull();
});
it('retains plain JSON import and export for layouts without pet assets',async()=>{
 const doc=defaultHub();expect(await exportPetPlan(doc)).toBe(JSON.stringify(doc));expect(await importPetPlan(JSON.stringify(doc))).toEqual(doc);
});
it('bundles image widgets and companion backgrounds, rejecting missing or substituted images',async()=>{
 const doc=document();doc.pages[0].widgets[0].options!.imageAsset='b'.repeat(64);
 const encoded=await exportPetPlan(doc),bundle=JSON.parse(encoded);
 expect(bundle.images['b'.repeat(64)]).toBe('data:image/png;base64,AQ==');expect(await importPetPlan(encoded)).toEqual(doc);
 bundle.images={};expect(await importPetPlan(JSON.stringify(bundle))).toBeNull();
 bundle.images={['b'.repeat(64)]:'data:image/png;base64,AA=='};expect(await importPetPlan(JSON.stringify(bundle))).toBeNull();
});

it('includes originals referenced only by the archived independent layout',async()=>{
 const doc=document(),hidden=structuredClone(doc.pages[0]);
 hidden.widgets[0].id='c'.repeat(16);hidden.widgets[0].options!.petAsset='b'.repeat(64);
 for(const layout of [hidden.portrait,hidden.landscape])layout[0].id=hidden.widgets[0].id;
 doc.mode='auto';doc.backup={pages:[hidden]};
 const exported=await exportPetPlan(doc),bundle=JSON.parse(exported);
 expect(Object.keys(bundle.assets).sort()).toEqual(['a'.repeat(64),'b'.repeat(64)]);expect(await importPetPlan(exported)).toEqual(doc);
 delete bundle.assets['b'.repeat(64)];expect(await importPetPlan(JSON.stringify(bundle))).toBeNull();
});
it('round trips more assets than the local pet-library shortcut limit',async()=>{
 const doc=document();doc.pages=Array.from({length:33},(_,i)=>{
  const page=structuredClone(doc.pages[0]),id=(i+1).toString(16).padStart(16,'0');page.id=(i+1000).toString(16).padStart(16,'0');
  page.widgets[0].id=id;page.widgets[0].options!.petAsset=(i+1).toString(16).padStart(64,'0');
  for(const layout of [page.portrait,page.landscape])layout[0].id=id;
  return page;
 });
 const exported=await exportPetPlan(doc);expect(Object.keys(JSON.parse(exported).assets)).toHaveLength(33);expect(await importPetPlan(exported)).toEqual(doc);
});
