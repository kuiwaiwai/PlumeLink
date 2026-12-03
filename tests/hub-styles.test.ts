import{expect,it}from'vitest';
import{widgetStyles,stylesFor,restyleWidget}from'../shared/hub/styles';
import{newWidget,defaultHub,normalizeHub,parseHub,viewHub}from'../shared/hub/model';
import{widgetOptions}from'../shared/hub/options';
import{hubDesign,type HubAppearance}from'../shared/hub/design';
import{validGrid,portraitGrid}from'../shared/hub/grid';
it('inherits board corners in every base style while preserving explicit widget overrides',()=>{
 for(const style of widgetStyles)for(const preset of Object.keys(hubDesign.presets) as HubAppearance['preset'][]){
  const widget=newWidget(style.kind,style.title,style.id);
  expect(widgetOptions(widget,{preset,density:'standard'}).cornerRadius).toBe(hubDesign.presets[preset].radius);
  expect(widgetOptions(widget,{preset,density:'standard',cornerRadius:9}).cornerRadius).toBe(9);
  widget.options={...widget.options,cornerRadius:0};
  expect(widgetOptions(widget,{preset,density:'standard',cornerRadius:9}).cornerRadius).toBe(0);
 }
});
it.each(widgetStyles)('round trips $id with its independent defaults',style=>{const doc=defaultHub();doc.pages[0].widgets=[newWidget(style.kind,style.title,style.id)];const saved=normalizeHub(doc,true)!;expect(saved).not.toBeNull();expect(parseHub(JSON.stringify(saved))).toEqual(saved);expect(validGrid(saved.pages[0].portrait,portraitGrid)).toBe(true);expect(widgetOptions(saved.pages[0].widgets[0])).toMatchObject({...style.options,variant:style.id});});
it('offers multiple independent structures for every widget family',()=>{for(const kind of ['clock','media','volume','metric','action','text','system','launcher','connection','timer'])expect(stylesFor(kind).length).toBeGreaterThanOrEqual(3);expect(new Set(widgetStyles.map(s=>s.id)).size).toBe(widgetStyles.length);});
it('changes structures without losing content, actions or custom visual overrides',()=>{const media={...newWidget('media','My player','media-focus'),text:'Keep',options:{variant:'media-focus',mediaButtons:'play' as const,accentColor:'#123456',valueFontSize:54}};const split=restyleWidget(media,'media-split');expect(widgetOptions(split)).toMatchObject({variant:'media-split',mediaButtons:'full',controlLayout:'stack',accentColor:'#123456',valueFontSize:54});expect(split.id).toBe(media.id);expect(split.title).toBe(media.title);expect(split.text).toBe(media.text);expect(media.options.mediaButtons).toBe('play');const action=newWidget('action','Run');action.steps=[{command:{type:'text',text:'Custom'},delay:500}];expect(restyleWidget(action,'action-capsule').steps).toEqual(action.steps);});
it('stores a portrait-only full-height component in a valid canonical bank',()=>{const doc=defaultHub();doc.mode='separate';doc.pages[0].landscape=[];doc.pages[0].portrait=[];doc.pages[0].widgets=[];const view=viewHub(doc,false);view.pages[0].widgets=[{...newWidget('text','Tall'),size:'4x8'}];const saved=normalizeHub(view,false,doc)!;expect(saved.pages[0].widgets[0].size).toBe('8x4');expect(viewHub(saved,false).pages[0].widgets[0].size).toBe('4x8');expect(parseHub(JSON.stringify(saved))).toEqual(saved);});
it.each([['cornerRadius',41],['padding',3],['valueFontSize',97],['titleFontSize',9],['fontWeight',401],['fontFamily','remote-font'],['controlLayout','script'],['variant','clock-dial'],['accentColor','url(x)']])('rejects invalid %s on all save paths',(key,value)=>{const doc=defaultHub();doc.pages[0].widgets[2].options={...doc.pages[0].widgets[2].options,[key]:value};expect(parseHub(JSON.stringify(doc))).toBeNull();});
