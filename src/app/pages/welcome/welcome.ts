import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ProfileService } from '../../core/services/profile.service';
import { BackupService } from '../../core/services/backup.service';

@Component({
  selector: 'app-welcome',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './welcome.html'
})
export class Welcome implements OnInit {
  name = '';
  error = signal<string | null>(null);
  importing = signal(false);

  constructor(
    private profile: ProfileService,
    private backup: BackupService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Returning visitor: skip straight to the dashboard
    if (this.profile.hasName()) {
      this.router.navigate(['/dashboard'], { replaceUrl: true });
    }
  }

  start(): void {
    if (!this.name.trim()) return;
    this.profile.setName(this.name);
    this.router.navigate(['/dashboard']);
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.error.set(null);
    this.importing.set(true);
    try {
      const parsed = this.backup.parse(await file.text());
      this.backup.apply(parsed, parsed.kind === 'full' ? 'replace' : 'merge');
      // Name: typed name wins, then the name saved in the file
      const name = this.name.trim() || parsed.owner || this.profile.name() || 'Traveler';
      this.profile.setName(name);
      // Full reload so every service reads the imported data (and theme)
      window.location.assign('/dashboard');
    } catch (e) {
      this.error.set((e as Error).message);
      this.importing.set(false);
    }
  }
}
