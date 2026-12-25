import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface NominatimPlace {
  place_id: number;
  osm_id: number;
  osm_type: string;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  address?: {
    amenity?: string;
    road?: string;
    suburb?: string;
    city?: string;
    state?: string;
    postcode?: string;
    country?: string;
    country_code?: string;
  };
  type?: string;
  class?: string;
  icon?: string;
  importance?: number;
  boundingbox?: string[];
}

export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  location: {
    lat: number;
    lng: number;
  };
  type?: string;
  importance?: number;
}

@Injectable({
  providedIn: 'root'
})
export class NominatimService {
  // Using Photon (Komoot) as primary - more lenient with CORS
  private readonly primaryUrl = 'https://photon.komoot.io/api/';
  // Fallback to Nominatim
  private readonly fallbackUrl = 'https://nominatim.openstreetmap.org';
  private readonly contactEmail = 'your-email@example.com';
  private usePrimary = true;

  constructor(private http: HttpClient) {}

  async searchPlaces(query: string, location?: { lat: number; lng: number }, limit: number = 10): Promise<PlaceResult[]> {
    // Try Photon first (more lenient), fallback to Nominatim
    if (this.usePrimary) {
      try {
        return await this.searchWithPhoton(query, location, limit);
      } catch (error) {
        console.warn('Photon search failed, falling back to Nominatim:', error);
        this.usePrimary = false;
      }
    }
    
    return await this.searchWithNominatim(query, location, limit);
  }

  private async searchWithPhoton(query: string, location?: { lat: number; lng: number }, limit: number = 10): Promise<PlaceResult[]> {
    try {
      let params = new HttpParams()
        .set('q', query)
        .set('limit', limit.toString());

      if (location) {
        params = params
          .set('lat', location.lat.toString())
          .set('lon', location.lng.toString());
      }

      const response = await firstValueFrom(
        this.http.get<any>(`${this.primaryUrl}`, { params })
      );

      return response.features.map((feature: any) => this.formatPhotonResult(feature));
    } catch (error) {
      console.error('Photon search error:', error);
      throw error;
    }
  }

  private async searchWithNominatim(query: string, location?: { lat: number; lng: number }, limit: number = 10): Promise<PlaceResult[]> {
    try {
      let params = new HttpParams()
        .set('q', query)
        .set('format', 'json')
        .set('addressdetails', '1')
        .set('limit', limit.toString())
        .set('extratags', '1')
        .set('email', this.contactEmail);

      if (location) {
        params = params
          .set('viewbox', this.getViewbox(location))
          .set('bounded', '1');
      }

      const results = await firstValueFrom(
        this.http.get<NominatimPlace[]>(`${this.fallbackUrl}/search`, { params })
      );

      return results.map(place => this.formatPlaceResult(place));
    } catch (error) {
      console.error('Nominatim search error:', error);
      throw new Error('Search service temporarily unavailable. Please try again in a few minutes.');
    }
  }

  private formatPhotonResult(feature: any): PlaceResult {
    const props = feature.properties;
    const coords = feature.geometry.coordinates;
    
    let name = props.name || props.street || 'Unknown Place';
    let addressParts = [props.street, props.city, props.state, props.country].filter(Boolean);
    let address = addressParts.join(', ') || props.name;

    return {
      id: `photon_${feature.properties.osm_id || Math.random()}`,
      name: this.capitalize(name),
      address: address,
      location: {
        lat: coords[1],
        lng: coords[0]
      },
      type: props.type || props.osm_value,
      importance: 0.5
    };
  }

  private formatPlaceResult(place: NominatimPlace): PlaceResult {
    let name = place.name || place.display_name.split(',')[0];
    
    if (!place.name && place.address?.amenity) {
      name = place.address.amenity;
    }

    let address = place.display_name;
    if (place.name && address.startsWith(place.name)) {
      address = address.substring(place.name.length).replace(/^,\s*/, '');
    }

    return {
      id: `${place.osm_type}${place.osm_id}`,
      name: this.capitalize(name),
      address: address,
      location: {
        lat: parseFloat(place.lat),
        lng: parseFloat(place.lon)
      },
      type: place.type || place.class,
      importance: place.importance
    };
  }

  private getViewbox(location: { lat: number; lng: number }): string {
    const latOffset = 0.45;
    const lngOffset = 0.45;

    const left = location.lng - lngOffset;
    const top = location.lat + latOffset;
    const right = location.lng + lngOffset;
    const bottom = location.lat - latOffset;

    return `${left},${top},${right},${bottom}`;
  }

  private capitalize(str: string): string {
    return str.replace(/\b\w/g, char => char.toUpperCase());
  }
}
