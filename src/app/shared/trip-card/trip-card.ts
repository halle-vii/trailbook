import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-trip-card',
  standalone: true,
  templateUrl: './trip-card.html',
  styleUrl: './trip-card.css',
})
export class TripCard {
  // The @Input() decorator tells Angular this data will come from a parent component
  @Input({ required: true }) trip!: {
    id: number;
    title: string;
    flag: string;
    dateRange: string;
    imageUrl: string;
  };
}