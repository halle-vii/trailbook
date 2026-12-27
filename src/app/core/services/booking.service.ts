import { Injectable, signal, effect } from '@angular/core';
import { StorageService } from './storage.service';

export type BookingType = 'flight' | 'hotel' | 'train' | 'activity';

export interface Booking {
  id: string;
  tripId: string;
  type: BookingType;
  title: string;
  confirmationCode?: string;
  startDateTime?: string;
  endDateTime?: string;
  location?: string;
  notes?: string;
  link?: string;
}

export const BOOKING_TYPES: { value: BookingType; label: string; icon: string }[] = [
  { value: 'flight', label: 'Flight', icon: '✈️' },
  { value: 'hotel', label: 'Hotel', icon: '🏨' },
  { value: 'train', label: 'Train / Transit', icon: '🚆' },
  { value: 'activity', label: 'Ticket / Activity', icon: '🎟️' },
];

@Injectable({ providedIn: 'root' })
export class BookingService {
  private bookings = signal<Booking[]>([]);

  constructor(private storage: StorageService) {
    this.bookings.set(this.storage.get<Booking[]>('bookings', []));
    effect(() => this.storage.set('bookings', this.bookings()));
  }

  getForTrip(tripId: string): Booking[] {
    return this.bookings().filter(b => String(b.tripId) === String(tripId));
  }

  add(booking: Omit<Booking, 'id'>): Booking {
    const created: Booking = {
      ...booking,
      id: `bk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    this.bookings.update(list => [...list, created]);
    return created;
  }

  update(id: string, updates: Partial<Booking>): void {
    this.bookings.update(list => list.map(b => (b.id === id ? { ...b, ...updates } : b)));
  }

  delete(id: string): void {
    this.bookings.update(list => list.filter(b => b.id !== id));
  }

  getIcon(type: BookingType): string {
    return BOOKING_TYPES.find(t => t.value === type)?.icon ?? '🎫';
  }

  getLabel(type: BookingType): string {
    return BOOKING_TYPES.find(t => t.value === type)?.label ?? 'Booking';
  }
}
