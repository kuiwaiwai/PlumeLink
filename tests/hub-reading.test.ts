import {expect,it} from 'vitest';
import {readingLayout} from '../shared/hub/reading-layout';
import cases from '../shared/hub/reading-cases.json';
import {metricReading,monitorReading} from '../shared/hub/presentation';
import {newWidget} from '../shared/hub/model';
it('retains a compact single row of LED segments while preserving the reading',()=>{
 const compact=readingLayout(172,50,1,'bar',false,48,true);expect(compact.chart).toBeGreaterThanOrEqual(8);expect(compact.chart).toBeLessThan(18);expect(compact.number).toBeGreaterThanOrEqual(32);
 expect(readingLayout(172,120,1,'bar',false,48,true).chart).toBe(18);
});
it.each(cases)('keeps the reading ahead of decoration at $width × $height / $scale',c=>expect(readingLayout(c.width,c.height,c.scale,c.presentation,c.caption,c.percent)).toEqual(c.expected));
it('retains a readable primary value even with the tallest configured chart',()=>{
 for(const height of [40,50,64,80,110,160,240])for(const scale of [1,1.15,1.3]){
  const r=readingLayout(160,height,scale,'history',true,80);
  expect(r.number+r.caption+r.chart+(r.caption?6:0)+(r.chart?6:0)).toBeCloseTo(height);
  expect(r.number+.001).toBeGreaterThanOrEqual(Math.min(height,32*scale));
 }
});
it('expresses uptime in useful units across minute and day boundaries',()=>{
 const w={...newWidget('metric','Uptime'),metric:'uptime' as const};
 expect(metricReading(w,45,'en')).toMatchObject({value:'45',unit:'s',secondary:''});
 expect(metricReading(w,125,'en')).toMatchObject({value:'2',unit:'min',secondary:'5 s'});
 expect(metricReading(w,3600,'en')).toMatchObject({value:'1',unit:'h',secondary:''});
 expect(metricReading(w,176400,'en')).toMatchObject({value:'2',unit:'d',secondary:'1 h'});
});
it('explains storage readings in the requested language and keeps missing data unknown',()=>{
 const w={...newWidget('metric','Disk'),metric:'disk' as const};
 const values={disk:68,diskFree:256*1024**3};
 for(const [language,free,used] of [['en','256.0 GiB free','68% used'],['zh-CN','可用 256.0 GiB','已用 68%'],['zh-TW','可用 256.0 GiB','已用 68%']]){
  expect(monitorReading(w,values,language).secondary).toBe(free);
  expect(monitorReading({...w,metric:'diskFree'},values,language).secondary).toBe(used);
 }
 expect(monitorReading(w,{disk:50},'en').secondary).toBe('');
 expect(monitorReading(w,{diskFree:0},'en')).toMatchObject({value:'—',secondary:''});
 expect(monitorReading(w,{disk:100,diskFree:0},'en').secondary).toBe('0.0 B free');
});
