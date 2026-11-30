/**
 * Pan/zoom container for the diagram SVG.
 *
 * Input model (same as Figma / Google Maps on a laptop):
 * - two-finger scroll on a trackpad, or the mouse wheel → pan (Shift+wheel pans sideways)
 * - pinch on a trackpad (the browser reports it as Ctrl+wheel), Ctrl/⌘+wheel, or Safari gestures → zoom
 * - drag with the mouse or one finger → pan; a click or tap without movement selects a class
 * - two-finger pinch on a touchscreen → zoom around the fingers (and pan as they move)
 */
export class Viewport {
  readonly el: HTMLDivElement;
  private stage: HTMLDivElement;
  private scale = 1;
  private tx = 0;
  private ty = 0;
  private contentW = 1;
  private contentH = 1;
  private drag: { x: number; y: number; tx: number; ty: number; moved: boolean; id: number; slop: number } | null = null;
  /** fingers currently on the screen, for two-finger pinch zoom on phones and tablets */
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: { mx: number; my: number; dist: number } | null = null;
  private gestureStart = 1;
  onClassClick: (classId: string | null) => void = () => {};
  onViewChange: () => void = () => {};

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'viewport';
    this.el.tabIndex = 0;
    this.el.setAttribute('aria-label', 'UML diagram. Scroll or drag to pan, pinch or Ctrl+scroll to zoom. Tap or click a class to tag it.');
    this.stage = document.createElement('div');
    this.stage.className = 'stage';
    this.el.appendChild(this.stage);
    parent.appendChild(this.el);

    this.el.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });

    // Safari (macOS) reports trackpad pinches as gesture events instead of ctrl+wheel
    // (iOS Safari fires them for touchscreen pinches too; those are handled by the pointer events below)
    this.el.addEventListener('gesturestart', (e) => { e.preventDefault(); this.gestureStart = this.scale; });
    this.el.addEventListener('gesturechange', (e) => {
      e.preventDefault();
      if (this.pointers.size >= 2) return;
      const g = e as unknown as { scale: number; clientX: number; clientY: number };
      const r = this.el.getBoundingClientRect();
      this.zoomAt(g.clientX - r.left, g.clientY - r.top, (this.gestureStart * g.scale) / this.scale);
    });

    this.el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      // stop the browser from starting a text selection while the user drags across the diagram
      e.preventDefault();
      this.el.focus({ preventScroll: true });
      this.el.classList.add('touched');
      try { this.el.setPointerCapture?.(e.pointerId); } catch { /* synthetic events have no pointer */ }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) {
        // second finger down: switch from dragging to pinching, and never treat this gesture as a tap
        this.drag = null;
        this.pinch = this.pinchState();
        return;
      }
      if (this.pointers.size > 2) return;
      this.pinch = null;
      // fingers wobble more than a mouse, so a touch needs a bigger move before it counts as a drag
      const slop = e.pointerType === 'touch' ? 10 : 4;
      this.drag = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty, moved: false, id: e.pointerId, slop };
    });
    this.el.addEventListener('pointermove', (e) => {
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && this.pointers.size >= 2) {
        const now = this.pinchState();
        const r = this.el.getBoundingClientRect();
        // pan by how far the midpoint moved, then zoom around the new midpoint
        this.tx += now.mx - this.pinch.mx;
        this.ty += now.my - this.pinch.my;
        this.zoomAt(now.mx - r.left, now.my - r.top, this.pinch.dist > 0 ? now.dist / this.pinch.dist : 1);
        this.pinch = now;
        return;
      }
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > this.drag.slop) this.drag.moved = true;
      if (this.drag.moved) {
        this.tx = this.drag.tx + dx;
        this.ty = this.drag.ty + dy;
        this.apply();
        this.el.classList.add('panning');
      }
    });
    const end = (e: PointerEvent, click: boolean) => {
      this.pointers.delete(e.pointerId);
      if (this.pinch) {
        if (this.pointers.size >= 2) { this.pinch = this.pinchState(); return; }
        this.pinch = null;
        // one finger still down after a pinch: let it keep panning from here, but not count as a tap
        const [id, p] = [...this.pointers.entries()][0] ?? [];
        this.drag = id !== undefined && p ? { x: p.x, y: p.y, tx: this.tx, ty: this.ty, moved: true, id, slop: 0 } : null;
        if (!this.drag) this.el.classList.remove('panning');
        return;
      }
      const d = this.drag;
      if (d && d.id !== e.pointerId) return;
      this.drag = null;
      this.el.classList.remove('panning');
      if (d && !d.moved && click) {
        this.swallowNextClick();
        const hit = document.elementsFromPoint?.(e.clientX, e.clientY)
          .map((n) => (n as Element).closest?.('[data-class-id]'))
          .find(Boolean) as Element | undefined;
        this.onClassClick(hit?.getAttribute('data-class-id') ?? null);
      }
    };
    this.el.addEventListener('pointerup', (e) => end(e, true));
    this.el.addEventListener('pointercancel', (e) => end(e, false));

    this.el.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 240 : 80;
      const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      const m = moves[e.key];
      if (m) { e.preventDefault(); this.panBy(m[0], m[1]); }
      if (e.key === '+' || e.key === '=') { e.preventDefault(); this.zoomBy(1.25); }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); this.zoomBy(1 / 1.25); }
    });
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    // deltaMode 1 = lines, 2 = pages (some mice / Firefox); convert to pixels
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.el.clientHeight : 1;
    const dx = e.deltaX * unit, dy = e.deltaY * unit;
    if (e.ctrlKey || e.metaKey) {
      // trackpad pinch arrives as ctrl+wheel with small deltas; clamp so a mouse notch isn't a huge jump
      const r = this.el.getBoundingClientRect();
      const factor = Math.exp(-Math.max(-50, Math.min(50, dy)) * 0.01);
      this.zoomAt(e.clientX - r.left, e.clientY - r.top, factor);
      return;
    }
    if (e.shiftKey && dx === 0) this.panBy(-dy, 0);
    else this.panBy(-dx, -dy);
  }

  setContent(node: SVGSVGElement, keepView: boolean): void {
    this.stage.replaceChildren(node);
    this.contentW = Number(node.getAttribute('width')) || 1;
    this.contentH = Number(node.getAttribute('height')) || 1;
    if (!keepView) this.fit();
    else this.apply();
  }

  fit(): void {
    const w = this.el.clientWidth || 800, h = this.el.clientHeight || 600;
    this.scale = Math.min(w / this.contentW, h / this.contentH, 1) * 0.96;
    this.tx = (w - this.contentW * this.scale) / 2;
    this.ty = (h - this.contentH * this.scale) / 2;
    this.apply();
  }

  /** Pan/zoom so a content-space rectangle (y relative to the SVG's top edge) fills most of the view. */
  showRect(x: number, y: number, w: number, h: number): void {
    const vw = this.el.clientWidth || 800, vh = this.el.clientHeight || 600;
    this.scale = Math.min(1.2, Math.max(0.2, Math.min(vw / (w + 120), vh / (h + 120))));
    this.tx = vw / 2 - (x + w / 2) * this.scale;
    this.ty = vh / 2 - (y + h / 2) * this.scale;
    this.apply();
  }

  panBy(dx: number, dy: number): void {
    this.tx += dx;
    this.ty += dy;
    this.apply();
  }

  zoomBy(factor: number): void {
    this.zoomAt(this.el.clientWidth / 2, this.el.clientHeight / 2, factor);
  }

  private zoomAt(px: number, py: number, factor: number): void {
    const next = Math.min(4, Math.max(0.08, this.scale * factor));
    const k = next / this.scale;
    this.tx = px - (px - this.tx) * k;
    this.ty = py - (py - this.ty) * k;
    this.scale = next;
    this.apply();
  }

  /**
   * The browser fires a click right after a tap. Selecting a class can change the layout (on phones the panel
   * opens), so that click could land on whatever button just moved under the finger. Drop it.
   */
  private swallowNextClick(): void {
    const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
    document.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => document.removeEventListener('click', stop, { capture: true }), 400);
  }

  /** Midpoint and spread of the first two fingers on the screen. */
  private pinchState(): { mx: number; my: number; dist: number } {
    const [a, b] = [...this.pointers.values()];
    return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  private apply(): void {
    this.stage.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.scale})`;
    this.onViewChange();
  }

  get view(): { scale: number; tx: number; ty: number } {
    return { scale: this.scale, tx: this.tx, ty: this.ty };
  }

  get zoomPercent(): number {
    return Math.round(this.scale * 100);
  }
}
