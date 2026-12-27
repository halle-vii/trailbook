import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BudgetService } from '../../core/services/budget.service';
import { CurrencyService } from '../../core/services/currency.service';
import { StoredTrip } from '../../core/services/trip.service';

export interface CountdownBadge {
  label: string;
  tone: 'upcoming' | 'active' | 'past';
}

export interface BudgetSummary {
  spentLabel: string;
  totalLabel: string | null;
  percent: number;
  isOver: boolean;
}

@Component({
  selector: 'app-trip-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './trip-card.html',
  styleUrl: './trip-card.css',
})
export class TripCard {
  @Input({ required: true }) trip!: StoredTrip;

  constructor(
    private budgetService: BudgetService,
    private currencyService: CurrencyService
  ) {}

  get collageImages(): string[] {
    const urls = this.trip.imageUrls?.filter(Boolean) ?? [];
    if (urls.length > 0) return urls.slice(0, 4);
    return [this.trip.imageUrl || '/assets/images/landing.png'];
  }

  get countdown(): CountdownBadge | null {
    const { start, end } = this.resolveDates();
    if (!start) return null;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startMs = start.getTime();
    const endMs = (end ?? start).getTime();
    const dayMs = 86_400_000;

    if (today < startMs) {
      const days = Math.round((startMs - today) / dayMs);
      return {
        label: days === 1 ? 'Tomorrow' : `In ${days} days`,
        tone: 'upcoming',
      };
    }

    if (today <= endMs) {
      const dayNum = Math.floor((today - startMs) / dayMs) + 1;
      const totalDays = Math.floor((endMs - startMs) / dayMs) + 1;
      return {
        label: totalDays > 1 ? `Day ${dayNum} of ${totalDays}` : 'Today!',
        tone: 'active',
      };
    }

    return { label: 'Completed', tone: 'past' };
  }

  get budgetSummary(): BudgetSummary | null {
    const tripId = String(this.trip.id);
    const budget = this.budgetService.getBudget(tripId);
    const expenses = this.budgetService.getExpenses(tripId);
    if (!budget && expenses.length === 0) return null;

    const currency = budget?.currency ?? expenses[0]?.currency ?? 'PHP';
    const spent = expenses.reduce((sum, e) => {
      const amount = e.currency === currency
        ? e.amount
        : this.currencyService.convert(e.amount, e.currency, currency);
      return sum + amount;
    }, 0);

    const total = budget?.totalAmount ?? 0;
    const isOver = total > 0 && spent > total;
    const percent = total > 0 ? Math.min(100, Math.round((spent / total) * 100)) : 0;

    return {
      spentLabel: this.formatCompact(spent, currency),
      totalLabel: total > 0 ? this.formatCompact(total, currency) : null,
      percent,
      isOver,
    };
  }

  private resolveDates(): { start: Date | null; end: Date | null } {
    const parseIso = (iso?: string): Date | null => {
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
      const [y, m, d] = iso.split('-').map(Number);
      return new Date(y, m - 1, d);
    };

    let start = parseIso(this.trip.startDate);
    let end = parseIso(this.trip.endDate);

    if (!start && this.trip.dateRange) {
      const parts = this.trip.dateRange.split(' - ');
      const parsedStart = new Date(parts[0]);
      if (!isNaN(parsedStart.getTime())) {
        start = new Date(parsedStart.getFullYear(), parsedStart.getMonth(), parsedStart.getDate());
      }
      if (parts[1]) {
        const parsedEnd = new Date(parts[1]);
        if (!isNaN(parsedEnd.getTime())) {
          end = new Date(parsedEnd.getFullYear(), parsedEnd.getMonth(), parsedEnd.getDate());
        }
      }
    }

    return { start, end };
  }

  private formatCompact(amount: number, currency: string): string {
    const symbol = this.currencyService.getCurrencySymbol(currency);
    if (Math.abs(amount) >= 1_000_000) {
      return `${symbol}${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (Math.abs(amount) >= 10_000) {
      return `${symbol}${(amount / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
    }
    return `${symbol}${Math.round(amount).toLocaleString('en-US')}`;
  }
}
