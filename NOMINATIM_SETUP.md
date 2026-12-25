# Nominatim (OpenStreetMap) Place Search Setup

This guide explains the **free, no-credit-card-required** place search integration using Nominatim and OpenStreetMap data.

## What is Nominatim?

Nominatim is a free, open-source geocoding tool that searches OpenStreetMap data by name and address. It's the same service that powers the search on OpenStreetMap.org.

## Features

✅ **Completely Free** - No credit card, no API key required  
✅ **No Sign-up** - Works immediately out of the box  
✅ **Global Coverage** - Search places anywhere in the world  
✅ **Open Data** - Powered by OpenStreetMap community data  
✅ **Privacy Friendly** - No tracking or data collection  

## How It Works

The integration uses the public Nominatim API at `https://nominatim.openstreetmap.org` to search for places. When you type in the search box, it queries OpenStreetMap data and returns matching locations.

### What's Included

- **Search functionality** - Type at least 3 characters to search
- **Location filtering** - Results are biased toward your trip location
- **Place details** - Name, full address, location coordinates, place type
- **One-click add** - Click any result to add it to your itinerary

### What's NOT Included (vs Google Places)

- ❌ Photos - OpenStreetMap doesn't store photos
- ❌ User ratings - No rating system
- ❌ Reviews - No user reviews
- ❌ Opening hours - Not always available
- ❌ Phone numbers - Not always available

## Usage Limits

Nominatim has fair usage policies:

### Rate Limits
- Maximum 1 request per second
- No heavy usage (bulk geocoding should use your own instance)
- Must provide a valid User-Agent header (already configured)

### Usage Policy
The service is free for:
- ✅ Individual website search boxes
- ✅ Small applications with reasonable traffic
- ✅ Development and testing

**Not allowed:**
- ❌ Bulk geocoding of addresses
- ❌ Downloading/caching large amounts of data
- ❌ Using as a backend for commercial routing services

See full policy: https://operations.osmfoundation.org/policies/nominatim/

## Testing the Integration

1. Start your development server:
   ```bash
   npm start
   ```

2. Navigate to an itinerary page:
   ```
   http://localhost:4200/itinerary/1
   ```

3. In the "Places to Visit" section, type a place name:
   - "Senso-ji Temple" (Tokyo)
   - "Ueno Park" (Tokyo)
   - "Tokyo Tower"
   - "Shibuya Crossing"

4. Click any result to add it to your itinerary

## Customization

### Change Search Location

Currently searches are centered on Tokyo. To change this, edit `itinerary-tab.ts`:

```typescript
const results = await this.nominatimService.searchPlaces(
  query + ', Tokyo, Japan',
  { lat: 35.6762, lng: 139.6503 } // Change these coordinates
);
```

Make this dynamic based on your trip's destination:

```typescript
const results = await this.nominatimService.searchPlaces(
  query + ', ' + this.trip.location,
  this.trip.coordinates
);
```

### Adjust Search Radius

In `nominatim.service.ts`, the `getViewbox()` method controls the search area:

```typescript
const latOffset = 0.45; // Approximately 50km
const lngOffset = 0.45;
```

Increase for a wider search area, decrease for more localized results.

### Search by Place Type

You can filter by specific types of places:

```typescript
// Search only for restaurants
await this.nominatimService.searchPlacesByType('sushi', 'restaurant', location);

// Search only for museums
await this.nominatimService.searchPlacesByType('art', 'museum', location);
```

### Limit Number of Results

Change the limit parameter (default is 10):

```typescript
await this.nominatimService.searchPlaces(query, location, 20); // Return up to 20 results
```

## Adding Photos

Since OpenStreetMap doesn't include photos, you have a few options:

### Option 1: Use Wikimedia Commons API
Many places on OpenStreetMap have Wikidata IDs that link to Wikipedia/Wikimedia, which has photos:

```typescript
// Add this to nominatim.service.ts
async getWikimediaPhoto(wikidataId: string): Promise<string | null> {
  // Implement Wikimedia Commons API call
  // See: https://commons.wikimedia.org/wiki/Commons:API
}
```

### Option 2: Use Mapillary API
Mapillary provides street-level imagery:
- Website: https://www.mapillary.com/
- API: Free for non-commercial use

### Option 3: User-uploaded Photos
Allow users to upload their own photos for places.

### Option 4: Placeholder Images
Use category-based placeholder images (restaurant icon for restaurants, etc.)

## For High-Traffic Applications

If your app grows and needs more than the public API allows, you can:

1. **Host your own Nominatim instance**
   - Install on your own server
   - No rate limits
   - Full control over data
   - Guide: https://nominatim.org/release-docs/latest/admin/Installation/

2. **Use a commercial provider** that offers Nominatim-compatible APIs:
   - LocationIQ (has free tier)
   - Geoapify (has free tier)
   - MapTiler (has free tier)

## Alternatives to Nominatim

If you need features Nominatim doesn't provide, consider these free alternatives:

### Mapbox Geocoding API
- **Free tier**: 100,000 requests/month
- **Requires**: Credit card for sign-up (won't charge unless you exceed free tier)
- **Includes**: Photos, ratings, categories
- **Website**: https://www.mapbox.com/pricing

### LocationIQ
- **Free tier**: 5,000 requests/day (150,000/month)
- **Requires**: Email sign-up, no credit card
- **Based on**: OpenStreetMap data (Nominatim-compatible)
- **Website**: https://locationiq.com/pricing

### Geoapify
- **Free tier**: 3,000 requests/day
- **Requires**: Email sign-up, no credit card
- **Includes**: Places API, routing, isochrones
- **Website**: https://www.geoapify.com/pricing

## API Response Example

Here's what a typical Nominatim search result looks like:

```json
{
  "place_id": 158484588,
  "osm_type": "way",
  "osm_id": 287789923,
  "lat": "35.714764",
  "lon": "139.796566",
  "display_name": "Senso-ji, 2, Asakusa, Taito, Tokyo, 111-0032, Japan",
  "name": "Senso-ji",
  "type": "place_of_worship",
  "class": "amenity",
  "importance": 0.6421725
}
```

## Troubleshooting

### "Failed to search places"
- Check your internet connection
- Verify you're not hitting rate limits (max 1 request/second)
- Check browser console for CORS errors

### No results appearing
- Try searching with more specific terms
- Include the city name in your search
- Check that you're typing at least 3 characters

### Results are from wrong location
- Update the location coordinates in the search call
- Adjust the viewbox size to focus on a smaller area

### CORS errors
- Nominatim public API allows CORS from any origin
- If you see CORS errors, check if you're using HTTPS
- For local development, HTTP is fine

## Best Practices

1. **Add delay between searches** - Don't search on every keystroke, debounce the input
2. **Cache results** - Store recent searches to avoid repeated API calls
3. **Provide user feedback** - Show loading states and error messages
4. **Respect rate limits** - Maximum 1 request per second
5. **Include location context** - Add city/country to search queries for better results
6. **Handle errors gracefully** - Always have fallback behavior

## Resources

- **Nominatim Documentation**: https://nominatim.org/release-docs/latest/
- **OpenStreetMap Wiki**: https://wiki.openstreetmap.org/wiki/Nominatim
- **Usage Policy**: https://operations.osmfoundation.org/policies/nominatim/
- **API Status**: https://status.openstreetmap.org/
- **GitHub**: https://github.com/osm-search/Nominatim

## Contributing to OpenStreetMap

Since you're using OSM data for free, consider contributing back:

- **Add places**: https://www.openstreetmap.org/
- **Improve data**: Fix incorrect information
- **Donate**: https://supporting.openstreetmap.org/

The more people contribute, the better the data becomes for everyone!
