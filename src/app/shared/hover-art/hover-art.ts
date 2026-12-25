import { Component, Input, signal } from '@angular/core';

/**
 * Artwork with a magnifying lens: hovering shows a circle that reveals a second image
 * (the same scene with footprints) at the cursor position.
 */
@Component({
  selector: 'app-hover-art',
  standalone: true,
  template: `
    <div
      class="relative overflow-hidden rounded-3xl shadow-md select-none cursor-none"
      (mouseenter)="visible.set(true)"
      (mouseleave)="visible.set(false)"
      (mousemove)="onMove($event)">
      <img [src]="base" alt="Trail through green hills" class="block w-full h-auto" draggable="false" />
      <div
        class="pointer-events-none absolute rounded-full ring-4 ring-white shadow-xl transition-opacity duration-150"
        [style.opacity]="visible() ? 1 : 0"
        [style.width.px]="lensSize"
        [style.height.px]="lensSize"
        [style.left.px]="lens().x - lensSize / 2"
        [style.top.px]="lens().y - lensSize / 2"
        [style.background-image]="'url(' + reveal + ')'"
        [style.background-repeat]="'no-repeat'"
        [style.background-size]="lens().w * zoom + 'px ' + lens().h * zoom + 'px'"
        [style.background-position]="lensSize / 2 - lens().x * zoom + 'px ' + (lensSize / 2 - lens().y * zoom) + 'px'">
      </div>
    </div>
  `
})
export class HoverArt {
  /** Image shown normally */
  @Input() base = '/assets/images/landingMask.png';
  /** Image revealed inside the lens */
  @Input() reveal = '/assets/images/landing.png';
  @Input() lensSize = 170;
  @Input() zoom = 1.25;

  visible = signal(false);
  lens = signal({ x: 0, y: 0, w: 1, h: 1 });

  onMove(event: MouseEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.lens.set({ x: event.clientX - rect.left, y: event.clientY - rect.top, w: rect.width, h: rect.height });
  }
}
