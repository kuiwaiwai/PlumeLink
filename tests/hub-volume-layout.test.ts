import {describe,it,expect} from 'vitest';
import {volumeLayout} from '../shared/hub/volume-layout';

describe('volume card content priorities',()=>{
  it('keeps both controls visible at the emulator default tile size',()=>{
    const layout=volumeLayout(78,120,12,16,0,true,true);
    expect(layout.column).toBe(true);expect(layout.header).toBe(0);
    expect(120-layout.inset*2).toBeGreaterThanOrEqual(104);
  });
  it('fits title and controls together by reducing optional padding',()=>{
    const layout=volumeLayout(94,145,12,16,0,true,true);
    expect(layout.header).toBe(16);expect(layout.inset).toBeLessThan(12);
    expect(145-layout.inset*2-layout.header-8).toBeGreaterThanOrEqual(104);
  });
  it('keeps a wide shallow slider horizontal after reserving padding',()=>{
    const layout=volumeLayout(104,64,16,16,0,false,true);
    expect(layout.column).toBe(false);expect(layout.header).toBe(0);expect(layout.inset).toBe(0);
  });
  it('does not reserve a mute button that is disabled',()=>{
    const layout=volumeLayout(78,100,12,16,0,true,false);
    expect(layout.header).toBe(16);expect(100-layout.inset*2-24).toBeGreaterThanOrEqual(48);
  });
});
