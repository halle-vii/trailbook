import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TripService } from '../../core/services/trip.service';
import { ItineraryTab } from './itinerary-tab/itinerary-tab';
import { BudgetTab } from './budget-tab/budget-tab';
import { SettingsTab } from './settings-tab/settings-tab';

interface Trip {
  id: string;
  title: string;
  flag: string;
  startDate: string;
  endDate: string;
}

@Component({
  selector: 'app-itinerary',
  standalone: true,
  imports: [CommonModule, RouterLink, ItineraryTab, BudgetTab, SettingsTab],
  templateUrl: './itinerary.html',
  styleUrl: './itinerary.css'
})
export class Itinerary {
  activeTab = signal<'itinerary' | 'budget' | 'settings'>('itinerary');
  sidebarExpanded = signal(false);
  sidebarAnimated = signal(false);
  slimeToggle = signal<0 | 1 | 2>(0);
  magX = signal(0);
  magY = signal(0);
  isHoveringSidebar = signal(false);
  cursorVisible = signal(false);
  cursorSnapped = signal(false);
  cursorX = signal(0);
  cursorY = signal(0);
  
  currentTrip = signal<Trip>({
    id: '',
    title: '',
    flag: '',
    startDate: '',
    endDate: ''
  });

  constructor(private route: ActivatedRoute, private tripService: TripService, private router: Router) {
    const tripId = this.route.snapshot.params['tripId'];
    const trip = this.tripService.getView(tripId);
    if (trip) {
      this.currentTrip.set(trip);
    } else {
      // Unknown trip: back to the dashboard
      this.router.navigate(['/dashboard'], { replaceUrl: true });
    }

    const tab = this.route.snapshot.queryParams['tab'];
    if (tab === 'itinerary' || tab === 'budget' || tab === 'settings') {
      this.activeTab.set(tab);
    }
  }

  toggleSidebar() {
    this.sidebarAnimated.set(true);
    this.sidebarExpanded.set(!this.sidebarExpanded());
    this.magX.set(0);
    this.magY.set(0);
  }

  onSidebarMove(event: MouseEvent) {
    const nav = event.currentTarget as HTMLElement;
    const rect = nav.getBoundingClientRect();

    // Subtle magnetic pull on the pill itself while collapsed
    if (!this.sidebarExpanded()) {
      this.isHoveringSidebar.set(true);
      const nx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const ny = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      this.magX.set(clamp(nx) * 2.5);
      this.magY.set(clamp(ny) * 3);
    }

    // Custom circular cursor magnetically pulled toward the nearest sidebar option
    const items = Array.from(nav.querySelectorAll<HTMLElement>('button, a'));
    let nearest: { cx: number; cy: number; dist: number } | null = null;
    for (const item of items) {
      const target = item.querySelector<HTMLElement>('svg, img') ?? item;
      const r = target.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dist = Math.hypot(event.clientX - cx, event.clientY - cy);
      if (!nearest || dist < nearest.dist) {
        nearest = { cx, cy, dist };
      }
    }

    if (nearest && nearest.dist < 32) {
      this.cursorX.set(nearest.cx + (event.clientX - nearest.cx) * 0.22);
      this.cursorY.set(nearest.cy + (event.clientY - nearest.cy) * 0.22);
      this.cursorSnapped.set(true);
    } else {
      this.cursorX.set(event.clientX);
      this.cursorY.set(event.clientY);
      this.cursorSnapped.set(false);
    }
    this.cursorVisible.set(true);
  }

  onSidebarLeave() {
    this.isHoveringSidebar.set(false);
    this.cursorVisible.set(false);
    this.cursorSnapped.set(false);
    this.magX.set(0);
    this.magY.set(0);
  }

  activePillTop(): number {
    switch (this.activeTab()) {
      case 'budget': return 54;
      case 'settings': return 123;
      default: return 0;
    }
  }

  switchTab(tab: 'itinerary' | 'budget' | 'settings') {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    this.slimeToggle.update(v => (v === 1 ? 2 : 1));
    window.scrollTo({ top: 0 });
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  onTripUpdated(updated: Trip) {
    this.currentTrip.set(updated);
  }

  exportAsPdf() {
    console.log('Export as PDF');
    // TODO: Implement PDF export
  }
}
