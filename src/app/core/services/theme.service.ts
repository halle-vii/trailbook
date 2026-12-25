import { Injectable, signal } from '@angular/core';
import { StorageService } from './storage.service';

export interface ThemeOption {
  id: string;
  name: string;
  accent: string;
  background: string;
  text: string;
  surface: string;
  mode: 'light' | 'dark';
}

export const THEMES: ThemeOption[] = [
  { id: 'forest', name: 'Forest', accent: '#387945', background: '#F3F0E8', text: '#6D4C16', surface: '#FFFAE9', mode: 'light' },
  { id: 'ocean', name: 'Ocean', accent: '#2F6F8F', background: '#EDF2F4', text: '#1F4E66', surface: '#F2F8FB', mode: 'light' },
  { id: 'sakura', name: 'Sakura', accent: '#C2577A', background: '#F7EDF0', text: '#7A3350', surface: '#FFF3F6', mode: 'light' },
  { id: 'sunset', name: 'Sunset', accent: '#C4602F', background: '#F6EDE6', text: '#7A3B14', surface: '#FFF3E8', mode: 'light' },
  { id: 'lavender', name: 'Lavender', accent: '#7A5AB8', background: '#F0ECF6', text: '#4E3A7A', surface: '#F7F3FF', mode: 'light' },
  { id: 'forest-dark', name: 'Forest', accent: '#5FAE70', background: '#121815', text: '#E3CFA6', surface: '#26302A', mode: 'dark' },
  { id: 'ocean-dark', name: 'Ocean', accent: '#5BA8CC', background: '#0F1519', text: '#BFDDEB', surface: '#1F2D36', mode: 'dark' },
  { id: 'sakura-dark', name: 'Sakura', accent: '#E0829F', background: '#1A1216', text: '#F0C4D2', surface: '#33232B', mode: 'dark' },
  { id: 'sunset-dark', name: 'Sunset', accent: '#E5895A', background: '#181210', text: '#F2CDB2', surface: '#33241C', mode: 'dark' },
  { id: 'lavender-dark', name: 'Lavender', accent: '#A98BE0', background: '#141118', text: '#D5C8F0', surface: '#2A2335', mode: 'dark' }
];

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly themes = THEMES;
  readonly lightThemes = THEMES.filter(t => t.mode === 'light');
  readonly darkThemes = THEMES.filter(t => t.mode === 'dark');
  theme = signal<string>('forest');

  constructor(private storage: StorageService) {
    const saved = this.storage.get<{ theme?: string }>('settings', {}).theme;
    this.setTheme(saved && THEMES.some(t => t.id === saved) ? saved : 'forest', false);
  }

  setTheme(id: string, persist = true): void {
    this.theme.set(id);
    document.documentElement.setAttribute('data-theme', id);
    if (persist) {
      const settings = this.storage.get<Record<string, unknown>>('settings', {});
      this.storage.set('settings', { ...settings, theme: id });
    }
  }
}
