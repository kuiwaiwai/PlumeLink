import {afterEach,expect,it,vi} from 'vitest';
import {effectScope,nextTick,ref} from 'vue';
import {calendarReading,countdownReading,validDate,defaultTarget,civilDate} from '../shared/hub/calendar';
import {calendarLayout} from '../shared/hub/utility-layout';
import {defaultHub,newWidget,parseHub} from '../shared/hub/model';
import {widgetOptions} from '../shared/hub/options';
import {supportedSizes,placeWidgets} from '../shared/hub/grid';
import {useHub} from '../apps/mobile/hub/useHub';
import {languagePreference} from '../shared/i18n';
import type {AndroidBridge} from '../apps/mobile/native/bridge';
import type {NativeActions} from '../apps/mobile/native/actions';
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();languagePreference.value='system';});
it('keeps calendar navigation usable and prioritizes dates over the optional hero in tighter cards',()=>{
 for(const height of [180,200,240,260,400])for(const target of [48,60,80])for(const agenda of [true,false]){
  const layout=calendarLayout(height,target,agenda);expect(layout.navigation).toBeGreaterThanOrEqual(target);expect(layout.grid).toBeGreaterThanOrEqual(0);
  expect(layout.month+layout.navigation+layout.gap*2+layout.grid+(layout.hero?layout.hero+layout.gap:0)).toBeCloseTo(height);
 }
 expect(calendarLayout(200,60,true).hero).toBe(0);expect(calendarLayout(260,48,true).hero).toBe(40);
});
it('localizes singular and plural countdown units without changing date math',()=>{
 const now=Date.parse('2026-11-30T12:00:00Z');
 expect(countdownReading(now,'2026-12-01','en','UTC').unitLabel).toBe('day');expect(countdownReading(now,'2026-12-02','en','UTC').unitLabel).toBe('days');
 expect(countdownReading(now,'2026-12-07','en','UTC',false,false,true).unitLabel).toBe('week');expect(countdownReading(now,'2026-12-14','en','UTC',false,false,true).unitLabel).toBe('weeks');
 expect(countdownReading(now,'2026-12-01','zh-CN','UTC').unitLabel).toBe('天');expect(countdownReading(now,'2026-12-07','zh-TW','UTC',false,false,true).unitLabel).toBe('週');
});
it.each(['2026-02-29','2026-04-31','1899-12-31','2200-01-01','2026-1-01','2026-01-+1','not-a-date'])('rejects invalid target %s',date=>expect(validDate(date)).toBe(false));
it('handles leap dates, month boundaries, local targets and DST without fractional days',()=>{
 expect(validDate('2000-02-29')).toBe(true);expect(validDate('1900-02-29')).toBe(false);
 expect(defaultTarget(Date.parse('2026-12-15T12:00:00Z'))).toBe('2027-01-14');
 expect(countdownReading(Date.parse('2026-03-07T18:00:00Z'),'2026-03-09','en','America/New_York').days).toBe(2);
 expect(countdownReading(Date.parse('2026-11-01T04:30:00Z'),'2026-11-03','en','America/New_York').days).toBe(2);
 expect(countdownReading(Date.parse('2026-03-01T12:00:00Z'),'2024-02-29','en','UTC',true).target).toContain('February 28, 2027');
 expect(countdownReading(Date.parse('2028-02-28T12:00:00Z'),'2024-02-29','en','UTC',true).days).toBe(1);
 expect(countdownReading(Date.parse('2026-03-01T12:00:00Z'),'2026-03-01','en','UTC',false,true).days).toBe(1);
 expect(countdownReading(Date.parse('2026-03-02T12:00:00Z'),'2026-03-01','en','UTC').past).toBe(true);
 expect(countdownReading(Date.parse('2026-03-01T12:00:00Z'),'2026-03-17','en','UTC',false,false,true)).toMatchObject({value:'2',remainder:2});
 expect(civilDate(Date.parse('2026-01-01T00:30:00Z'),'America/Los_Angeles')).toEqual({year:2025,month:12,day:31});
});
it.each(['en','zh-CN','zh-TW'])('builds a complete localized six-week month in %s',language=>{
 const now=Date.parse('2026-11-30T12:00:00Z'),monday=calendarReading(now,language,'UTC',true),sunday=calendarReading(now,language,'UTC',false);
 expect(monday.days).toHaveLength(42);expect(monday.weekdays).toHaveLength(7);expect(monday.days.filter(d=>d.current)).toHaveLength(30);
 expect(monday.days.filter(d=>d.today)).toEqual([{label:'30',current:true,today:true,weekend:false}]);
 expect(monday.days[0].label).toBe('26');expect(sunday.days[0].label).toBe('1');
 expect(calendarReading(now,language,'UTC',true,1).ordinal).toBe(1900*12);
 expect(calendarReading(now,language,'UTC',true,999999).ordinal).toBe(2199*12+11);
});
it('validates independent utility widgets and rejects malformed directional groups',()=>{
 for(const kind of ['calendar','countdown','dpad'] as const){
  const widget=newWidget(kind,kind),doc=defaultHub();doc.pages[0].widgets=[widget];doc.pages[0].portrait=[{id:widget.id,size:widget.size,x:0,y:0}];doc.pages[0].landscape=[{id:widget.id,size:widget.size,x:0,y:0}];
  expect(parseHub(JSON.stringify(doc))).not.toBeNull();expect(supportedSizes(kind)).not.toContain('1x1');
  if(kind==='dpad'){widget.options={...widget.options,actionKeys:widgetOptions(widget).actionKeys.slice(0,3)};expect(parseHub(JSON.stringify(doc))).toBeNull();}
 }
});
function setup(online=true,permission=true){
 vi.stubGlobal('window',new EventTarget());const doc=defaultHub();doc.pages[0].widgets=placeWidgets(['calendar','countdown','dpad'].map(kind=>newWidget(kind as 'calendar'|'countdown'|'dpad',kind)),undefined,{columns:8,rows:4})!;
 doc.pages[0].landscape=doc.pages[0].widgets.map(({id,x,y,size})=>({id,x,y,size}));
 doc.pages[0].portrait=placeWidgets(doc.pages[0].widgets,undefined,{columns:4,rows:8})!.map(({id,x,y,size})=>({id,x,y,size}));
 const plan={id:'a'.repeat(16),name:'Utilities',document:doc},scope=effectScope(),connected=ref(online),allowed=ref(permission),visible=ref(true);
 const bridge={getHubEnabled:()=>true,isHubLandscape:()=>false,getHubCatalog:()=>JSON.stringify({library:{version:1,revision:1,plans:[plan]},selected:plan.id,migrated:true}),saveHubCatalog:()=>true} as unknown as AndroidBridge;
 const remote={api:vi.fn(async()=>new Response('{}')),apiBytes:vi.fn(),send:vi.fn(async()=>{})};
 const hub=scope.run(()=>useHub(bridge,remote,{managing:ref(false),finish:vi.fn(),visible,foreground:ref(true),online:connected,monitorAllowed:ref(false),allowed:()=>allowed.value,latency:()=>null,open:vi.fn(),close:vi.fn(),notice:vi.fn()}))!;
 const actions:NativeActions=new Map();const render=()=>{actions.clear();return hub.render(actions).controls[0].children!;};
 return {scope,hub,connected,allowed,visible,remote,actions,render};
}
it('lets offline calendars navigate locally and prevents offline remote actions',async()=>{
 const s=setup(false);await nextTick();const tiles=s.render(),calendar=tiles.find(t=>t.status==='calendar')!;
 expect(calendar.calendar).toBeDefined();const ordinal=calendar.calendar!.ordinal;
 await s.actions.get(calendar.children![2].actionId!)!(null);await nextTick();expect(s.render().find(t=>t.status==='calendar')!.calendar!.ordinal).toBe(ordinal+1);
 const pad=s.render().find(t=>t.status==='dpad')!;expect(pad.children).toHaveLength(5);expect(pad.children!.every(c=>!c.enabled)).toBe(true);expect(s.remote.send).not.toHaveBeenCalled();
 s.scope.stop();
});
it('sends one directional key per activation and invalidates stale callbacks on disconnection or permission change',async()=>{
 const s=setup();await nextTick();let pad=s.render().find(t=>t.status==='dpad')!;
 await s.actions.get(pad.children![0].actionId!)!(null);expect(s.remote.send).toHaveBeenCalledExactlyOnceWith({type:'key',key:'up'});
 pad=s.render().find(t=>t.status==='dpad')!;const stale=s.actions.get(pad.children![2].actionId!)!;
 s.connected.value=false;await nextTick();await stale(null);expect(s.remote.send).toHaveBeenCalledTimes(1);
 s.connected.value=true;await nextTick();pad=s.render().find(t=>t.status==='dpad')!;const revoked=s.actions.get(pad.children![1].actionId!)!;
 s.allowed.value=false;await nextTick();await revoked(null);expect(s.remote.send).toHaveBeenCalledTimes(1);expect(s.render().find(t=>t.status==='dpad')!.children!.every(c=>!c.enabled)).toBe(true);
 s.scope.stop();
});
it('advances date widgets at midnight while offline and releases its clock when the board is hidden',async()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2026-11-30T23:59:58Z'));const s=setup(false);s.hub.catalog.document.value.pages[0].widgets.forEach(w=>w.options={...w.options,timeZone:'UTC'});await nextTick();
 expect(s.render().find(t=>t.status==='calendar')!.calendar!.todayDay).toBe('30');await vi.advanceTimersByTimeAsync(3000);
 expect(s.render().find(t=>t.status==='calendar')!.calendar!.todayDay).toBe('1');s.visible.value=false;await nextTick();const before=vi.getTimerCount();await vi.advanceTimersByTimeAsync(60000);expect(vi.getTimerCount()).toBeLessThanOrEqual(before);s.scope.stop();
});
