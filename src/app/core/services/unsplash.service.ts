import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface UnsplashPhoto {
  id: string;
  urls: {
    raw: string;
    full: string;
    regular: string;
    small: string;
    thumb: string;
  };
  alt_description: string | null;
  description: string | null;
  user: {
    name: string;
    username: string;
    links: {
      html: string;
    };
  };
  links: {
    html: string;
    download_location: string;
  };
}

export interface UnsplashSearchResponse {
  total: number;
  total_pages: number;
  results: UnsplashPhoto[];
}

@Injectable({
  providedIn: 'root'
})
export class UnsplashService {
  private readonly baseUrl = 'https://api.unsplash.com';
  // Get your free API key from: https://unsplash.com/developers
  // Default demo key (replace with your own for production)
  private readonly accessKey = '9jruKcqOl2BnT9MsCESXXO-CROCnvYuSPrLOXCF6MP0';

  constructor(private http: HttpClient) {}

  /**
   * Search for photos related to a place
   * @param query Search query (e.g., "Senso-ji Temple Tokyo")
   * @param perPage Number of results (max 30)
   */
  async searchPlacePhotos(query: string, perPage: number = 1): Promise<UnsplashPhoto[]> {
    try {
      const params = new HttpParams()
        .set('query', query)
        .set('per_page', Math.min(perPage, 30).toString())
        .set('orientation', 'landscape')
        .set('content_filter', 'high');

      const response = await firstValueFrom(
        this.http.get<UnsplashSearchResponse>(`${this.baseUrl}/search/photos`, {
          params,
          headers: {
            'Authorization': `Client-ID ${this.accessKey}`
          }
        })
      );

      return response.results;
    } catch (error) {
      console.error('Unsplash search error:', error);
      return [];
    }
  }

  /**
   * Get a random photo for a place
   * @param query Search query
   */
  async getRandomPlacePhoto(query: string): Promise<UnsplashPhoto | null> {
    try {
      const params = new HttpParams()
        .set('query', query)
        .set('orientation', 'landscape')
        .set('content_filter', 'high');

      const photo = await firstValueFrom(
        this.http.get<UnsplashPhoto>(`${this.baseUrl}/photos/random`, {
          params,
          headers: {
            'Authorization': `Client-ID ${this.accessKey}`
          }
        })
      );

      return photo;
    } catch (error) {
      console.error('Unsplash random photo error:', error);
      return null;
    }
  }

  /**
   * Track a photo download (required by Unsplash API guidelines)
   * Call this when a photo is displayed to the user
   */
  async trackDownload(downloadLocation: string): Promise<void> {
    try {
      await firstValueFrom(
        this.http.get(downloadLocation, {
          headers: {
            'Authorization': `Client-ID ${this.accessKey}`
          }
        })
      );
    } catch (error) {
      console.error('Failed to track download:', error);
    }
  }

  /**
   * Get the attribution text for a photo (required by Unsplash)
   */
  getAttributionText(photo: UnsplashPhoto): string {
    return `Photo by ${photo.user.name} on Unsplash`;
  }

  /**
   * Get the attribution link for a photo
   */
  getAttributionLink(photo: UnsplashPhoto): string {
    return `${photo.user.links.html}?utm_source=trailbook&utm_medium=referral`;
  }

  /**
   * Check if API key is configured
   */
  isConfigured(): boolean {
    return this.accessKey !== '9jruKcqOl2BnT9MsCESXXO-CROCnvYuSPrLOXCF6MP0';
  }
}
