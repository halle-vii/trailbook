import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ThemeService } from '../../../core/services/theme.service';
import { StorageService } from '../../../core/services/storage.service';
import { ProfileService } from '../../../core/services/profile.service';
import {
  BackupService,
  BackupFile,
  BackupSummary,
  ImportMode
} from '../../../core/services/backup.service';

@Component({
  selector: 'app-settings-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './settings-tab.html'
})
export class SettingsTab {
  // Per-trip export
  selectedTripId = signal<string>('');

  // Restore
  pendingFile = signal<BackupFile | null>(null);
  pendingSummary = signal<BackupSummary | null>(null);
  pendingTripExists = signal<boolean>(false);
  importMode = signal<ImportMode>('merge');
  importError = signal<string | null>(null);
  fileName = signal<string>('');

  // Reset
  resetText = '';

  constructor(
    public themeService: ThemeService,
    private storage: StorageService,
    private backup: BackupService,
    public profile: ProfileService
  ) {
    const first = this.trips()[0];
    if (first) this.selectedTripId.set(String(first.id));
  }

  trips(): { id: string | number; title: string }[] {
    return this.backup.collect().trips;
  }

  stats() {
    const data = this.backup.collect();
    return {
      trips: data.trips.length,
      expenses: data.expenses.length,
      days: Object.values(data.itineraries).reduce((n, d) => n + d.length, 0),
      size: this.formatSize(this.storage.sizeBytes())
    };
  }

  private formatSize(bytes: number): string {
    return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
  }

  downloadBackup(): void {
    this.backup.download(this.backup.buildFull(), this.backup.fileName('backup'));
  }

  downloadTrip(): void {
    const id = this.selectedTripId();
    if (!id) return;
    const trip = this.trips().find(t => String(t.id) === id);
    const slug = (trip?.title ?? 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    this.backup.download(this.backup.buildTrip(id), this.backup.fileName('trip-' + slug));
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.cancelImport();
    if (!file) return;
    try {
      const parsed = this.backup.parse(await file.text());
      this.pendingFile.set(parsed);
      this.pendingSummary.set(this.backup.summarize(parsed));
      this.pendingTripExists.set(parsed.kind === 'trip' && this.backup.tripExists(parsed));
      this.importMode.set('merge');
      this.fileName.set(file.name);
    } catch (e) {
      this.importError.set((e as Error).message);
    }
  }

  cancelImport(): void {
    this.pendingFile.set(null);
    this.pendingSummary.set(null);
    this.importError.set(null);
  }

  confirmImport(): void {
    const file = this.pendingFile();
    if (!file) return;
    const mode = this.importMode();
    if (mode === 'replace' && file.kind === 'full') {
      // Safety net: download the current data before it is replaced
      this.backup.download(this.backup.buildFull(), this.backup.fileName('safety-backup'));
    }
    this.backup.apply(file, mode);
    location.reload();
  }

  resetEverything(): void {
    if (this.resetText.trim().toUpperCase() !== 'DELETE') return;
    this.backup.resetAll();
    location.reload();
  }
}
