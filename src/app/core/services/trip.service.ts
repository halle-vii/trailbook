import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';

export interface TripCountry {
  name: string;
  code: string;
  flag: string;
}

export interface StoredTrip {
  id: number;
  title: string;
  flag: string;
  dateRange: string;
  imageUrl: string;
  /** Up to 4 cover photos for multi-country collage thumbnails */
  imageUrls?: string[];
  /** ISO dates (yyyy-mm-dd), present on trips created in the app */
  startDate?: string;
  endDate?: string;
  country?: string;
  /** Up to 4 countries for multi-country trips */
  countries?: TripCountry[];
}

/** Trip as the itinerary page expects it */
export interface TripView {
  id: string;
  title: string;
  flag: string;
  startDate: string;
  endDate: string;
  countries?: TripCountry[];
  imageUrls?: string[];
}

export interface BlankDay {
  date: string;
  month: string;
  day: string;
  dayOfWeek: string;
  title: string;
  scheduleExpanded: boolean;
  placesExpanded: boolean;
  notesExpanded: boolean;
  schedule: never[];
  places: never[];
  notes: never[];
}

@Injectable({ providedIn: 'root' })
export class TripService {
  constructor(private storage: StorageService) {}

  getAll(): StoredTrip[] {
    return this.storage.get<StoredTrip[]>('trips', []);
  }

  add(trip: StoredTrip): void {
    this.storage.set('trips', [...this.getAll(), trip]);
  }

  update(id: string, updates: { title: string; startDate: string; endDate: string }): TripView | null {
    const start = this.parseIso(updates.startDate);
    const end = this.parseIso(updates.endDate);
    const startLong = this.formatLong(start);
    const endLong = this.formatLong(end);
    const dateRange = `${startLong} - ${endLong}`;
    let updatedView: TripView | null = null;

    const trips = this.getAll().map(t => {
      if (String(t.id) === String(id)) {
        const next: StoredTrip = {
          ...t,
          title: updates.title,
          startDate: updates.startDate,
          endDate: updates.endDate,
          dateRange
        };
        updatedView = { id: String(next.id), title: next.title, flag: next.flag, startDate: startLong, endDate: endLong };
        return next;
      }
      return t;
    });

    if (updatedView) {
      this.storage.set('trips', trips);
    }
    return updatedView;
  }

  /** Convert a date string like "March 27, 2027" or "2027-03-27" into "yyyy-mm-dd". */
  toIso(dateStr: string): string {
    if (!dateStr) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return dateStr.trim();
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /** Look up a trip and shape it for the itinerary page. */
  getView(id: string): TripView | null {
    const trip = this.getAll().find(t => String(t.id) === String(id));
    if (!trip) return null;
    let start: string;
    let end: string;
    if (trip.startDate && trip.endDate) {
      start = this.formatLong(this.parseIso(trip.startDate));
      end = this.formatLong(this.parseIso(trip.endDate));
    } else {
      [start = '', end = ''] = trip.dateRange.split(' - ');
    }
    return {
      id: String(trip.id),
      title: trip.title,
      flag: trip.flag,
      startDate: start,
      endDate: end,
      countries: trip.countries,
      imageUrls: trip.imageUrls
    };
  }

  parseIso(iso: string): Date {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  formatLong(date: Date): string {
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  /** One empty day per date between two dates (text like "March 27, 2027" or Date), max 90 days. */
  daysFromRange(start: string | Date, end: string | Date): BlankDay[] {
    const from = new Date(start);
    const to = new Date(end);
    if (isNaN(from.getTime()) || isNaN(to.getTime()) || to < from) return [];
    const days: BlankDay[] = [];
    const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    for (let n = 1; cursor <= to && n <= 90; n++) {
      const dayNum = String(cursor.getDate());
      days.push({
        date: dayNum,
        month: cursor.toLocaleDateString('en-US', { month: 'long' }).toUpperCase(),
        day: dayNum,
        dayOfWeek: cursor.toLocaleDateString('en-US', { weekday: 'long' }),
        title: `Day ${n}`,
        scheduleExpanded: true,
        placesExpanded: true,
        notesExpanded: true,
        schedule: [],
        places: [],
        notes: []
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  }
}
