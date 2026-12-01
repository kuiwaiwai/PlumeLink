import {expect,it,vi} from 'vitest';
import {applyHubSync,displayHubPlanId,newHubPlanId,parseLibrary,type HubLibrary} from '../shared/hub/library';
import {defaultHub} from '../shared/hub/model';
const plan=(n:number,name=String(n))=>({id:n.toString(16).padStart(16,'0'),name,document:defaultHub()});
const bank=(revision:number,ids:number[],updated:number[]=[],fullRevision=0,epoch='a'.repeat(16)):HubLibrary=>({version:1,revision,plans:ids.map(n=>plan(n)),sync:{epoch,fullRevision,updated:updated.map(n=>plan(n).id)}});
it('preserves phone layouts when a reinstalled PC has not published a full replacement',()=>{const old=bank(20,[1,2]);expect(applyHubSync(old,bank(0,[],[],0,'b'.repeat(16)))?.plans).toEqual(old.plans);});
it('replaces all layouts across a full publication and server epoch change',()=>{expect(applyHubSync(bank(10,[1,2]),bank(1,[3],[],1,'b'.repeat(16)))?.plans.map(p=>p.id)).toEqual([plan(3).id]);});
it('applies all missed current-only saves without removing phone-only layouts',()=>{const local=bank(3,[1,2,4]);const next=bank(6,[1,2,3],[1,3],2);next.plans[0].name='Changed';const merged=applyHubSync(local,next)!;expect(merged.plans.map(p=>p.name)).toEqual(['Changed','2','4','3']);expect(merged.revision).toBe(6);});
it('keeps full replacement semantics for legacy servers',()=>{const next={version:1 as const,revision:2,plans:[plan(3)]};expect(applyHubSync(bank(1,[1]),next)).toBe(next);});
it('rejects overflowing partial merges without mutating cached layouts',()=>{const local=bank(1,Array.from({length:16},(_,i)=>i+1));const before=JSON.stringify(local);expect(applyHubSync(local,bank(2,[17],[17]))).toBeNull();expect(JSON.stringify(local)).toBe(before);});
it('rejects invalid delivery metadata',()=>{expect(parseLibrary(JSON.stringify(bank(1,[1],[2])))).toBeNull();expect(parseLibrary(JSON.stringify(bank(1,[1],[1,1])))).toBeNull();expect(parseLibrary(JSON.stringify(bank(1,[1],[],2)))).toBeNull();});

it('keeps different IDs separate even when layout names match',()=>{
 const local=bank(1,[1]),incoming=bank(2,[2],[2]);incoming.plans[0].name=local.plans[0].name;
 expect(applyHubSync(local,incoming)?.plans).toEqual([...local.plans,...incoming.plans]);
});
it('accepts mixed legacy and 128-bit layout IDs in selective sync metadata',()=>{
 const local=bank(1,[1]),incoming=bank(2,[2],[2]);incoming.plans[0].id='ab'.repeat(16);incoming.sync!.updated=[incoming.plans[0].id];
 expect(parseLibrary(JSON.stringify(incoming))).not.toBeNull();
 expect(applyHubSync(local,incoming)?.plans).toEqual([...local.plans,...incoming.plans]);
 incoming.plans[0].id='a'.repeat(24);incoming.sync!.updated=[incoming.plans[0].id];
 expect(parseLibrary(JSON.stringify(incoming))).toBeNull();
});
it('retries a collided layout ID using a fresh 128-bit random value',()=>{
 let calls=0;const random=vi.spyOn(crypto,'getRandomValues').mockImplementation(((bytes:Uint8Array)=>{bytes.fill(++calls);return bytes;}) as typeof crypto.getRandomValues);
 try{expect(newHubPlanId(['01'.repeat(16)])).toBe('02'.repeat(16));expect(random).toHaveBeenCalledTimes(2);expect(random.mock.calls[0][0].byteLength).toBe(16);}finally{random.mockRestore();}
});
it('bounds retries if secure randomness keeps returning an existing ID',()=>{
 const random=vi.spyOn(crypto,'getRandomValues').mockImplementation(((bytes:Uint8Array)=>{bytes.fill(1);return bytes;}) as typeof crypto.getRandomValues);
 try{expect(()=>newHubPlanId(['01'.repeat(16)])).toThrow();expect(random).toHaveBeenCalledTimes(16);}finally{random.mockRestore();}
});

it('keeps complete IDs distinct when their masked display matches',()=>{
 const local=bank(1,[1]),incoming=bank(2,[2],[2]);
 local.plans[0].id='abcd'+'1'.repeat(22)+'123abc';incoming.plans[0].id='abcd'+'2'.repeat(22)+'123abc';incoming.sync!.updated=[incoming.plans[0].id];
 expect(displayHubPlanId(local.plans[0].id)).toBe('abcd******123abc');
 expect(displayHubPlanId(local.plans[0].id)).toBe(displayHubPlanId(incoming.plans[0].id));
 expect(applyHubSync(local,incoming)?.plans.map(p=>p.id)).toEqual([local.plans[0].id,incoming.plans[0].id]);
 expect(displayHubPlanId('1234567890abcdef')).toBe('1234******abcdef');
});

it.each([16,32])('updates a renamed layout by its full %i-character ID without replacing its namesake',length=>{
 const first={...plan(1,'Shared'),id:'1'.repeat(length)},second={...plan(2,'Shared'),id:'2'.repeat(length)};
 const local:HubLibrary={version:1,revision:1,plans:[first,second],sync:{epoch:'a'.repeat(16),fullRevision:1,updated:[]}};
 const edit=structuredClone(first);edit.name='Renamed';edit.document.pages[0].title='Updated page';
 const incoming:HubLibrary={version:1,revision:2,plans:[edit,second],sync:{epoch:'a'.repeat(16),fullRevision:1,updated:[edit.id]}};
 const before=JSON.stringify(local),merged=applyHubSync(local,incoming)!;
 expect(merged.plans).toEqual([edit,second]);expect(JSON.stringify(local)).toBe(before);
 expect(applyHubSync(merged,incoming)).toEqual(merged);
});

it('keeps both same-name layouts in a full publication and removes only layouts absent from that publication',()=>{
 const first=plan(1,'Same'),second=plan(2,'Same'),phoneOnly=plan(3,'Same');
 const incoming:HubLibrary={version:1,revision:2,plans:[first,second],sync:{epoch:'a'.repeat(16),fullRevision:2,updated:[]}};
 expect(applyHubSync({version:1,revision:1,plans:[first,phoneOnly]},incoming)?.plans).toEqual([first,second]);
});

it('catches up a missed full replacement before applying later current-only updates',()=>{
 const local=bank(1,[1,3]),incoming=bank(4,[1,2],[2],3);
 incoming.plans.forEach(p=>p.name='Shared');
 expect(applyHubSync(local,incoming)?.plans).toEqual(incoming.plans);
 const caughtUp=bank(3,[1,2,5]);
 expect(applyHubSync(caughtUp,incoming)?.plans.map(p=>p.id)).toEqual([plan(1).id,plan(2).id,plan(5).id]);
});
