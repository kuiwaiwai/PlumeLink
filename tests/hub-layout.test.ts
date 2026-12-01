import { expect,it } from "vitest";
import { tileMetrics,controlMetrics,innerRadius } from "../shared/hub/layout";
import cases from '../shared/hub/layout-cases.json';
import {widgetStyles} from '../shared/hub/styles';
it("expands content and tap targets within consistent bounds",()=>{
 const small=tileMetrics(200,96,"normal"),large=tileMetrics(300,280,"normal");
 expect(small.compact).toBe(true);expect(small.horizontal).toBe(true);expect(large.compact).toBe(false);
 expect(large.numberSize).toBeGreaterThan(small.numberSize);expect(large.controlHeight).toBeGreaterThan(small.controlHeight);
 expect(small.controlHeight).toBeGreaterThanOrEqual(48);expect(large.controlHeight).toBeLessThanOrEqual(96);
});
it("keeps preview size rules aligned with native narrow and font variants",()=>{
 expect(tileMetrics(96,240,"normal")).toMatchObject({narrow:true});
 expect(tileMetrics(180,240,"normal").narrow).toBe(false);
 expect(tileMetrics(220,240,"large").numberSize).toBeGreaterThan(tileMetrics(220,240,"small").numberSize);
 expect(tileMetrics(180,200,"normal").numberSize).toBeGreaterThan(tileMetrics(88,200,"small").numberSize);
});
it('fits complete 48dp controls before using space for captions',()=>{expect(controlMetrics(151,230,3,8,'row')).toMatchObject({mode:'stack',width:100,height:100});expect(controlMetrics(156,80,3,16,'row')).toMatchObject({mode:'row',inset:2});expect(controlMetrics(80,200,3,8,'row')).toMatchObject({mode:'column',inset:8});expect(controlMetrics(160,100,3,16,'stack')).toMatchObject({mode:'stack',inset:0});});
it.each(cases)('$name',sample=>{expect(tileMetrics(sample.width,sample.height,sample.font,sample.variant,sample.scale)).toMatchObject(sample.expected);});
it('keeps overflow controls complete and reports the need for scrolling',()=>{expect(controlMetrics(80,70,3,16,'stack')).toMatchObject({fits:false,mode:'row',width:152,height:48,inset:0});expect(controlMetrics(80,200,3,16,'row')).toMatchObject({fits:true,mode:'column'});});
it('relates inner corners to the chosen card corners and available space',()=>{expect(innerRadius(0,12,64)).toBe(0);expect(innerRadius(26,8,100)).toBe(18);expect(innerRadius(40,4,32)).toBe(16);});
it('bounds content allocations for every structure across normal card sizes',()=>{for(const style of widgetStyles)for(const [w,h] of [[64,64],[140,280],[320,100],[320,240],[600,300]])for(const scale of [1,1.15,1.3]){const m=tileMetrics(w,h,'normal',style.id,scale);expect(m.inset*2).toBeLessThanOrEqual(Math.min(w,h));expect(m.numberSize).toBeGreaterThanOrEqual(24);expect(m.controlHeight).toBeGreaterThanOrEqual(48);expect(Number.isFinite(m.numberSize)).toBe(true);}});
