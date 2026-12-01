import {expect,it} from 'vitest';
import {hasWidgetBorder} from '../shared/hub/design';
import {changeBoardAppearance,isCustomAppearance} from '../shared/hub/design';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import source from '../shared/hub/design-tokens.json';
import cases from '../shared/hub/design-cases.json';
import documents from '../shared/hub/cases.json';
import english from '../shared/locales/en.json';
import traditional from '../shared/locales/zh-Hant.json';
import {hubDesign,hubAppearanceSchema,resolveBoardDesign,resolveTileColors,contrastRatio,readableInk} from '../shared/hub/design';
import {defaultHub,parseHub,setHubMode,normalizeHub,viewHub,newWidget} from '../shared/hub/model';
import {widgetOptions} from '../shared/hub/options';
it('marks manual appearance edits as custom and applies a preset without carrying stale overrides',()=>{
 const base={preset:'night',density:'standard'} as const;
 const custom=changeBoardAppearance(base,'surfaceColor','#fceedd');
 expect(custom).toEqual({...base,surfaceColor:'#fceedd',custom:true});expect(isCustomAppearance(custom)).toBe(true);
 expect(isCustomAppearance({...base,canvasColor:'#112233'})).toBe(true);
 expect(isCustomAppearance({...base,density:'compact'})).toBe(true);
 const preset=changeBoardAppearance(custom,'preset','pastel');expect(preset).toEqual({preset:'pastel',density:'standard'});expect(isCustomAppearance(preset)).toBe(false);
 expect(base).toEqual({preset:'night',density:'standard'});
});
it('inherits a custom widget background across all tones without gradients and preserves explicit widget colors',()=>{
 const appearance={preset:'pastel',density:'standard',surfaceColor:'#111111',custom:true} as const;
 const design=resolveBoardDesign(appearance);
 for(const tone of ['neutral',...Object.keys(design.tones)]){
  const colors=resolveTileColors(design,tone,'filled',{});expect(colors.background).toBe('#111111');expect(colors.backgroundEnd).toBe('#111111');expect(contrastRatio(colors.background,colors.ink)).toBeGreaterThanOrEqual(4.5);expect(contrastRatio(colors.background,colors.muted)).toBeGreaterThanOrEqual(4.5);
 }
 expect(resolveTileColors(design,'blue','filled',{backgroundColor:'#ffffff'}).background).toBe('#ffffff');
 const widget=newWidget('media','Player','media-editorial');expect(widgetOptions(widget,appearance).backgroundColor).toBeUndefined();widget.options={...widget.options,backgroundColor:'#445566'};expect(widgetOptions(widget,appearance).backgroundColor).toBe('#445566');
});
it('offers seven visually distinct fixed presets with varied geometry and typography',()=>{
 const presets=Object.keys(hubDesign.presets) as (typeof hubAppearanceSchema['_output']['preset'])[];
 expect(presets).toHaveLength(7);
 const designs=presets.map(preset=>resolveBoardDesign({preset,density:'standard'}));
 expect(new Set(designs.map(d=>d.canvas+':'+d.surface+':'+d.accent)).size).toBe(7);
 expect(new Set(designs.map(d=>d.radius)).size).toBeGreaterThanOrEqual(5);expect(new Set(designs.map(d=>d.fontFamily)).size).toBeGreaterThanOrEqual(3);
});
it('inherits board text colors while preserving component overrides on all surfaces',()=>{
 const design=resolveBoardDesign({preset:'night',density:'standard',textColor:'#123456',mutedColor:'#789abc'});
 for(const surface of ['filled','outline','bare']){
  expect(resolveTileColors(design,'neutral',surface,{})).toMatchObject({ink:'#123456',muted:'#789abc'});
  expect(resolveTileColors(design,'neutral',surface,{textColor:'#abcdef',mutedColor:'#456789'})).toMatchObject({ink:'#abcdef',muted:'#456789'});
 }
});
it.each(cases)('$name',sample=>{const appearance=sample.appearance?hubAppearanceSchema.parse(sample.appearance):undefined;expect(resolveBoardDesign(appearance)).toMatchObject(sample.expected);});
it('pins native design tokens and translates every scheme',()=>{const hash=createHash('sha256').update(JSON.stringify(source)).digest('hex');expect(readFileSync('android-app/app/src/main/java/com/kuiwaiwai/plumelink/HubDesignTokens.java','utf8')).toContain('REVISION = "'+hash+'"');for(const choice of [...Object.values(hubDesign.presets),...Object.values(hubDesign.densities)]){expect(english).toHaveProperty(choice.label);expect(traditional).toHaveProperty(choice.label);}});
it('keeps readable primary, secondary and control text in every palette',()=>{for(const palette of Object.values(hubDesign.palettes)){expect(contrastRatio(palette.surface,palette.ink)).toBeGreaterThanOrEqual(4.5);expect(contrastRatio(palette.surface,palette.muted)).toBeGreaterThanOrEqual(4.5);for(const background of [palette.accent,...Object.values(palette.tones).map(t=>t.accent)])expect(contrastRatio(background,readableInk(background,palette.onAccent))).toBeGreaterThanOrEqual(4.5);}});
it('migrates version six without changing contents or applying a new theme',()=>{const old=documents.find(c=>c.name==='v6-last-bit-and-deep-style')!.document;const before=JSON.stringify(old);const migrated=parseHub(before)!;expect(migrated.version).toBe(8);expect(migrated.appearance).toBeUndefined();expect({...migrated,version:6}).toEqual(old);expect(JSON.stringify(old)).toBe(before);});
it('inherits defaults while preserving explicit component choices',()=>{const appearance={preset:'night',density:'standard',cornerRadius:32,fontFamily:'mono'} as const;const widget=newWidget('media','Player');expect(widgetOptions(widget,appearance)).toMatchObject({cornerRadius:32,fontFamily:'mono'});widget.options={...widget.options,cornerRadius:0,fontFamily:'serif',accentColor:'#eeddcc'};expect(widgetOptions(widget,appearance)).toMatchObject({cornerRadius:0,fontFamily:'serif',accentColor:'#eeddcc'});});
it('preserves the scheme through independent orientations and their backup',()=>{let doc=defaultHub();doc.appearance={preset:'paper',density:'compact',gap:7};doc=setHubMode(doc,'separate',false)!;const before=structuredClone(doc);doc=setHubMode(doc,'auto',false)!;doc.appearance={preset:'mono',density:'relaxed'};doc=setHubMode(doc,'separate',false)!;expect(doc.pages).toEqual(before.pages);expect(doc.appearance).toEqual({preset:'mono',density:'relaxed'});expect(normalizeHub(viewHub(doc,true),true,doc)!.appearance).toEqual(doc.appearance);});
it('keeps canvas and primary controls readable after color overrides',()=>{const design=resolveBoardDesign({preset:'night',density:'standard',canvasColor:'#ffffff',accentColor:'#eeeeee'});for(const surface of ['bare','outline'])expect(contrastRatio(design.canvas,resolveTileColors(design,'neutral',surface,{}).ink)).toBeGreaterThanOrEqual(4.5);const colors=resolveTileColors(design,'blue','filled',{accentColor:'#47bda1'});expect(contrastRatio(colors.accent,colors.onAccent)).toBeGreaterThanOrEqual(4.5);});

it('uses the resolved component accent for every visible border and keeps bare cards borderless',()=>{
 for(const preset of ['night','paper','studio','mono','system'] as const){
  const design=resolveBoardDesign({preset,density:'standard',accentColor:'#aa33cc'});
  for(const tone of ['neutral','blue','green'])for(const surface of ['filled','outline','bare']){
   const inherited=resolveTileColors(design,tone,surface,{}),custom=resolveTileColors(design,tone,surface,{accentColor:'#3366ee'});
   expect(inherited.border).toBe(surface==='bare'?'transparent':inherited.accent);
   expect(custom.border).toBe(surface==='bare'?'transparent':'#3366ee');
  }
 }
});
it('lets each widget override its border without changing its background or accent',()=>{
 for(const preset of ['night','paper','studio','mono','system'] as const)for(const surface of ['filled','outline','bare']){
  const design=resolveBoardDesign({preset,density:'standard'});
  expect(hasWidgetBorder(design,surface)).toBe(surface==='outline'||surface==='filled'&&design.shadow===0);
  for(const showBorder of [true,false]){
   expect(hasWidgetBorder(design,surface,showBorder)).toBe(showBorder);
   const colors=resolveTileColors(design,'neutral',surface,{showBorder,accentColor:'#3366ee',backgroundColor:'#fafafa'});
   expect(colors.border).toBe(showBorder?'#3366ee':'transparent');expect(colors.background).toBe('#fafafa');expect(colors.accent).toBe('#3366ee');
  }
 }
});
