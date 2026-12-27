import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { ProfileService } from './profile.service';

export interface BackupData {
  trips: any[];
  budgets: any[];
  expenses: any[];
  bookings?: any[];
  itineraries: Record<string, any[]>;
  settings?: Record<string, unknown>;
}

export interface BackupFile {
  app: 'trailbook';
  kind: 'full' | 'trip';
  version: number;
  exportedAt: string;
  /** Name of the person who made the backup */
  owner?: string;
  data: BackupData;
}

export type ImportMode = 'replace' | 'merge' | 'copy';

export interface BackupSummary {
  trips: number;
  expenses: number;
  days: number;
}

const CURRENT_VERSION = 1;

@Injectable({ providedIn: 'root' })
export class BackupService {
  constructor(private storage: StorageService, private profile: ProfileService) {}

  // ---------- Export ----------

  collect(): BackupData {
    const itineraries: Record<string, any[]> = {};
    for (const key of this.storage.keys()) {
      if (key.startsWith('itinerary:')) {
        itineraries[key.slice('itinerary:'.length)] = this.storage.get<any[]>(key, []);
      }
    }
    return {
      trips: this.storage.get<any[]>('trips', []),
      budgets: this.storage.get<any[]>('budgets', []),
      expenses: this.storage.get<any[]>('expenses', []),
      bookings: this.storage.get<any[]>('bookings', []),
      itineraries,
      settings: this.storage.get<Record<string, unknown>>('settings', {})
    };
  }

  buildFull(): BackupFile {
    return { app: 'trailbook', kind: 'full', version: CURRENT_VERSION, exportedAt: new Date().toISOString(), owner: this.profile.name() || undefined, data: this.collect() };
  }

  buildTrip(tripId: string): BackupFile {
    const all = this.collect();
    const id = String(tripId);
    return {
      app: 'trailbook',
      kind: 'trip',
      version: CURRENT_VERSION,
      exportedAt: new Date().toISOString(),
      owner: this.profile.name() || undefined,
      data: {
        trips: all.trips.filter(t => String(t.id) === id),
        budgets: all.budgets.filter(b => String(b.tripId) === id),
        expenses: all.expenses.filter(e => String(e.tripId) === id),
        bookings: (all.bookings ?? []).filter(b => String(b.tripId) === id),
        itineraries: all.itineraries[id] ? { [id]: all.itineraries[id] } : {}
      }
    };
  }

  download(file: BackupFile, filename: string): void {
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  /** File name such as trailbook-halle-backup-2026-12-25.json */
  fileName(label: string): string {
    const who = this.profile.slug();
    return ['trailbook', who, label, this.dateStamp()].filter(Boolean).join('-') + '.json';
  }

  dateStamp(): string {
    return new Date().toISOString().slice(0, 10);
  }

  // ---------- Import ----------

  /** Parse and validate a backup file's text. Throws an Error with a readable message. */
  parse(text: string): BackupFile {
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error('This file is not valid JSON.');
    }
    if (!json || json.app !== 'trailbook' || !json.data) {
      throw new Error('This does not look like a Trailbook backup file.');
    }
    if (typeof json.version !== 'number' || json.version > CURRENT_VERSION) {
      throw new Error('This backup was made by a newer version of Trailbook and cannot be read.');
    }
    const d = json.data;
    const data: BackupData = {
      trips: Array.isArray(d.trips) ? d.trips : [],
      budgets: Array.isArray(d.budgets) ? d.budgets : [],
      expenses: Array.isArray(d.expenses) ? d.expenses : [],
      bookings: Array.isArray(d.bookings) ? d.bookings : [],
      itineraries: d.itineraries && typeof d.itineraries === 'object' ? d.itineraries : {},
      settings: d.settings && typeof d.settings === 'object' ? d.settings : undefined
    };
    return { app: 'trailbook', kind: json.kind === 'trip' ? 'trip' : 'full', version: json.version, exportedAt: json.exportedAt ?? '', owner: typeof json.owner === 'string' ? json.owner : undefined, data };
  }

  summarize(file: BackupFile): BackupSummary {
    return {
      trips: file.data.trips.length,
      expenses: file.data.expenses.length,
      days: Object.values(file.data.itineraries).reduce((n, days) => n + days.length, 0)
    };
  }

  /** True when a trip file's trip already exists locally. */
  tripExists(file: BackupFile): boolean {
    const existing = new Set(this.collect().trips.map(t => String(t.id)));
    return file.data.trips.some(t => existing.has(String(t.id)));
  }

  /** Write the result into storage. Caller should reload the page afterwards. */
  apply(file: BackupFile, mode: ImportMode): void {
    const current = this.collect();
    let result: BackupData;

    if (file.kind === 'full') {
      result = mode === 'replace' ? { ...file.data, settings: file.data.settings ?? current.settings } : this.merge(current, file.data);
    } else if (mode === 'replace') {
      const ids = new Set(file.data.trips.map(t => String(t.id)));
      const kept: BackupData = {
        trips: current.trips.filter(t => !ids.has(String(t.id))),
        budgets: current.budgets.filter(b => !ids.has(String(b.tripId))),
        expenses: current.expenses.filter(e => !ids.has(String(e.tripId))),
        bookings: (current.bookings ?? []).filter(b => !ids.has(String(b.tripId))),
        itineraries: Object.fromEntries(Object.entries(current.itineraries).filter(([id]) => !ids.has(id))),
        settings: current.settings
      };
      result = this.merge(kept, file.data);
    } else if (mode === 'copy') {
      result = this.merge(current, this.remapAsCopy(file.data));
    } else {
      result = this.merge(current, file.data);
    }
    this.write(result);
  }

  /** Delete every Trailbook key. */
  resetAll(): void {
    this.storage.clearAll();
  }

  // ---------- Internals ----------

  private write(data: BackupData): void {
    for (const key of this.storage.keys()) {
      if (key.startsWith('itinerary:')) this.storage.remove(key);
    }
    this.storage.set('trips', data.trips);
    this.storage.set('budgets', data.budgets);
    this.storage.set('expenses', data.expenses);
    this.storage.set('bookings', data.bookings ?? []);
    if (data.settings) this.storage.set('settings', data.settings);
    for (const [id, days] of Object.entries(data.itineraries)) {
      this.storage.set('itinerary:' + id, days);
    }
  }

  private newer(a: any, b: any): boolean {
    const ta = Date.parse(a?.updatedAt ?? '');
    const tb = Date.parse(b?.updatedAt ?? '');
    return !isNaN(ta) && !isNaN(tb) && ta > tb;
  }

  /** Merge rules: match by id; add what is missing; newer updatedAt wins; never delete. */
  private merge(cur: BackupData, inc: BackupData): BackupData {
    const mergeById = (a: any[], b: any[], idOf: (x: any) => string) => {
      const out = [...a];
      for (const item of b) {
        const idx = out.findIndex(x => idOf(x) === idOf(item));
        if (idx === -1) out.push(item);
        else if (this.newer(item, out[idx])) out[idx] = item;
      }
      return out;
    };

    const itineraries: Record<string, any[]> = { ...cur.itineraries };
    for (const [id, days] of Object.entries(inc.itineraries)) {
      itineraries[id] = itineraries[id] ? this.mergeDays(itineraries[id], days) : days;
    }

    return {
      trips: mergeById(cur.trips, inc.trips, t => String(t.id)),
      budgets: mergeById(cur.budgets, inc.budgets, b => String(b.tripId)),
      expenses: mergeById(cur.expenses, inc.expenses, e => String(e.id)),
      bookings: mergeById(cur.bookings ?? [], inc.bookings ?? [], b => String(b.id)),
      itineraries,
      settings: cur.settings
    };
  }

  private mergeDays(cur: any[], inc: any[]): any[] {
    const out = cur.map(d => ({ ...d }));
    const union = (a: any[] = [], b: any[] = []) => [...a, ...b.filter(x => !a.some(y => y.id === x.id))];
    for (const day of inc) {
      const match = out.find(d => d.date === day.date);
      if (!match) {
        out.push(day);
      } else {
        match.schedule = union(match.schedule, day.schedule);
        match.places = union(match.places, day.places);
        match.notes = union(match.notes, day.notes);
      }
    }
    return out;
  }

  private remapAsCopy(data: BackupData): BackupData {
    const idMap = new Map<string, number>();
    let n = Date.now();
    data.trips.forEach(t => idMap.set(String(t.id), n++));
    const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    return {
      trips: data.trips.map(t => ({ ...t, id: idMap.get(String(t.id)), title: `${t.title} (copy)` })),
      budgets: data.budgets.map(b => ({ ...b, id: rid(), tripId: String(idMap.get(String(b.tripId)) ?? b.tripId) })),
      expenses: data.expenses.map(e => ({ ...e, id: rid(), tripId: String(idMap.get(String(e.tripId)) ?? e.tripId) })),
      itineraries: Object.fromEntries(
        Object.entries(data.itineraries).map(([id, days]) => [String(idMap.get(id) ?? id), days])
      )
    };
  }
}
