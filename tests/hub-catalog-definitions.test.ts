import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import catalog from '../shared/hub/catalog.json';
import policy from '../shared/hub/layout-policy.json';
import english from '../shared/locales/en.json';
import traditional from '../shared/locales/zh-Hant.json';
import {componentCatalog,widgetStyles,layoutDefinition,validStyle} from '../shared/hub/styles';
import {supportedSizes,validSize} from '../shared/hub/grid';
import {newWidget,defaultHub,normalizeHub,parseHub} from '../shared/hub/model';
it('keeps native definitions pinned to the common catalog',()=>{
 const hash=createHash('sha256').update(JSON.stringify(catalog)).digest('hex');
 const native=readFileSync('android-app/app/src/main/java/com/kuiwaiwai/plumelink/HubComponentCatalog.java','utf8');
 expect(native).toContain('REVISION = "'+hash+'"');
 for(const style of widgetStyles)expect(native).toContain('new Definition("'+style.id+'", "'+style.kind+'", "'+style.layout+'"');
});
it('pins native layout tokens and covers every semantic structure',()=>{const hash=createHash('sha256').update(JSON.stringify(policy)).digest('hex');expect(readFileSync('android-app/app/src/main/java/com/kuiwaiwai/plumelink/HubLayoutPolicy.java','utf8')).toContain('REVISION = "'+hash+'"');expect(Object.keys(policy.structures).sort()).toEqual(Object.keys(catalog.layouts).sort());});
it.each(widgetStyles)('retains $id and its stored contents through the catalog transition',style=>{
 const widget=newWidget(style.kind,style.title,style.id);widget.text='Preserve this content';widget.options={...widget.options,accentColor:'#12ab34'};
 const doc=defaultHub();doc.pages[0].widgets=[widget];const fitted=normalizeHub(doc,true)!;expect(parseHub(JSON.stringify(fitted))).toEqual(fitted);
 const layout=layoutDefinition(widget)!;expect(layout.kind).toBe(style.kind);expect(layout.recommendedSizes).toContain(style.size);
 for(const size of layout.recommendedSizes){expect(validSize(size)).toBe(true);expect(supportedSizes(style.kind)).toContain(size);expect(layout.recommendedSizes).toContain(size.split('x').reverse().join('x'));}
 expect(validStyle(style.kind,style.id)).toBe(true);expect(validStyle(style.kind,style.id+'-unknown')).toBe(false);
});
it('does not accept a style merely because its ID shares a kind prefix',()=>{expect(validStyle('media','media-future')).toBe(false);expect(validStyle('metric','clock-dial')).toBe(false);expect(componentCatalog.version).toBe(1);});
it('provides both translations for every selectable catalog label',()=>{const labels=[...Object.values(componentCatalog.kinds).map(kind=>kind.label),...widgetStyles.flatMap(style=>[style.title,style.description])];for(const key of labels){expect(english).toHaveProperty(key);expect(traditional).toHaveProperty(key);}});
