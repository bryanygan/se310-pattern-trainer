/** Pan/zoom container for the diagram SVG. Drag pans; wheel zooms around the cursor; clicks pass through. */
export class Viewport {
  readonly el: HTMLDivElement;
  private stage: HTMLDivElement;
  private scale = 1;
  private tx = 0;
  private ty = 0;
  private contentW = 1;
  private contentH = 1;
  private drag: { x: number; y: number; tx: number; ty: number; moved: boolean } | null = null;
  onClassClick: (classId: string | null) => void = () => {};

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'viewport';
    this.stage = document.createElement('div');
    this.stage.className = 'stage';
    this.el.appendChild(this.stage);
    parent.appendChild(this.el);

    this.el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = this.el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      this.zoomAt(e.clientX - r.left, e.clientY - r.top, factor);
    }, { passive: false });

    this.el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.drag = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty, moved: false };
      this.el.setPointerCapture(e.pointerId);
    });
    this.el.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
      if (this.drag.moved) {
        this.tx = this.drag.tx + dx;
        this.ty = this.drag.ty + dy;
        this.apply();
        this.el.classList.add('panning');
      }
    });
    this.el.addEventListener('pointerup', (e) => {
      const d = this.drag;
      this.drag = null;
      this.el.classList.remove('panning');
      if (d && !d.moved) {
        const hit = document.elementsFromPoint(e.clientX, e.clientY)
          .map((n) => (n as Element).closest?.('[data-class-id]'))
          .find(Boolean) as Element | undefined;
        this.onClassClick(hit?.getAttribute('data-class-id') ?? null);
      }
    });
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

  private apply(): void {
    this.stage.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.scale})`;
    this.el.dataset.zoom = String(Math.round(this.scale * 100));
  }

  get zoomPercent(): number {
    return Math.round(this.scale * 100);
  }
}
