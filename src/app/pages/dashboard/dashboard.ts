import { Component, signal, effect, inject, ViewChild, ElementRef, HostListener } from '@angular/core';
import { StorageService } from '../../core/services/storage.service';
import { ProfileService } from '../../core/services/profile.service';
import { BackupService } from '../../core/services/backup.service';
import { BudgetService } from '../../core/services/budget.service';
import { HoverArt } from '../../shared/hover-art/hover-art';
import { CreateTrip } from '../create-trip/create-trip';
import { TripCard } from '../../shared/trip-card/trip-card';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [TripCard, CommonModule, HoverArt, RouterLink, CreateTrip],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  host: { class: 'block w-full' }
})
export class Dashboard {
  @ViewChild('gridContainer') gridContainer!: ElementRef;

  profile = inject(ProfileService);
  private backup = inject(BackupService);
  private budgetService = inject(BudgetService);
  showCreate = signal(false);
  importError = signal<string | null>(null);
  pendingDeleteTrip = signal<{ id: number; title: string; flag: string } | null>(null);
  
  private scrollTimeout: any;
  
  private storage = inject(StorageService);

  trips = signal<{ id: number; title: string; flag: string; dateRange: string; imageUrl: string }[]>(
    this.storage.get('trips', [])
  );

  constructor() {
    effect(() => this.storage.set('trips', this.trips()));
  }

  async onImportFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.importError.set(null);
    try {
      const parsed = this.backup.parse(await file.text());
      this.backup.apply(parsed, 'merge');
      window.location.reload();
    } catch (e) {
      this.importError.set((e as Error).message);
    }
  }

  deleteTrip(trip: { id: number; title: string; flag: string }, event: Event) {
    event.preventDefault();
    event.stopPropagation();
    this.pendingDeleteTrip.set(trip);
  }

  cancelDelete() {
    this.pendingDeleteTrip.set(null);
  }

  confirmDelete() {
    const trip = this.pendingDeleteTrip();
    if (!trip) return;
    this.trips.update(list => list.filter(t => t.id !== trip.id));
    this.storage.remove('itinerary:' + trip.id);
    this.budgetService.deleteTripData(String(trip.id));
    this.pendingDeleteTrip.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.pendingDeleteTrip()) {
      this.pendingDeleteTrip.set(null);
    }
  }

  onGridScroll(event: Event) {
    const element = event.target as HTMLElement;
    
    // Add scrolling class
    element.classList.add('scrolling');
    
    // Clear existing timeout
    if (this.scrollTimeout) {
      clearTimeout(this.scrollTimeout);
    }
    
    // Remove scrolling class after 1 second of no scrolling
    this.scrollTimeout = setTimeout(() => {
      element.classList.remove('scrolling');
    }, 1000);
  }
}