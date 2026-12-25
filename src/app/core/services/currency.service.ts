import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, catchError, map, tap } from 'rxjs';
import { CurrencyExchangeData, CurrencyRate } from '../models/budget.model';

interface ExchangeRateApiResponse {
  result?: string;
  base_code?: string;
  base?: string;
  conversion_rates?: Record<string, number>;
  rates?: Record<string, number>;
  time_last_update_unix?: number;
  time_last_updated?: number;
  date?: string;
}

@Injectable({
  providedIn: 'root'
})
export class CurrencyService {
  private readonly API_URL = 'https://api.exchangerate-api.com/v4/latest';
  private readonly CACHE_KEY = 'trailbook_currency_rates';
  private readonly CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

  // Popular currencies for quick access
  readonly popularCurrencies: CurrencyRate[] = [
    { code: 'USD', name: 'US Dollar', rate: 1, symbol: '$' },
    { code: 'EUR', name: 'Euro', rate: 1, symbol: '€' },
    { code: 'GBP', name: 'British Pound', rate: 1, symbol: '£' },
    { code: 'JPY', name: 'Japanese Yen', rate: 1, symbol: '¥' },
    { code: 'PHP', name: 'Philippine Peso', rate: 1, symbol: '₱' },
    { code: 'AUD', name: 'Australian Dollar', rate: 1, symbol: 'A$' },
    { code: 'CAD', name: 'Canadian Dollar', rate: 1, symbol: 'C$' },
    { code: 'CHF', name: 'Swiss Franc', rate: 1, symbol: 'CHF' },
    { code: 'CNY', name: 'Chinese Yuan', rate: 1, symbol: '¥' },
    { code: 'SGD', name: 'Singapore Dollar', rate: 1, symbol: 'S$' },
    { code: 'THB', name: 'Thai Baht', rate: 1, symbol: '฿' },
    { code: 'KRW', name: 'South Korean Won', rate: 1, symbol: '₩' },
  ];

  exchangeData = signal<CurrencyExchangeData | null>(null);

  constructor(private http: HttpClient) {
    this.loadCachedRates();
  }

  /**
   * Load cached exchange rates from localStorage
   */
  private loadCachedRates(): void {
    try {
      const cached = localStorage.getItem(this.CACHE_KEY);
      if (cached) {
        const data = JSON.parse(cached) as CurrencyExchangeData;
        data.lastUpdated = new Date(data.lastUpdated);
        
        // Check if cache is still valid
        const now = new Date().getTime();
        const cacheAge = now - data.lastUpdated.getTime();
        
        if (cacheAge < this.CACHE_DURATION) {
          console.log('Loading cached exchange rates');
          this.exchangeData.set(data);
        } else {
          console.log('Cache expired, will fetch fresh rates');
          // Cache expired, remove it
          localStorage.removeItem(this.CACHE_KEY);
        }
      } else {
        console.log('No cached rates found');
      }
    } catch (error) {
      console.error('Error loading cached rates:', error);
    }
  }

  /**
   * Fetch exchange rates from API
   */
  fetchExchangeRates(baseCurrency: string = 'PHP'): Observable<CurrencyExchangeData> {
    console.log('Fetching exchange rates for:', baseCurrency);
    return this.http.get<ExchangeRateApiResponse>(`${this.API_URL}/${baseCurrency}`).pipe(
      map(response => {
        console.log('API Response received:', response);
        
        // Handle different API response formats
        const base = response.base_code || response.base || baseCurrency;
        const rates = response.conversion_rates || response.rates || {};
        const timestamp = response.time_last_update_unix || response.time_last_updated || Date.now() / 1000;
        
        const data: CurrencyExchangeData = {
          baseCurrency: base,
          rates: rates,
          lastUpdated: new Date(timestamp * 1000)
        };
        return data;
      }),
      tap(data => {
        console.log('Setting exchange data:', data);
        this.exchangeData.set(data);
        this.cacheRates(data);
      }),
      catchError(error => {
        console.error('Error fetching exchange rates:', error);
        // Return cached data if available
        const current = this.exchangeData();
        if (current) {
          console.log('Using cached data as fallback');
          return of(current);
        }
        throw error;
      })
    );
  }

  /**
   * Cache exchange rates to localStorage
   */
  private cacheRates(data: CurrencyExchangeData): void {
    try {
      localStorage.setItem(this.CACHE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Error caching rates:', error);
    }
  }

  /**
   * Convert amount from one currency to another
   */
  convert(amount: number, fromCurrency: string, toCurrency: string): number {
    const data = this.exchangeData();
    if (!data || !data.rates) {
      console.warn('Exchange rates not loaded yet');
      return amount; // Return original if no rates available
    }

    // If currencies are the same, no conversion needed
    if (fromCurrency === toCurrency) {
      return amount;
    }

    // If converting from base currency
    if (fromCurrency === data.baseCurrency) {
      const toRate = data.rates[toCurrency];
      return toRate ? amount * toRate : amount;
    }

    // If converting to base currency
    if (toCurrency === data.baseCurrency) {
      const fromRate = data.rates[fromCurrency];
      return fromRate ? amount / fromRate : amount;
    }

    // Converting between two non-base currencies
    const fromRate = data.rates[fromCurrency];
    const toRate = data.rates[toCurrency];
    
    if (fromRate && toRate) {
      // Convert to base currency first, then to target currency
      const inBaseCurrency = amount / fromRate;
      return inBaseCurrency * toRate;
    }

    return amount;
  }

  /**
   * Get exchange rate between two currencies
   */
  getRate(fromCurrency: string, toCurrency: string): number {
    const data = this.exchangeData();
    if (!data || !data.rates) {
      return 0;
    }
    return this.convert(1, fromCurrency, toCurrency);
  }

  /**
   * Get currency symbol
   */
  getCurrencySymbol(currencyCode: string): string {
    const currency = this.popularCurrencies.find(c => c.code === currencyCode);
    return currency?.symbol || currencyCode;
  }

  /**
   * Format amount with currency
   */
  formatAmount(amount: number, currencyCode: string): string {
    const symbol = this.getCurrencySymbol(currencyCode);
    const formatted = amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    
    // For currencies like PHP, USD, put symbol before
    if (['PHP', 'USD', 'GBP', 'AUD', 'CAD', 'SGD'].includes(currencyCode)) {
      return `${symbol}${formatted}`;
    }
    
    // For currencies like EUR, put symbol after
    return `${formatted} ${symbol}`;
  }
}
