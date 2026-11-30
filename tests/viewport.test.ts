// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { Viewport } from '../src/ui/viewport';

function setup() {
  document.body.innerHTML = '';
  const vp = new Viewport(document.body);
  Object.defineProperty(vp.el, 'clientWidth', { value: 1000 });
  Object.defineProperty(vp.el, 'clientHeight', { value: 800 });
  vp.el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800, x: 0, y: 0, toJSON: () => ({}) });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '4000');
  svg.setAttribute('height', '3000');
  vp.setContent(svg as SVGSVGElement, false);
  return vp;
}

const wheel = (vp: Viewport, init: WheelEventInit) => {
  const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 500, clientY: 400, ...init });
  vp.el.dispatchEvent(e);
  return e;
};

describe('Viewport input', () => {
  let vp: Viewport;
  beforeEach(() => { vp = setup(); });

  it('two-finger scroll pans vertically and horizontally without zooming', () => {
    const before = vp.view;
    const e = wheel(vp, { deltaX: 30, deltaY: 50 });
    expect(e.defaultPrevented).toBe(true);
    expect(vp.view.scale).toBe(before.scale);
    expect(vp.view.tx).toBeCloseTo(before.tx - 30);
    expect(vp.view.ty).toBeCloseTo(before.ty - 50);
  });

  it('pinch (ctrl+wheel) zooms around the cursor', () => {
    const before = vp.view;
    wheel(vp, { deltaY: -40, ctrlKey: true });
    expect(vp.view.scale).toBeGreaterThan(before.scale);
    // the content point under the cursor stays under the cursor
    const cx = (500 - before.tx) / before.scale, cy = (400 - before.ty) / before.scale;
    expect(vp.view.tx + cx * vp.view.scale).toBeCloseTo(500);
    expect(vp.view.ty + cy * vp.view.scale).toBeCloseTo(400);
  });

  it('shift+wheel from a mouse pans horizontally', () => {
    const before = vp.view;
    wheel(vp, { deltaY: 60, shiftKey: true });
    expect(vp.view.tx).toBeCloseTo(before.tx - 60);
    expect(vp.view.ty).toBeCloseTo(before.ty);
  });

  it('line-mode wheel deltas are converted to pixels', () => {
    const before = vp.view;
    wheel(vp, { deltaY: 3, deltaMode: 1 });
    expect(vp.view.ty).toBeCloseTo(before.ty - 48);
  });

  it('starting a drag does not start a text selection', () => {
    const e = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 10, clientY: 10 });
    vp.el.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  it('arrow keys pan', () => {
    const before = vp.view;
    vp.panBy(0, -80);
    expect(vp.view.ty).toBeCloseTo(before.ty - 80);
  });

  it('two-finger pinch zooms around the fingers and does not count as a tap', () => {
    const ptr = (type: string, id: number, x: number, y: number) => {
      const e = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y });
      Object.defineProperty(e, 'pointerId', { value: id });
      Object.defineProperty(e, 'pointerType', { value: 'touch' });
      vp.el.dispatchEvent(e);
    };
    let taps = 0;
    vp.onClassClick = () => { taps++; };
    const before = vp.view;
    ptr('pointerdown', 1, 450, 400);
    ptr('pointerdown', 2, 550, 400);
    ptr('pointermove', 1, 400, 400);
    ptr('pointermove', 2, 600, 400); // fingers now twice as far apart
    expect(vp.view.scale).toBeCloseTo(before.scale * 2);
    // the content point under the midpoint stays under it
    const cx = (500 - before.tx) / before.scale;
    expect(vp.view.tx + cx * vp.view.scale).toBeCloseTo(500);
    ptr('pointerup', 2, 600, 400);
    ptr('pointerup', 1, 400, 400);
    expect(taps).toBe(0);
  });

  it('a touch tap with a little finger wobble still selects', () => {
    let taps = 0;
    vp.onClassClick = () => { taps++; };
    const ptr = (type: string, x: number) => {
      const e = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: 100 });
      Object.defineProperty(e, 'pointerId', { value: 7 });
      Object.defineProperty(e, 'pointerType', { value: 'touch' });
      vp.el.dispatchEvent(e);
    };
    const before = vp.view;
    ptr('pointerdown', 100);
    ptr('pointermove', 106);
    ptr('pointerup', 106);
    expect(taps).toBe(1);
    expect(vp.view.tx).toBeCloseTo(before.tx);
  });
});
