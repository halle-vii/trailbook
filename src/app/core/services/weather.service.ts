import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { StorageService } from './storage.service';

export interface DayWeather {
  date: string; // YYYY-MM-DD
  code: number;
  icon: string;
  label: string;
  tempMax: number;
  tempMin: number;
}

interface CachedForecast {
  fetchedAt: number;
  days: Record<string, DayWeather>;
}

interface CachedGeo {
  fetchedAt: number;
  lat: number;
  lng: number;
}

const FORECAST_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours
const GEO_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

@Injectable({ providedIn: 'root' })
export class WeatherService {
  private readonly geocodeUrl = 'https://geocoding-api.open-meteo.com/v1/search';
  private readonly forecastUrl = 'https://api.open-meteo.com/v1/forecast';

  constructor(private http: HttpClient, private storage: StorageService) {}

  /**
   * Fetch daily forecast (up to 16 days ahead) for a destination.
   * Prefers explicit coordinates; otherwise geocodes query candidates (e.g. title, country).
   */
  async getForecastForTrip(
    coords?: { lat: number; lng: number } | null,
    queries: string[] = [],
    preferredCountry?: string
  ): Promise<Record<string, DayWeather>> {
    let point = coords ?? null;

    if (!point) {
      for (const raw of queries) {
        const cleaned = this.cleanQuery(raw);
        if (!cleaned) continue;
        point = await this.geocode(cleaned, preferredCountry);
        if (point) break;
      }
    }

    if (!point && preferredCountry) {
      point = await this.geocode(preferredCountry);
    }

    if (!point) return {};
    return this.fetchForecast(point.lat, point.lng);
  }

  private cleanQuery(raw: string): string {
    return raw
      .replace(/\b20\d{2}\b/g, '')
      .replace(/\b(trip|vacation|holiday|travel|itinerary|spring|summer|autumn|fall|winter)\b/gi, '')
      .replace(/[^\p{L}\s,-]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private async geocode(query: string, preferredCountry?: string): Promise<{ lat: number; lng: number } | null> {
    const cacheKey = `weather:geo:${query.toLowerCase()}:${(preferredCountry ?? '').toLowerCase()}`;
    const cached = this.storage.get<CachedGeo | null>(cacheKey, null);
    if (cached && Date.now() - cached.fetchedAt < GEO_TTL_MS) {
      return { lat: cached.lat, lng: cached.lng };
    }

    try {
      const params = new HttpParams()
        .set('name', query)
        .set('count', preferredCountry ? '5' : '1')
        .set('language', 'en')
        .set('format', 'json');
      const res = await firstValueFrom(this.http.get<any>(this.geocodeUrl, { params }));
      const results: any[] = res?.results ?? [];
      if (results.length === 0) return null;

      let match = results[0];
      if (preferredCountry) {
        const needle = preferredCountry.toLowerCase();
        const countryMatch = results.find(
          r => (r.country ?? '').toLowerCase() === needle || (r.name ?? '').toLowerCase() === needle
        );
        if (!countryMatch) return null; // Title didn't match the trip's country (e.g., "test"); fall back to country
        match = countryMatch;
      }

      if (typeof match.latitude !== 'number' || typeof match.longitude !== 'number') {
        return null;
      }
      const point = { lat: match.latitude, lng: match.longitude };
      this.storage.set(cacheKey, { fetchedAt: Date.now(), ...point });
      return point;
    } catch {
      return null;
    }
  }

  private async fetchForecast(lat: number, lng: number): Promise<Record<string, DayWeather>> {
    const key = `weather:fc:${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cached = this.storage.get<CachedForecast | null>(key, null);
    if (cached && Date.now() - cached.fetchedAt < FORECAST_TTL_MS) {
      return cached.days;
    }

    try {
      const params = new HttpParams()
        .set('latitude', lat.toFixed(4))
        .set('longitude', lng.toFixed(4))
        .set('daily', 'weather_code,temperature_2m_max,temperature_2m_min')
        .set('timezone', 'auto')
        .set('forecast_days', '16');

      const res = await firstValueFrom(this.http.get<any>(this.forecastUrl, { params }));
      const daily = res?.daily;
      if (!daily?.time?.length) return {};

      const days: Record<string, DayWeather> = {};
      for (let i = 0; i < daily.time.length; i++) {
        const date: string = daily.time[i];
        const code: number = daily.weather_code?.[i] ?? 0;
        const { icon, label } = this.describeCode(code);
        days[date] = {
          date,
          code,
          icon,
          label,
          tempMax: Math.round(daily.temperature_2m_max?.[i] ?? 0),
          tempMin: Math.round(daily.temperature_2m_min?.[i] ?? 0),
        };
      }

      this.storage.set(key, { fetchedAt: Date.now(), days });
      return days;
    } catch {
      return {};
    }
  }

  private describeCode(code: number): { icon: string; label: string } {
    if (code === 0) return { icon: '☀️', label: 'Clear sky' };
    if (code === 1 || code === 2) return { icon: '⛅', label: 'Partly cloudy' };
    if (code === 3) return { icon: '☁️', label: 'Overcast' };
    if (code === 45 || code === 48) return { icon: '🌫️', label: 'Foggy' };
    if (code >= 51 && code <= 57) return { icon: '🌦️', label: 'Drizzle' };
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { icon: '🌧️', label: 'Rain' };
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { icon: '❄️', label: 'Snow' };
    if (code >= 95) return { icon: '⛈️', label: 'Thunderstorm' };
    return { icon: '🌤️', label: 'Fair' };
  }
}
