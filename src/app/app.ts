import { Component, OnDestroy, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnDestroy {
  protected readonly title = signal('trailbook');
  protected readonly showLoader = signal(false);
  protected readonly fadingOut = signal(false);
  protected readonly loaderMessage = signal('Loading your trail…');

  private sub: Subscription;
  private hideTimer?: ReturnType<typeof setTimeout>;
  private unmountTimer?: ReturnType<typeof setTimeout>;

  constructor(private router: Router) {
    this.sub = this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        const from = this.router.url;
        const to = event.url;
        const isDashboardToItinerary = from.startsWith('/dashboard') && to.startsWith('/itinerary');
        const isItineraryToDashboard = from.startsWith('/itinerary') && to.startsWith('/dashboard');

        if (isDashboardToItinerary || isItineraryToDashboard) {
          this.clearTimers();
          this.loaderMessage.set(isDashboardToItinerary ? 'Opening itinerary…' : 'Returning to dashboard…');
          this.fadingOut.set(false);
          this.showLoader.set(true);
        }
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError
      ) {
        if (this.showLoader()) {
          this.clearTimers();
          this.hideTimer = setTimeout(() => {
            this.fadingOut.set(true);
            this.unmountTimer = setTimeout(() => {
              this.showLoader.set(false);
              this.fadingOut.set(false);
            }, 200);
          }, 500);
        }
      }
    });
  }

  private clearTimers() {
    if (this.hideTimer) clearTimeout(this.hideTimer);
    if (this.unmountTimer) clearTimeout(this.unmountTimer);
  }

  ngOnDestroy() {
    this.clearTimers();
    this.sub.unsubscribe();
  }
}
