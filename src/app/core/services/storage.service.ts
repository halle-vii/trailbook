import { Injectable } from '@angular/core';

/**
 * Thin wrapper around localStorage. Every key is namespaced with "trailbook:".
 * Kept behind a service so it can be swapped for IndexedDB later.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly prefix = 'trailbook:';

  has(key: string): boolean {
    try {
      return localStorage.getItem(this.prefix + key) !== null;
    } catch {
      return false;
    }
  }

  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(this.prefix + key);
      return raw === null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  }

  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(this.prefix + key, JSON.stringify(value));
    } catch (error) {
      console.error('Failed to save to local storage:', error);
    }
  }

  remove(key: string): void {
    try {
      localStorage.removeItem(this.prefix + key);
    } catch {
      /* ignore */
    }
  }

  /** All Trailbook keys (without the prefix). */
  keys(): string[] {
    const result: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(this.prefix)) result.push(k.slice(this.prefix.length));
      }
    } catch {
      /* ignore */
    }
    return result;
  }

  /** Approximate bytes used by Trailbook data. */
  sizeBytes(): number {
    let total = 0;
    for (const key of this.keys()) {
      const value = localStorage.getItem(this.prefix + key) ?? '';
      total += (this.prefix.length + key.length + value.length) * 2; // UTF-16
    }
    return total;
  }

  clearAll(): void {
    this.keys().forEach(k => this.remove(k));
  }
}
