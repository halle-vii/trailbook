import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {}
