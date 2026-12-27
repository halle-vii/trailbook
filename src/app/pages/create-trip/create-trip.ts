import { Component, EventEmitter, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TripService } from '../../core/services/trip.service';
import { BudgetService } from '../../core/services/budget.service';
import { CurrencyService } from '../../core/services/currency.service';
import { StorageService } from '../../core/services/storage.service';
import { UnsplashService } from '../../core/services/unsplash.service';

interface Country {
  name: string;
  code: string;
  flag: string;
}

@Component({
  selector: 'app-create-trip',
  imports: [CommonModule, FormsModule],
  templateUrl: './create-trip.html',
  styleUrl: './create-trip.css',
})
export class CreateTrip {
  /** Emitted when the user cancels, so the parent can show the trip list again */
  @Output() cancelled = new EventEmitter<void>();

  constructor(
    private tripService: TripService,
    private budgetService: BudgetService,
    private currencyService: CurrencyService,
    private storage: StorageService,
    private unsplash: UnsplashService,
    private router: Router
  ) {}

  title = signal('');
  startDate = signal('');
  endDate = signal('');
  readonly maxCountries = 4;
  selectedCountries = signal<Country[]>([]);
  countrySearch = signal('');
  isDropdownOpen = signal(false);
  budgetText = '';
  budgetAmount: number | null = null;
  budgetCurrency = 'PHP';
  error = signal<string | null>(null);
  creating = signal(false);

  countries: Country[] = [
    { name: 'Afghanistan', code: 'AF', flag: '🇦🇫' },
    { name: 'Albania', code: 'AL', flag: '🇦🇱' },
    { name: 'Algeria', code: 'DZ', flag: '🇩🇿' },
    { name: 'Andorra', code: 'AD', flag: '🇦🇩' },
    { name: 'Angola', code: 'AO', flag: '🇦🇴' },
    { name: 'Argentina', code: 'AR', flag: '🇦🇷' },
    { name: 'Armenia', code: 'AM', flag: '🇦🇲' },
    { name: 'Australia', code: 'AU', flag: '🇦🇺' },
    { name: 'Austria', code: 'AT', flag: '🇦🇹' },
    { name: 'Azerbaijan', code: 'AZ', flag: '🇦🇿' },
    { name: 'Bahamas', code: 'BS', flag: '🇧🇸' },
    { name: 'Bahrain', code: 'BH', flag: '🇧🇭' },
    { name: 'Bangladesh', code: 'BD', flag: '🇧🇩' },
    { name: 'Barbados', code: 'BB', flag: '🇧🇧' },
    { name: 'Belarus', code: 'BY', flag: '🇧🇾' },
    { name: 'Belgium', code: 'BE', flag: '🇧🇪' },
    { name: 'Belize', code: 'BZ', flag: '🇧🇿' },
    { name: 'Benin', code: 'BJ', flag: '🇧🇯' },
    { name: 'Bhutan', code: 'BT', flag: '🇧🇹' },
    { name: 'Bolivia', code: 'BO', flag: '🇧🇴' },
    { name: 'Bosnia and Herzegovina', code: 'BA', flag: '🇧🇦' },
    { name: 'Botswana', code: 'BW', flag: '🇧🇼' },
    { name: 'Brazil', code: 'BR', flag: '🇧🇷' },
    { name: 'Brunei', code: 'BN', flag: '🇧🇳' },
    { name: 'Bulgaria', code: 'BG', flag: '🇧🇬' },
    { name: 'Burkina Faso', code: 'BF', flag: '🇧🇫' },
    { name: 'Burundi', code: 'BI', flag: '🇧🇮' },
    { name: 'Cambodia', code: 'KH', flag: '🇰🇭' },
    { name: 'Cameroon', code: 'CM', flag: '🇨🇲' },
    { name: 'Canada', code: 'CA', flag: '🇨🇦' },
    { name: 'Cape Verde', code: 'CV', flag: '🇨🇻' },
    { name: 'Central African Republic', code: 'CF', flag: '🇨🇫' },
    { name: 'Chad', code: 'TD', flag: '🇹🇩' },
    { name: 'Chile', code: 'CL', flag: '🇨🇱' },
    { name: 'China', code: 'CN', flag: '🇨🇳' },
    { name: 'Colombia', code: 'CO', flag: '🇨🇴' },
    { name: 'Comoros', code: 'KM', flag: '🇰🇲' },
    { name: 'Congo', code: 'CG', flag: '🇨🇬' },
    { name: 'Costa Rica', code: 'CR', flag: '🇨🇷' },
    { name: 'Croatia', code: 'HR', flag: '🇭🇷' },
    { name: 'Cuba', code: 'CU', flag: '🇨🇺' },
    { name: 'Cyprus', code: 'CY', flag: '🇨🇾' },
    { name: 'Czech Republic', code: 'CZ', flag: '🇨🇿' },
    { name: 'Denmark', code: 'DK', flag: '🇩🇰' },
    { name: 'Djibouti', code: 'DJ', flag: '🇩🇯' },
    { name: 'Dominica', code: 'DM', flag: '🇩🇲' },
    { name: 'Dominican Republic', code: 'DO', flag: '🇩🇴' },
    { name: 'Ecuador', code: 'EC', flag: '🇪🇨' },
    { name: 'Egypt', code: 'EG', flag: '🇪🇬' },
    { name: 'El Salvador', code: 'SV', flag: '🇸🇻' },
    { name: 'Equatorial Guinea', code: 'GQ', flag: '🇬🇶' },
    { name: 'Eritrea', code: 'ER', flag: '🇪🇷' },
    { name: 'Estonia', code: 'EE', flag: '🇪🇪' },
    { name: 'Ethiopia', code: 'ET', flag: '🇪🇹' },
    { name: 'Fiji', code: 'FJ', flag: '🇫🇯' },
    { name: 'Finland', code: 'FI', flag: '🇫🇮' },
    { name: 'France', code: 'FR', flag: '🇫🇷' },
    { name: 'Gabon', code: 'GA', flag: '🇬🇦' },
    { name: 'Gambia', code: 'GM', flag: '🇬🇲' },
    { name: 'Georgia', code: 'GE', flag: '🇬🇪' },
    { name: 'Germany', code: 'DE', flag: '🇩🇪' },
    { name: 'Ghana', code: 'GH', flag: '🇬🇭' },
    { name: 'Greece', code: 'GR', flag: '🇬🇷' },
    { name: 'Grenada', code: 'GD', flag: '🇬🇩' },
    { name: 'Guatemala', code: 'GT', flag: '🇬🇹' },
    { name: 'Guinea', code: 'GN', flag: '🇬🇳' },
    { name: 'Guinea-Bissau', code: 'GW', flag: '🇬🇼' },
    { name: 'Guyana', code: 'GY', flag: '🇬🇾' },
    { name: 'Haiti', code: 'HT', flag: '🇭🇹' },
    { name: 'Honduras', code: 'HN', flag: '🇭🇳' },
    { name: 'Hungary', code: 'HU', flag: '🇭🇺' },
    { name: 'Iceland', code: 'IS', flag: '🇮🇸' },
    { name: 'India', code: 'IN', flag: '🇮🇳' },
    { name: 'Indonesia', code: 'ID', flag: '🇮🇩' },
    { name: 'Iran', code: 'IR', flag: '🇮🇷' },
    { name: 'Iraq', code: 'IQ', flag: '🇮🇶' },
    { name: 'Ireland', code: 'IE', flag: '🇮🇪' },
    { name: 'Israel', code: 'IL', flag: '🇮🇱' },
    { name: 'Italy', code: 'IT', flag: '🇮🇹' },
    { name: 'Jamaica', code: 'JM', flag: '🇯🇲' },
    { name: 'Japan', code: 'JP', flag: '🇯🇵' },
    { name: 'Jordan', code: 'JO', flag: '🇯🇴' },
    { name: 'Kazakhstan', code: 'KZ', flag: '🇰🇿' },
    { name: 'Kenya', code: 'KE', flag: '🇰🇪' },
    { name: 'Kiribati', code: 'KI', flag: '🇰🇮' },
    { name: 'Kuwait', code: 'KW', flag: '🇰🇼' },
    { name: 'Kyrgyzstan', code: 'KG', flag: '🇰🇬' },
    { name: 'Laos', code: 'LA', flag: '🇱🇦' },
    { name: 'Latvia', code: 'LV', flag: '🇱🇻' },
    { name: 'Lebanon', code: 'LB', flag: '🇱🇧' },
    { name: 'Lesotho', code: 'LS', flag: '🇱🇸' },
    { name: 'Liberia', code: 'LR', flag: '🇱🇷' },
    { name: 'Libya', code: 'LY', flag: '🇱🇾' },
    { name: 'Liechtenstein', code: 'LI', flag: '🇱🇮' },
    { name: 'Lithuania', code: 'LT', flag: '🇱🇹' },
    { name: 'Luxembourg', code: 'LU', flag: '🇱🇺' },
    { name: 'Madagascar', code: 'MG', flag: '🇲🇬' },
    { name: 'Malawi', code: 'MW', flag: '🇲🇼' },
    { name: 'Malaysia', code: 'MY', flag: '🇲🇾' },
    { name: 'Maldives', code: 'MV', flag: '🇲🇻' },
    { name: 'Mali', code: 'ML', flag: '🇲🇱' },
    { name: 'Malta', code: 'MT', flag: '🇲🇹' },
    { name: 'Marshall Islands', code: 'MH', flag: '🇲🇭' },
    { name: 'Mauritania', code: 'MR', flag: '🇲🇷' },
    { name: 'Mauritius', code: 'MU', flag: '🇲🇺' },
    { name: 'Mexico', code: 'MX', flag: '🇲🇽' },
    { name: 'Micronesia', code: 'FM', flag: '🇫🇲' },
    { name: 'Moldova', code: 'MD', flag: '🇲🇩' },
    { name: 'Monaco', code: 'MC', flag: '🇲🇨' },
    { name: 'Mongolia', code: 'MN', flag: '🇲🇳' },
    { name: 'Montenegro', code: 'ME', flag: '🇲🇪' },
    { name: 'Morocco', code: 'MA', flag: '🇲🇦' },
    { name: 'Mozambique', code: 'MZ', flag: '🇲🇿' },
    { name: 'Myanmar', code: 'MM', flag: '🇲🇲' },
    { name: 'Namibia', code: 'NA', flag: '🇳🇦' },
    { name: 'Nauru', code: 'NR', flag: '🇳🇷' },
    { name: 'Nepal', code: 'NP', flag: '🇳🇵' },
    { name: 'Netherlands', code: 'NL', flag: '🇳🇱' },
    { name: 'New Zealand', code: 'NZ', flag: '🇳🇿' },
    { name: 'Nicaragua', code: 'NI', flag: '🇳🇮' },
    { name: 'Niger', code: 'NE', flag: '🇳🇪' },
    { name: 'Nigeria', code: 'NG', flag: '🇳🇬' },
    { name: 'North Korea', code: 'KP', flag: '🇰🇵' },
    { name: 'North Macedonia', code: 'MK', flag: '🇲🇰' },
    { name: 'Norway', code: 'NO', flag: '🇳🇴' },
    { name: 'Oman', code: 'OM', flag: '🇴🇲' },
    { name: 'Pakistan', code: 'PK', flag: '🇵🇰' },
    { name: 'Palau', code: 'PW', flag: '🇵🇼' },
    { name: 'Palestine', code: 'PS', flag: '🇵🇸' },
    { name: 'Panama', code: 'PA', flag: '🇵🇦' },
    { name: 'Papua New Guinea', code: 'PG', flag: '🇵🇬' },
    { name: 'Paraguay', code: 'PY', flag: '🇵🇾' },
    { name: 'Peru', code: 'PE', flag: '🇵🇪' },
    { name: 'Philippines', code: 'PH', flag: '🇵🇭' },
    { name: 'Poland', code: 'PL', flag: '🇵🇱' },
    { name: 'Portugal', code: 'PT', flag: '🇵🇹' },
    { name: 'Qatar', code: 'QA', flag: '🇶🇦' },
    { name: 'Romania', code: 'RO', flag: '🇷🇴' },
    { name: 'Russia', code: 'RU', flag: '🇷🇺' },
    { name: 'Rwanda', code: 'RW', flag: '🇷🇼' },
    { name: 'Saint Kitts and Nevis', code: 'KN', flag: '🇰🇳' },
    { name: 'Saint Lucia', code: 'LC', flag: '🇱🇨' },
    { name: 'Saint Vincent and the Grenadines', code: 'VC', flag: '🇻🇨' },
    { name: 'Samoa', code: 'WS', flag: '🇼🇸' },
    { name: 'San Marino', code: 'SM', flag: '🇸🇲' },
    { name: 'Sao Tome and Principe', code: 'ST', flag: '🇸🇹' },
    { name: 'Saudi Arabia', code: 'SA', flag: '🇸🇦' },
    { name: 'Senegal', code: 'SN', flag: '🇸🇳' },
    { name: 'Serbia', code: 'RS', flag: '🇷🇸' },
    { name: 'Seychelles', code: 'SC', flag: '🇸🇨' },
    { name: 'Sierra Leone', code: 'SL', flag: '🇸🇱' },
    { name: 'Singapore', code: 'SG', flag: '🇸🇬' },
    { name: 'Slovakia', code: 'SK', flag: '🇸🇰' },
    { name: 'Slovenia', code: 'SI', flag: '🇸🇮' },
    { name: 'Solomon Islands', code: 'SB', flag: '🇸🇧' },
    { name: 'Somalia', code: 'SO', flag: '🇸🇴' },
    { name: 'South Africa', code: 'ZA', flag: '🇿🇦' },
    { name: 'South Korea', code: 'KR', flag: '🇰🇷' },
    { name: 'South Sudan', code: 'SS', flag: '🇸🇸' },
    { name: 'Spain', code: 'ES', flag: '🇪🇸' },
    { name: 'Sri Lanka', code: 'LK', flag: '🇱🇰' },
    { name: 'Sudan', code: 'SD', flag: '🇸🇩' },
    { name: 'Suriname', code: 'SR', flag: '🇸🇷' },
    { name: 'Sweden', code: 'SE', flag: '🇸🇪' },
    { name: 'Switzerland', code: 'CH', flag: '🇨🇭' },
    { name: 'Syria', code: 'SY', flag: '🇸🇾' },
    { name: 'Taiwan', code: 'TW', flag: '🇹🇼' },
    { name: 'Tajikistan', code: 'TJ', flag: '🇹🇯' },
    { name: 'Tanzania', code: 'TZ', flag: '🇹🇿' },
    { name: 'Thailand', code: 'TH', flag: '🇹🇭' },
    { name: 'Timor-Leste', code: 'TL', flag: '🇹🇱' },
    { name: 'Togo', code: 'TG', flag: '🇹🇬' },
    { name: 'Tonga', code: 'TO', flag: '🇹🇴' },
    { name: 'Trinidad and Tobago', code: 'TT', flag: '🇹🇹' },
    { name: 'Tunisia', code: 'TN', flag: '🇹🇳' },
    { name: 'Turkey', code: 'TR', flag: '🇹🇷' },
    { name: 'Turkmenistan', code: 'TM', flag: '🇹🇲' },
    { name: 'Tuvalu', code: 'TV', flag: '🇹🇻' },
    { name: 'Uganda', code: 'UG', flag: '🇺🇬' },
    { name: 'Ukraine', code: 'UA', flag: '🇺🇦' },
    { name: 'United Arab Emirates', code: 'AE', flag: '🇦🇪' },
    { name: 'United Kingdom', code: 'GB', flag: '🇬🇧' },
    { name: 'United States', code: 'US', flag: '🇺🇸' },
    { name: 'Uruguay', code: 'UY', flag: '🇺🇾' },
    { name: 'Uzbekistan', code: 'UZ', flag: '🇺🇿' },
    { name: 'Vanuatu', code: 'VU', flag: '🇻🇺' },
    { name: 'Vatican City', code: 'VA', flag: '🇻🇦' },
    { name: 'Venezuela', code: 'VE', flag: '🇻🇪' },
    { name: 'Vietnam', code: 'VN', flag: '🇻🇳' },
    { name: 'Yemen', code: 'YE', flag: '🇾🇪' },
    { name: 'Zambia', code: 'ZM', flag: '🇿🇲' },
    { name: 'Zimbabwe', code: 'ZW', flag: '🇿🇼' },
  ];

  get filteredCountries(): Country[] {
    const q = this.countrySearch().trim().toLowerCase();
    if (!q) return this.countries;
    return this.countries.filter(c => c.name.toLowerCase().includes(q));
  }

  toggleDropdown() {
    this.isDropdownOpen.set(!this.isDropdownOpen());
    if (!this.isDropdownOpen()) {
      this.countrySearch.set('');
    }
  }

  isCountrySelected(country: Country): boolean {
    return this.selectedCountries().some(c => c.code === country.code);
  }

  toggleCountry(country: Country) {
    const current = this.selectedCountries();
    if (current.some(c => c.code === country.code)) {
      this.selectedCountries.set(current.filter(c => c.code !== country.code));
      return;
    }
    if (current.length >= this.maxCountries) return;
    const next = [...current, country];
    this.selectedCountries.set(next);
    if (next.length >= this.maxCountries) {
      this.isDropdownOpen.set(false);
      this.countrySearch.set('');
    }
  }

  removeCountry(code: string, event?: Event) {
    event?.stopPropagation();
    this.selectedCountries.set(this.selectedCountries().filter(c => c.code !== code));
  }

  get currencies() {
    return this.currencyService.popularCurrencies;
  }

  onBudgetInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    let raw = input.value.replace(/[^\d.]/g, '');
    const dot = raw.indexOf('.');
    if (dot !== -1) {
      raw = raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '').slice(0, 2);
    }
    const [intPart, decPart] = raw.split('.');
    const formattedInt = intPart ? Number(intPart).toLocaleString('en-US') : '';
    const text = decPart !== undefined ? `${formattedInt || '0'}.${decPart}` : formattedInt;
    this.budgetText = text;
    input.value = text;
    this.budgetAmount = raw && raw !== '.' ? parseFloat(raw) : null;
  }

  private validate(): string | null {
    if (!this.title().trim()) return 'Please give your trip a title.';
    if (this.selectedCountries().length === 0) return 'Please choose at least one country.';
    if (!this.startDate() || !this.endDate()) return 'Please choose a start and end date.';
    if (this.endDate() < this.startDate()) return 'The end date cannot be before the start date.';
    if (this.budgetAmount === null) return 'Please enter an initial budget (0 is fine).';
    return null;
  }

  async createTrip() {
    const problem = this.validate();
    this.error.set(problem);
    if (problem || this.creating()) return;
    this.creating.set(true);

    const picked = this.selectedCountries().slice(0, this.maxCountries);
    const start = this.tripService.parseIso(this.startDate());
    const end = this.tripService.parseIso(this.endDate());
    const id = Date.now();

    // Fetch up to 4 cover photos (one per country) in parallel for collage thumbnails
    const imageUrls = await Promise.all(
      picked.map(async country => {
        try {
          const photos = await this.unsplash.searchPlacePhotos(country.name, 1);
          if (photos.length > 0) {
            await this.unsplash.trackDownload(photos[0].links.download_location);
            return photos[0].urls.regular;
          }
        } catch {
          /* keep fallback */
        }
        return '/assets/images/landing.png';
      })
    );

    this.tripService.add({
      id,
      title: this.title().trim(),
      flag: picked.map(c => c.flag).join(' '),
      country: picked[0].name,
      countries: picked,
      dateRange: `${this.tripService.formatLong(start)} - ${this.tripService.formatLong(end)}`,
      startDate: this.startDate(),
      endDate: this.endDate(),
      imageUrl: imageUrls[0] || '/assets/images/landing.png',
      imageUrls
    });
    this.budgetService.setBudget({
      tripId: String(id),
      totalAmount: this.budgetAmount ?? 0,
      currency: this.budgetCurrency
    });
    this.storage.set('itinerary:' + id, this.tripService.daysFromRange(start, end));

    this.router.navigate(['/itinerary', id]);
  }
}
