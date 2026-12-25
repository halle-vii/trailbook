import { Injectable, signal } from '@angular/core';
import { StorageService } from './storage.service';

/** The visitor's name, stored locally (no accounts). Used for greetings and backup file names. */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  name = signal<string>('');

  constructor(private storage: StorageService) {
    this.name.set(this.storage.get<{ userName?: string }>('settings', {}).userName ?? '');
  }

  hasName(): boolean {
    return this.name().trim().length > 0;
  }

  setName(value: string): void {
    const name = value.trim();
    this.name.set(name);
    const settings = this.storage.get<Record<string, unknown>>('settings', {});
    this.storage.set('settings', { ...settings, userName: name });
  }

  /** e.g. "Halle Cruz" -> "halle-cruz" for file names */
  slug(): string {
    return this.name().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
}
