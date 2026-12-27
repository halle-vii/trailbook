import { Component, Input, Output, EventEmitter, signal, effect, OnInit, HostListener, computed } from '@angular/core';
import { StorageService } from '../../../core/services/storage.service';
import { TripService } from '../../../core/services/trip.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { NominatimService, PlaceResult } from '../../../core/services/nominatim.service';
import { UnsplashService } from '../../../core/services/unsplash.service';
import { WeatherService, DayWeather } from '../../../core/services/weather.service';
import { BookingService, Booking, BookingType, BOOKING_TYPES } from '../../../core/services/booking.service';
import { BookingParserService } from '../../../core/services/booking-parser.service';
import { DayMapComponent } from '../../../shared/day-map/day-map';

interface Trip {
  id: string;
  title: string;
  flag: string;
  startDate: string;
  endDate: string;
  countries?: { name: string; code: string; flag: string }[];
  imageUrls?: string[];
}

interface ScheduleItem {
  id: string;
  startTime: string;
  endTime?: string;
  title: string;
  subtitle?: string;
  color: string; // Color for the timeline indicator
}

interface StickyNote {
  id: string;
  text: string;
  color: string;
  imageUrl?: string;
  width?: number;
}

interface Place {
  id: string;
  name: string;
  address: string;
  hours: string;
  imageUrl: string;
  lat?: number;
  lng?: number;
}

interface DayItinerary {
  date: string;
  month: string;
  day: string;
  dayOfWeek: string;
  title: string;
  country?: string;
  scheduleExpanded: boolean;
  placesExpanded: boolean;
  notesExpanded: boolean;
  schedule: ScheduleItem[];
  places: Place[];
  notes: StickyNote[];
}

@Component({
  selector: 'app-itinerary-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, DayMapComponent],
  templateUrl: './itinerary-tab.html',
  styleUrl: './itinerary-tab.css'
})
export class ItineraryTab implements OnInit {
  @Input() trip!: Trip;
  @Output() tripUpdated = new EventEmitter<Trip>();
  @Output() export = new EventEmitter<void>();

  // Trip details editing
  editingTrip = signal(false);
  tripForm = { title: '', startDate: '', endDate: '' };
  tripEditError = signal<string | null>(null);

  // Day title editing
  editingDayIndex = signal<number | null>(null);
  dayTitleDraft = '';

  searchQuery = signal('');
  searchResults = signal<PlaceResult[]>([]);
  editingPlaceId = signal<string | null>(null);
  newPlaceId: string | null = null;
  placeForm = { name: '', address: '', open: '', close: '' };
  editingNoteId = signal<string | null>(null);
  previewImageUrl = signal<string | null>(null);
  resizingNoteId = signal<string | null>(null);
  private justResized = false;
  noteColors = ['#FFF8D6', '#FFE3EA', '#DDF1FF', '#E3F7DA', '#EDE5FF'];
  hourOptions = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
  minuteOptions = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
  isSearching = signal(false);
  showSearchResults = signal(false);
  searchError = signal<string | null>(null);
  tripImageUrl = signal<string>('/assets/images/landing.png');
  tripImageUrls = signal<string[]>([]);
  isLoadingTripImage = signal(false);
  showImageEditor = signal(false);
  customImageUrl = signal('');
  
  // Schedule editing
  editingScheduleItem = signal<{ dayIndex: number; itemIndex: number } | null>(null);
  newScheduleItem = signal<Partial<ScheduleItem> | null>(null);
  
  availableColors = [
    { name: 'Sage', value: '#84C49B' },
    { name: 'Sky', value: '#89BEEF' },
    { name: 'Lavender', value: '#B79CED' },
    { name: 'Blossom', value: '#F29DC0' },
    { name: 'Peach', value: '#F6B083' },
    { name: 'Coral', value: '#F28E8E' },
    { name: 'Butter', value: '#EED078' },
    { name: 'Mint', value: '#7ECDC0' },
  ];
  
  private searchSubject = new Subject<string>();

  itinerary = signal<DayItinerary[]>([]);

  // Day map toggles
  dayMapOpen = signal<Record<number, boolean>>({});

  // Weather forecast keyed by YYYY-MM-DD (single-country trips)
  weatherByDate = signal<Record<string, DayWeather>>({});
  // Weather forecasts keyed by country name -> YYYY-MM-DD (multi-country trips)
  weatherByCountry = signal<Record<string, Record<string, DayWeather>>>({});

  // Drag-and-drop state
  draggedSchedule: { dayIndex: number; itemIndex: number } | null = null;
  draggedPlace: { dayIndex: number; placeIndex: number } | null = null;

  // Bookings & Reservations state
  bookingTypes = BOOKING_TYPES;
  bookingsExpanded = signal(true);
  editingBookingId = signal<string | null>(null);
  copiedBookingId = signal<string | null>(null);
  scanningBooking = signal(false);
  scanStatus = signal('');
  scanFeedback = signal<string | null>(null);
  scanError = signal<string | null>(null);
  bookingForm: {
    type: BookingType;
    title: string;
    confirmationCode: string;
    startDateTime: string;
    endDateTime: string;
    location: string;
    notes: string;
    link: string;
  } = {
    type: 'flight',
    title: '',
    confirmationCode: '',
    startDateTime: '',
    endDateTime: '',
    location: '',
    notes: '',
    link: '',
  };
  tripBookings = computed(() => (this.trip ? this.bookingService.getForTrip(this.trip.id) : []));

  constructor(
    private nominatimService: NominatimService,
    private unsplashService: UnsplashService,
    private storage: StorageService,
    private tripService: TripService,
    private weatherService: WeatherService,
    public bookingService: BookingService,
    private bookingParser: BookingParserService
  ) {
    // Autosave the itinerary once the saved copy (if any) has been loaded
    effect(() => {
      const days = this.itinerary();
      if (this.storageLoaded) {
        this.storage.set('itinerary:' + this.trip.id, days);
      }
    });

    // Debounce search to respect Nominatim rate limits (1 request per second)
    this.searchSubject.pipe(
      debounceTime(1000), // Wait 1 second after user stops typing
      distinctUntilChanged() // Only search if query actually changed
    ).subscribe(query => {
      this.performSearch(query);
    });
  }

  private storageLoaded = false;

  ngOnInit() {
    const saved = this.storage.get<DayItinerary[] | null>('itinerary:' + this.trip.id, null);
    if (saved) {
      this.itinerary.set(saved);
    } else {
      this.itinerary.set(this.tripService.daysFromRange(this.trip.startDate, this.trip.endDate) as unknown as DayItinerary[]);
    }
    this.storageLoaded = true;
    this.itinerary.set([...this.itinerary()]);
    // Use stored multi-country collage or single cover photo if available
    const storedTrip = this.tripService.getAll().find(t => String(t.id) === String(this.trip.id));
    const existingUrls = (this.trip.imageUrls ?? storedTrip?.imageUrls ?? []).filter(Boolean).slice(0, 4);
    if (existingUrls.length > 0) {
      this.tripImageUrls.set(existingUrls);
      this.tripImageUrl.set(existingUrls[0]);
    } else if (storedTrip?.imageUrl && storedTrip.imageUrl !== '/assets/images/landing.png') {
      this.tripImageUrl.set(storedTrip.imageUrl);
      this.tripImageUrls.set([storedTrip.imageUrl]);
    } else {
      // Fetch trip image based on country/title
      this.fetchTripImage();
    }
    // Fetch Open-Meteo weather forecast when dates are within ~16 days
    this.loadWeather();
  }

  get tripCountries(): { name: string; code: string; flag: string }[] {
    if (this.trip?.countries?.length) return this.trip.countries;
    const stored = this.tripService.getAll().find(t => String(t.id) === String(this.trip?.id));
    return stored?.countries ?? [];
  }

  get isMultiCountry(): boolean {
    return this.tripCountries.length > 1;
  }

  private async loadWeather() {
    const days = this.itinerary();
    if (!days.length) return;

    // Multi-country trip: only fetch weather for countries explicitly assigned to days
    if (this.isMultiCountry) {
      const assigned = Array.from(new Set(days.map(d => d.country).filter((c): c is string => !!c)));
      await Promise.all(assigned.map(country => this.loadWeatherForCountry(country)));
      return;
    }

    // Single-country trip: automatically fetch weather for the trip destination
    let coords: { lat: number; lng: number } | null = null;
    for (const day of days) {
      const mapped = day.places.find(p => typeof p.lat === 'number' && typeof p.lng === 'number');
      if (mapped && mapped.lat !== undefined && mapped.lng !== undefined) {
        coords = { lat: mapped.lat, lng: mapped.lng };
        break;
      }
    }

    const storedTrip = this.tripService.getAll().find(t => String(t.id) === String(this.trip.id));
    const queries = [this.trip.title].filter(Boolean);
    const forecast = await this.weatherService.getForecastForTrip(coords, queries, storedTrip?.country);
    this.weatherByDate.set(forecast);
  }

  private async loadWeatherForCountry(countryName: string) {
    if (!countryName || this.weatherByCountry()[countryName]) return;
    const forecast = await this.weatherService.getForecastForTrip(null, [], countryName);
    this.weatherByCountry.update(map => ({ ...map, [countryName]: forecast }));
  }

  setDayCountry(dayIndex: number, countryName: string) {
    const days = this.itinerary();
    if (!days[dayIndex]) return;
    days[dayIndex].country = countryName || undefined;
    this.itinerary.set([...days]);
    if (countryName) {
      this.loadWeatherForCountry(countryName);
    }
  }

  private getIsoDateForDay(day: DayItinerary, dayIndex: number): string | null {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day.date)) {
      return day.date;
    }
    const startIso = this.tripService.toIso(this.trip.startDate);
    if (!startIso) return null;
    const d = this.tripService.parseIso(startIso);
    d.setDate(d.getDate() + dayIndex);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dayStr = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dayStr}`;
  }

  getWeatherForDay(day: DayItinerary, dayIndex: number): DayWeather | null {
    const isoDate = this.getIsoDateForDay(day, dayIndex);
    if (!isoDate) return null;

    if (this.isMultiCountry) {
      if (!day.country) return null;
      return this.weatherByCountry()[day.country]?.[isoDate] ?? null;
    }

    return this.weatherByDate()[isoDate] ?? null;
  }

  // ---- Maps & Directions ----
  getGoogleMapsUrl(place: Place): string {
    if (typeof place.lat === 'number' && typeof place.lng === 'number') {
      return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
    }
    const q = [place.name, place.address].filter(Boolean).join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }

  hasMappedPlaces(day: DayItinerary): boolean {
    return day.places.some(p => typeof p.lat === 'number' && typeof p.lng === 'number');
  }

  isDayMapOpen(dayIndex: number): boolean {
    return !!this.dayMapOpen()[dayIndex];
  }

  toggleDayMap(dayIndex: number) {
    this.dayMapOpen.update(state => ({ ...state, [dayIndex]: !state[dayIndex] }));
  }

  // ---- Reorder & Move Between Days ----
  moveScheduleItem(dayIndex: number, itemIndex: number, delta: -1 | 1) {
    const days = this.itinerary();
    const list = days[dayIndex]?.schedule;
    if (!list) return;
    const targetIndex = itemIndex + delta;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const [moved] = list.splice(itemIndex, 1);
    list.splice(targetIndex, 0, moved);
    this.itinerary.set([...days]);
  }

  moveScheduleToDay(fromDayIndex: number, itemIndex: number, toDayIndex: number) {
    if (fromDayIndex === toDayIndex) return;
    const days = this.itinerary();
    if (!days[fromDayIndex] || !days[toDayIndex]) return;
    const [moved] = days[fromDayIndex].schedule.splice(itemIndex, 1);
    if (!moved) return;
    days[toDayIndex].scheduleExpanded = true;
    days[toDayIndex].schedule.push(moved);
    this.itinerary.set([...days]);
  }

  onScheduleDragStart(dayIndex: number, itemIndex: number) {
    this.draggedSchedule = { dayIndex, itemIndex };
  }

  onScheduleDragOver(event: DragEvent) {
    if (this.draggedSchedule) {
      event.preventDefault();
    }
  }

  onScheduleDrop(targetDayIndex: number, targetItemIndex: number, event: DragEvent) {
    event.preventDefault();
    if (!this.draggedSchedule) return;
    const { dayIndex: fromDay, itemIndex: fromIndex } = this.draggedSchedule;
    this.draggedSchedule = null;
    if (fromDay === targetDayIndex && fromIndex === targetItemIndex) return;

    const days = this.itinerary();
    const [moved] = days[fromDay].schedule.splice(fromIndex, 1);
    if (!moved) return;
    days[targetDayIndex].schedule.splice(targetItemIndex, 0, moved);
    this.itinerary.set([...days]);
  }

  movePlace(dayIndex: number, placeIndex: number, delta: -1 | 1) {
    const days = this.itinerary();
    const list = days[dayIndex]?.places;
    if (!list) return;
    const targetIndex = placeIndex + delta;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const [moved] = list.splice(placeIndex, 1);
    list.splice(targetIndex, 0, moved);
    this.itinerary.set([...days]);
  }

  movePlaceToDay(fromDayIndex: number, placeIndex: number, toDayIndex: number) {
    if (fromDayIndex === toDayIndex) return;
    const days = this.itinerary();
    if (!days[fromDayIndex] || !days[toDayIndex]) return;
    const [moved] = days[fromDayIndex].places.splice(placeIndex, 1);
    if (!moved) return;
    days[toDayIndex].placesExpanded = true;
    days[toDayIndex].places.push(moved);
    this.itinerary.set([...days]);
  }

  onPlaceDragStart(dayIndex: number, placeIndex: number) {
    this.draggedPlace = { dayIndex, placeIndex };
  }

  onPlaceDragOver(event: DragEvent) {
    if (this.draggedPlace) {
      event.preventDefault();
    }
  }

  onPlaceDrop(targetDayIndex: number, targetPlaceIndex: number, event: DragEvent) {
    event.preventDefault();
    if (!this.draggedPlace) return;
    const { dayIndex: fromDay, placeIndex: fromIndex } = this.draggedPlace;
    this.draggedPlace = null;
    if (fromDay === targetDayIndex && fromIndex === targetPlaceIndex) return;

    const days = this.itinerary();
    const [moved] = days[fromDay].places.splice(fromIndex, 1);
    if (!moved) return;
    days[targetDayIndex].places.splice(targetPlaceIndex, 0, moved);
    this.itinerary.set([...days]);
  }

  // ---- Bookings & Reservations ----
  startAddBooking() {
    this.bookingsExpanded.set(true);
    this.scanFeedback.set(null);
    this.scanError.set(null);
    this.bookingForm = {
      type: 'flight',
      title: '',
      confirmationCode: '',
      startDateTime: '',
      endDateTime: '',
      location: '',
      notes: '',
      link: '',
    };
    this.editingBookingId.set('new');
  }

  async onBookingDocumentSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.bookingsExpanded.set(true);
    if (!this.editingBookingId()) {
      this.startAddBooking();
    }

    this.scanningBooking.set(true);
    this.scanStatus.set('Preparing scan…');
    this.scanFeedback.set(null);
    this.scanError.set(null);

    try {
      const parsed = await this.bookingParser.scanFile(file, status => this.scanStatus.set(status));
      this.bookingForm = {
        type: parsed.type,
        title: parsed.title || this.bookingForm.title,
        confirmationCode: parsed.confirmationCode ?? this.bookingForm.confirmationCode,
        startDateTime: parsed.startDateTime ?? this.bookingForm.startDateTime,
        endDateTime: parsed.endDateTime ?? this.bookingForm.endDateTime,
        location: parsed.location ?? this.bookingForm.location,
        notes: parsed.notes ?? this.bookingForm.notes,
        link: parsed.link ?? this.bookingForm.link,
      };

      if (parsed.detectedFields.length > 0) {
        this.scanFeedback.set(`Auto-filled from "${file.name}": ${parsed.detectedFields.join(', ')}. Review and save below.`);
      } else {
        this.scanFeedback.set(`Scanned "${file.name}", but couldn't match standard booking fields. You can fill them in manually below.`);
      }
    } catch (error) {
      console.error('Booking document scan failed:', error);
      this.scanError.set('Could not scan that file. Try a clearer PDF, screenshot, or text confirmation.');
    } finally {
      this.scanningBooking.set(false);
      this.scanStatus.set('');
    }
  }

  startEditBooking(booking: Booking) {
    this.bookingsExpanded.set(true);
    this.bookingForm = {
      type: booking.type,
      title: booking.title,
      confirmationCode: booking.confirmationCode ?? '',
      startDateTime: booking.startDateTime ?? '',
      endDateTime: booking.endDateTime ?? '',
      location: booking.location ?? '',
      notes: booking.notes ?? '',
      link: booking.link ?? '',
    };
    this.editingBookingId.set(booking.id);
  }

  saveBooking() {
    const title = this.bookingForm.title.trim();
    if (!title) return;

    const payload = {
      type: this.bookingForm.type,
      title,
      confirmationCode: this.bookingForm.confirmationCode.trim() || undefined,
      startDateTime: this.bookingForm.startDateTime.trim() || undefined,
      endDateTime: this.bookingForm.endDateTime.trim() || undefined,
      location: this.bookingForm.location.trim() || undefined,
      notes: this.bookingForm.notes.trim() || undefined,
      link: this.bookingForm.link.trim() || undefined,
    };

    const id = this.editingBookingId();
    if (id === 'new') {
      this.bookingService.add({ tripId: this.trip.id, ...payload });
    } else if (id) {
      this.bookingService.update(id, payload);
    }
    this.editingBookingId.set(null);
  }

  cancelBookingEdit() {
    this.editingBookingId.set(null);
  }

  deleteBooking(id: string) {
    this.bookingService.delete(id);
    if (this.editingBookingId() === id) {
      this.editingBookingId.set(null);
    }
  }

  copyConfirmationCode(booking: Booking) {
    if (!booking.confirmationCode) return;
    navigator.clipboard?.writeText(booking.confirmationCode).catch(() => {});
    this.copiedBookingId.set(booking.id);
    setTimeout(() => {
      if (this.copiedBookingId() === booking.id) {
        this.copiedBookingId.set(null);
      }
    }, 1500);
  }

  private async fetchTripImage() {
    try {
      this.isLoadingTripImage.set(true);
      
      // Extract country from trip title or use the title
      // For "Tokyo Trip 2027", search for "Tokyo Japan"
      const searchQuery = this.trip.title.replace(/\d+/g, '').trim(); // Remove year
      
      const photos = await this.unsplashService.searchPlacePhotos(searchQuery, 1);
      
      if (photos.length > 0) {
        const photo = photos[0];
        await this.unsplashService.trackDownload(photo.links.download_location);
        this.tripImageUrl.set(photo.urls.regular);
      }
    } catch (error) {
      console.error('Failed to fetch trip image:', error);
      // Keep default image on error
    } finally {
      this.isLoadingTripImage.set(false);
    }
  }

  async refreshTripImage() {
    // Get new random image(s) for the trip (per country for multi-country trips)
    try {
      this.isLoadingTripImage.set(true);
      const countries = this.trip.countries?.slice(0, 4) ?? [];
      if (countries.length > 1) {
        const urls = await Promise.all(
          countries.map(async c => {
            const photo = await this.unsplashService.getRandomPlacePhoto(c.name);
            if (photo) {
              await this.unsplashService.trackDownload(photo.links.download_location);
              return photo.urls.regular;
            }
            return '/assets/images/landing.png';
          })
        );
        this.tripImageUrls.set(urls);
        this.tripImageUrl.set(urls[0]);
      } else {
        const searchQuery = countries[0]?.name ?? this.trip.title.replace(/\d+/g, '').trim();
        const photo = await this.unsplashService.getRandomPlacePhoto(searchQuery);
        if (photo) {
          await this.unsplashService.trackDownload(photo.links.download_location);
          this.tripImageUrl.set(photo.urls.regular);
          this.tripImageUrls.set([photo.urls.regular]);
        }
      }
    } catch (error) {
      console.error('Failed to refresh trip image:', error);
    } finally {
      this.isLoadingTripImage.set(false);
    }
  }

  toggleImageOptions() {
    this.showImageEditor.set(!this.showImageEditor());
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      
      // Validate file type
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file');
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        alert('Image size must be less than 5MB');
        return;
      }

      // Read and display the image
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        this.tripImageUrl.set(result);
        this.tripImageUrls.set([result]);
        this.showImageEditor.set(false);
      };
      reader.readAsDataURL(file);
    }
  }

  applyCustomUrl() {
    const url = this.customImageUrl().trim();
    if (url) {
      // Basic URL validation
      try {
        new URL(url);
        this.tripImageUrl.set(url);
        this.tripImageUrls.set([url]);
        this.customImageUrl.set('');
        this.showImageEditor.set(false);
      } catch {
        alert('Please enter a valid URL');
      }
    }
  }

  cancelImageEdit() {
    this.customImageUrl.set('');
    this.showImageEditor.set(false);
  }

  toggleSection(dayIndex: number, section: 'schedule' | 'places' | 'notes') {
    const days = this.itinerary();
    const day = days[dayIndex];
    
    if (section === 'schedule') {
      day.scheduleExpanded = !day.scheduleExpanded;
    } else if (section === 'places') {
      day.placesExpanded = !day.placesExpanded;
    } else if (section === 'notes') {
      day.notesExpanded = !day.notesExpanded;
    }
    
    this.itinerary.set([...days]);
  }

  async onSearchInput(query: string) {
    this.searchQuery.set(query);
    
    if (!query.trim()) {
      this.showSearchResults.set(false);
      this.searchResults.set([]);
      return;
    }

    if (query.length < 3) {
      return; // Wait for at least 3 characters
    }

    // Push to subject - will be debounced
    this.searchSubject.next(query);
  }

  private async performSearch(query: string) {
    try {
      this.isSearching.set(true);
      this.searchError.set(null);
      
      const results = await this.nominatimService.searchPlaces(query);
      
      this.searchResults.set(results);
      this.showSearchResults.set(true);
    } catch (error) {
      console.error('Place search error:', error);
      this.searchError.set('Search failed. Please wait a moment and try again.');
    } finally {
      this.isSearching.set(false);
    }
  }

  selectPlace(placeResult: PlaceResult, dayIndex: number) {
    try {
      // Fetch photo from Unsplash
      this.fetchPlacePhoto(placeResult).then(imageUrl => {
        // Convert to Place format (preserve coordinates for Maps & Day Map View)
        const newPlace: Place = {
          id: placeResult.id,
          name: placeResult.name,
          address: placeResult.address,
          hours: 'Hours not available', // OpenStreetMap doesn't always have opening hours
          imageUrl: imageUrl,
          lat: placeResult.location?.lat,
          lng: placeResult.location?.lng
        };

        // Add to itinerary
        const days = this.itinerary();
        days[dayIndex].places.push(newPlace);
        this.itinerary.set([...days]);
        if (Object.keys(this.weatherByDate()).length === 0) {
          this.loadWeather();
        }
      });

      // Clear search
      this.searchQuery.set('');
      this.searchResults.set([]);
      this.showSearchResults.set(false);
    } catch (error) {
      console.error('Failed to add place:', error);
      this.searchError.set('Failed to add place. Please try again.');
    }
  }

  private async fetchPlacePhoto(place: PlaceResult): Promise<string> {
    try {
      // Search for photo using place name
      const photos = await this.unsplashService.searchPlacePhotos(place.name, 1);
      
      if (photos.length > 0) {
        const photo = photos[0];
        // Track download as required by Unsplash
        await this.unsplashService.trackDownload(photo.links.download_location);
        return photo.urls.regular; // Use 'regular' size for good quality
      }
    } catch (error) {
      console.error('Failed to fetch photo:', error);
    }
    
    // Fall back to the trip title card's current image when no photo is found
    return '';
  }

  getPlaceImage(place: Place): string {
    if (!place.imageUrl || place.imageUrl === '/assets/mock/uenozoo.png') {
      return this.tripImageUrl();
    }
    return place.imageUrl;
  }

  startAddPlace(dayIndex: number) {
    const days = this.itinerary();
    const place: Place = {
      id: `manual_${Date.now()}`,
      name: '',
      address: '',
      hours: 'Hours not available',
      imageUrl: ''
    };
    days[dayIndex].placesExpanded = true;
    days[dayIndex].places.push(place);
    this.itinerary.set([...days]);
    this.newPlaceId = place.id;
    this.placeForm = { name: '', address: '', open: '', close: '' };
    this.editingPlaceId.set(place.id);
  }

  startEditPlace(place: Place) {
    this.newPlaceId = null;
    const [open = '', close = ''] = place.hours.split(' - ');
    this.placeForm = {
      name: place.name,
      address: place.address,
      open: this.parseTime(open) ? open.trim() : '',
      close: this.parseTime(close) ? close.trim() : ''
    };
    this.editingPlaceId.set(place.id);
  }

  async savePlace(dayIndex: number) {
    const name = this.placeForm.name.trim();
    const id = this.editingPlaceId();
    if (!name || !id) return;
    const days = this.itinerary();
    const place = days[dayIndex].places.find(p => p.id === id);
    if (!place) return;
    const isNew = this.newPlaceId === id;
    place.name = name;
    place.address = this.placeForm.address.trim();
    place.hours = this.placeForm.open && this.placeForm.close
      ? `${this.placeForm.open} - ${this.placeForm.close}`
      : 'Hours not available';
    this.itinerary.set([...days]);
    this.editingPlaceId.set(null);
    this.newPlaceId = null;
    if (isNew) {
      // Try to fetch a photo for manually added places
      const imageUrl = await this.fetchPlacePhoto({ name } as PlaceResult);
      place.imageUrl = imageUrl;
      this.itinerary.set([...this.itinerary()]);
    }
  }

  cancelPlaceEdit(dayIndex: number) {
    const id = this.editingPlaceId();
    if (id && this.newPlaceId === id) {
      const days = this.itinerary();
      days[dayIndex].places = days[dayIndex].places.filter(p => p.id !== id);
      this.itinerary.set([...days]);
    }
    this.newPlaceId = null;
    this.editingPlaceId.set(null);
  }

  removePlace(dayIndex: number, placeIndex: number) {
    const days = this.itinerary();
    days[dayIndex].places.splice(placeIndex, 1);
    this.itinerary.set([...days]);
  }

  addScheduleItem(dayIndex: number) {
    this.newScheduleItem.set({
      id: `temp_${Date.now()}`,
      startTime: '',
      endTime: '',
      title: '',
      subtitle: '',
      color: '#84C49B' // Default sage pastel color
    });
  }

  saveScheduleItem(dayIndex: number) {
    const item = this.newScheduleItem();
    const editing = this.editingScheduleItem();
    
    if (!item || !item.title || !item.startTime) {
      alert('Please fill in title and start time');
      return;
    }

    const days = this.itinerary();
    
    if (editing !== null) {
      // Update existing item
      days[editing.dayIndex].schedule[editing.itemIndex] = item as ScheduleItem;
      this.editingScheduleItem.set(null);
    } else {
      // Add new item
      const newItem: ScheduleItem = {
        id: `schedule_${Date.now()}`,
        startTime: item.startTime!,
        endTime: item.endTime || undefined,
        title: item.title!,
        subtitle: item.subtitle || undefined,
        color: item.color || '#84C49B'
      };
      days[dayIndex].schedule.push(newItem);
    }
    
    this.itinerary.set([...days]);
    this.newScheduleItem.set(null);
  }

  editScheduleItem(dayIndex: number, itemIndex: number) {
    const days = this.itinerary();
    const item = days[dayIndex].schedule[itemIndex];
    
    this.newScheduleItem.set({ ...item });
    this.editingScheduleItem.set({ dayIndex, itemIndex });
  }

  deleteScheduleItem(dayIndex: number, itemIndex: number) {
    const days = this.itinerary();
    days[dayIndex].schedule.splice(itemIndex, 1);
    this.itinerary.set([...days]);
  }

  cancelScheduleEdit() {
    this.newScheduleItem.set(null);
    this.editingScheduleItem.set(null);
  }

  updateScheduleField(field: keyof ScheduleItem, value: string) {
    const current = this.newScheduleItem();
    if (current) {
      this.newScheduleItem.set({ ...current, [field]: value });
    }
  }

  // ---- Time picker helpers ----
  parseTime(value: string | undefined): { h: string; m: string; p: string } | null {
    const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((value ?? '').trim());
    if (!match) return null;
    return { h: String(parseInt(match[1], 10)), m: match[2], p: match[3].toUpperCase() };
  }

  getTime(target: string): string {
    switch (target) {
      case 'startTime': return this.newScheduleItem()?.startTime ?? '';
      case 'endTime': return this.newScheduleItem()?.endTime ?? '';
      case 'open': return this.placeForm.open;
      default: return this.placeForm.close;
    }
  }

  timePart(target: string, part: 'h' | 'm' | 'p'): string {
    return this.parseTime(this.getTime(target))?.[part] ?? '';
  }

  setTimePart(target: string, part: 'h' | 'm' | 'p', value: string) {
    const t = this.parseTime(this.getTime(target)) ?? { h: '9', m: '00', p: 'AM' };
    t[part] = value;
    this.setTime(target, `${t.h}:${t.m} ${t.p}`);
  }

  setTime(target: string, value: string) {
    if (target === 'startTime' || target === 'endTime') {
      this.updateScheduleField(target, value);
    } else if (target === 'open') {
      this.placeForm.open = value;
    } else {
      this.placeForm.close = value;
    }
  }

  // ---- Sticky notes ----
  addNote(dayIndex: number) {
    const days = this.itinerary();
    const day = days[dayIndex];
    day.notesExpanded = true;
    const note: StickyNote = {
      id: `note_${Date.now()}`,
      text: '',
      color: this.noteColors[day.notes.length % this.noteColors.length]
    };
    day.notes.push(note);
    this.itinerary.set([...days]);
    this.startNoteEdit(note.id);
  }

  startNoteEdit(noteId: string) {
    this.editingNoteId.set(noteId);
    setTimeout(() => document.getElementById('note-' + noteId)?.focus());
  }

  finishNote(dayIndex: number, note: StickyNote) {
    if (this.editingNoteId() === note.id) this.editingNoteId.set(null);
    if (!note.text.trim() && !note.imageUrl) {
      const days = this.itinerary();
      days[dayIndex].notes = days[dayIndex].notes.filter(n => n.id !== note.id);
      this.itinerary.set([...days]);
    }
  }

  async onNoteImageSelected(event: Event, dayIndex: number) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    await this.addImageNote(dayIndex, file);
  }

  async onNotesPaste(event: ClipboardEvent, dayIndex: number, targetNote?: StickyNote) {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (!file) continue;
        event.preventDefault();
        event.stopPropagation();
        await this.addImageNote(dayIndex, file, targetNote);
        return;
      }
    }
  }

  private async addImageNote(dayIndex: number, file: File, targetNote?: StickyNote) {
    try {
      const dataUrl = await this.compressImage(file);
      const days = this.itinerary();
      const day = days[dayIndex];
      day.notesExpanded = true;

      if (targetNote && !targetNote.text.trim()) {
        targetNote.imageUrl = dataUrl;
        this.editingNoteId.set(null);
      } else {
        day.notes.push({
          id: `note_${Date.now()}`,
          text: '',
          color: this.noteColors[day.notes.length % this.noteColors.length],
          imageUrl: dataUrl
        });
      }
      this.itinerary.set([...days]);
    } catch (error) {
      console.error('Failed to add image note:', error);
    }
  }

  /** Resize and compress uploaded/pasted images so they fit comfortably in localStorage. */
  private compressImage(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image'));
        img.onload = () => {
          const maxSide = 1200;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(reader.result as string);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    if (this.previewImageUrl()) {
      this.previewImageUrl.set(null);
    }
  }

  openImagePreview(url: string) {
    if (this.justResized || this.resizingNoteId()) return;
    this.previewImageUrl.set(url);
  }

  startImageResize(event: PointerEvent, dayIndex: number, note: StickyNote) {
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget as HTMLElement;
    const card = handle.closest('.image-note-card') as HTMLElement | null;
    if (!card) return;

    this.justResized = true;
    this.resizingNoteId.set(note.id);

    const startX = event.clientX;
    const startWidth = card.getBoundingClientRect().width;
    const maxWidth = card.parentElement?.getBoundingClientRect().width ?? 1000;
    let currentWidth = Math.round(startWidth);

    const onMove = (moveEvent: PointerEvent) => {
      currentWidth = Math.round(Math.max(120, Math.min(maxWidth, startWidth + (moveEvent.clientX - startX))));
      // Update DOM directly for instant 60fps visual feedback during drag
      card.style.width = `${currentWidth}px`;
      note.width = currentWidth;
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      this.resizingNoteId.set(null);
      const days = this.itinerary();
      if (days[dayIndex]) {
        this.itinerary.set([...days]);
      }
      // Keep the flag briefly so the trailing click event on the card doesn't open the lightbox
      setTimeout(() => { this.justResized = false; }, 100);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  deleteNote(dayIndex: number, noteId: string) {
    const days = this.itinerary();
    days[dayIndex].notes = days[dayIndex].notes.filter(n => n.id !== noteId);
    this.itinerary.set([...days]);
  }

  noteRotation(index: number): string {
    return ['-1.5deg', '1deg', '-0.5deg', '1.5deg'][index % 4];
  }

  // ---- Trip details editing ----
  startEditTrip() {
    this.tripEditError.set(null);
    this.tripForm = {
      title: this.trip.title,
      startDate: this.tripService.toIso(this.trip.startDate),
      endDate: this.tripService.toIso(this.trip.endDate)
    };
    this.editingTrip.set(true);
  }

  cancelTripEdit() {
    this.editingTrip.set(false);
    this.tripEditError.set(null);
  }

  saveTripEdit() {
    const title = this.tripForm.title.trim();
    const { startDate, endDate } = this.tripForm;
    if (!title) {
      this.tripEditError.set('Please enter a trip title.');
      return;
    }
    if (!startDate || !endDate) {
      this.tripEditError.set('Please choose both a start and end date.');
      return;
    }
    if (endDate < startDate) {
      this.tripEditError.set('End date cannot be before start date.');
      return;
    }

    const datesChanged =
      startDate !== this.tripService.toIso(this.trip.startDate) ||
      endDate !== this.tripService.toIso(this.trip.endDate);

    const updated = this.tripService.update(this.trip.id, { title, startDate, endDate });
    const nextTrip: Trip = updated ?? {
      ...this.trip,
      title,
      startDate: this.tripService.formatLong(this.tripService.parseIso(startDate)),
      endDate: this.tripService.formatLong(this.tripService.parseIso(endDate))
    };

    if (datesChanged) {
      const existing = this.itinerary();
      const generated = this.tripService.daysFromRange(
        this.tripService.parseIso(startDate),
        this.tripService.parseIso(endDate)
      ) as unknown as DayItinerary[];

      const byMonthDay = new Map(existing.map(d => [`${d.month}-${d.day}`, d]));
      const anyDateOverlap = generated.some(g => byMonthDay.has(`${g.month}-${g.day}`));

      const merged = generated.map((g, idx) => {
        const match = anyDateOverlap ? byMonthDay.get(`${g.month}-${g.day}`) : existing[idx];
        return match
          ? {
              ...g,
              title: match.title,
              schedule: match.schedule,
              places: match.places,
              notes: match.notes
            }
          : g;
      });
      this.itinerary.set(merged);
    }

    this.trip = nextTrip;
    this.tripUpdated.emit(nextTrip);
    this.editingTrip.set(false);
    this.tripEditError.set(null);
  }

  // ---- Day title editing ----
  startEditDayTitle(dayIndex: number) {
    this.dayTitleDraft = this.itinerary()[dayIndex]?.title ?? '';
    this.editingDayIndex.set(dayIndex);
    setTimeout(() => document.getElementById('day-title-' + dayIndex)?.focus());
  }

  saveDayTitle(dayIndex: number) {
    if (this.editingDayIndex() !== dayIndex) return;
    const title = this.dayTitleDraft.trim();
    if (title) {
      const days = this.itinerary();
      days[dayIndex].title = title;
      this.itinerary.set([...days]);
    }
    this.editingDayIndex.set(null);
  }

  cancelDayTitleEdit() {
    this.editingDayIndex.set(null);
  }

  onExport() {
    window.print();
  }
}
