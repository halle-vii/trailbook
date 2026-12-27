import {
  Component,
  Input,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnChanges,
  OnDestroy,
  SimpleChanges,
} from '@angular/core';
import * as L from 'leaflet';

export interface MapPlace {
  id: string;
  name: string;
  address: string;
  lat?: number;
  lng?: number;
}

@Component({
  selector: 'app-day-map',
  standalone: true,
  template: `
    <div class="rounded-2xl overflow-hidden border border-brown/20 shadow-sm bg-cream">
      <div #mapContainer class="w-full h-72 sm:h-80 z-0"></div>
    </div>
  `,
})
export class DayMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() places: MapPlace[] = [];
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>;

  private map: L.Map | null = null;
  private markerLayer: L.LayerGroup | null = null;

  ngAfterViewInit(): void {
    this.initMap();
    this.renderMarkers();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['places'] && this.map) {
      this.renderMarkers();
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }

  private initMap(): void {
    this.map = L.map(this.mapContainer.nativeElement, {
      scrollWheelZoom: false,
    }).setView([35.6762, 139.6503], 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.map);

    this.markerLayer = L.layerGroup().addTo(this.map);

    setTimeout(() => this.map?.invalidateSize(), 150);
  }

  private renderMarkers(): void {
    if (!this.map || !this.markerLayer) return;
    this.markerLayer.clearLayers();

    const mapped = this.places.filter(
      (p): p is MapPlace & { lat: number; lng: number } =>
        typeof p.lat === 'number' && typeof p.lng === 'number' && !isNaN(p.lat) && !isNaN(p.lng)
    );

    if (mapped.length === 0) return;

    const bounds = L.latLngBounds([]);

    mapped.forEach((place, idx) => {
      const icon = L.divIcon({
        className: 'trailbook-map-pin',
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:var(--color-green,#387945);color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.28);">${idx + 1}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      });

      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
      const safeName = this.escapeHtml(place.name);
      const safeAddr = this.escapeHtml(place.address || '');

      const marker = L.marker([place.lat, place.lng], { icon }).bindPopup(
        `<div style="font-family:Lexend,sans-serif;min-width:150px;">
          <div style="font-weight:600;margin-bottom:2px;">${idx + 1}. ${safeName}</div>
          ${safeAddr ? `<div style="font-size:12px;color:#555;margin-bottom:6px;">${safeAddr}</div>` : ''}
          <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:#387945;font-weight:600;text-decoration:underline;">Open in Google Maps &rarr;</a>
        </div>`
      );

      marker.addTo(this.markerLayer!);
      bounds.extend([place.lat, place.lng]);
    });

    if (mapped.length === 1) {
      this.map.setView([mapped[0].lat, mapped[0].lng], 15);
    } else {
      this.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
