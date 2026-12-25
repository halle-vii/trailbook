# Unsplash API Setup for Place Images

This guide explains how to set up Unsplash API to fetch beautiful, high-quality images for places in your itinerary.

## Why Unsplash?

✅ **Completely Free** - No credit card required  
✅ **50 requests/hour** - Generous free tier  
✅ **High Quality** - Professional photography  
✅ **5M+ images** - Massive library  
✅ **Easy Setup** - Simple API integration  

## Setup Steps

### 1. Create an Unsplash Account

1. Go to [Unsplash Developers](https://unsplash.com/developers)
2. Click "Register as a developer" (top right)
3. Sign up with email or social login
4. **No credit card required!**

### 2. Create an Application

1. After logging in, go to [Your Apps](https://unsplash.com/oauth/applications)
2. Click "New Application"
3. Accept the API Terms & Guidelines
4. Fill in the application details:
   - **Application name**: Trailbook
   - **Description**: Travel itinerary planner with place discovery
   - **Permissions**: Check "Public" (default)
5. Click "Create application"

### 3. Get Your Access Key

1. On your application page, you'll see:
   - **Access Key** (this is what you need!)
   - **Secret Key** (not needed for client-side requests)
2. Copy the **Access Key**

### 4. Add to Your Project

Open `src/app/core/services/unsplash.service.ts` and replace:

```typescript
private readonly accessKey = 'YOUR_UNSPLASH_ACCESS_KEY';
```

with your actual key:

```typescript
private readonly accessKey = 'your-actual-access-key-here';
```

### 5. Test It!

1. Start your app: `npm start`
2. Go to an itinerary page: `http://localhost:4200/itinerary/1`
3. Search for a place (e.g., "Tokyo Tower")
4. Click to add it - the image should load from Unsplash!

## How It Works

### Image Fetching Flow

1. User searches for a place using Nominatim (OpenStreetMap)
2. User clicks a search result to add it
3. App searches Unsplash for photos matching the place name
4. First photo result is displayed on the place card
5. Download is tracked (required by Unsplash API guidelines)

### Code Example

```typescript
// Search for photos
const photos = await unsplashService.searchPlacePhotos('Senso-ji Temple', 1);

// Get the image URL
const imageUrl = photos[0].urls.regular;

// Track download (required!)
await unsplashService.trackDownload(photos[0].links.download_location);
```

## API Limits

### Demo Status (Free Tier)
- **50 requests per hour**
- **5,000 requests per month**
- No credit card required
- Perfect for development and small apps

### Production Status (Still Free!)
If you need more:
1. Go to your app settings
2. Click "Apply for Production"
3. Provide details about your app
4. Once approved: **5,000 requests per hour**
5. Still completely free!

## Attribution Requirements

Unsplash requires attribution. The service handles this automatically, but you should:

1. **Display photographer credit** (optional but encouraged)
2. **Track downloads** (already implemented in the service)
3. **Link back to Unsplash** (when possible)

Example attribution:
```
Photo by [Photographer Name] on Unsplash
```

This is already implemented in the `UnsplashService`:
```typescript
unsplashService.getAttributionText(photo);  // Returns formatted attribution
unsplashService.getAttributionLink(photo);  // Returns link with UTM params
```

## Image Sizes

Unsplash provides multiple sizes for each photo:

- **thumb**: ~200px (fastest to load)
- **small**: ~400px
- **regular**: ~1080px (currently used)
- **full**: Original size
- **raw**: Original with additional parameters

Currently using `regular` for good quality without huge file sizes.

To change the size, edit `itinerary-tab.ts`:

```typescript
return photo.urls.small;  // Smaller, faster
// or
return photo.urls.full;   // Larger, better quality
```

## Troubleshooting

### "No photos found" / Placeholder image showing

**Causes:**
- Search query doesn't match any photos
- API key not configured
- Rate limit exceeded
- Network error

**Solutions:**
1. Check API key is set correctly
2. Try searching with more generic terms
3. Check browser console for errors
4. Wait if rate limit exceeded (resets every hour)

### Images not loading

**Check:**
1. API key is valid (copy it again from Unsplash)
2. No CORS errors in browser console
3. Network tab shows successful requests
4. Not hitting rate limits (50/hour for demo)

### Rate limit exceeded

If you see "Rate Limit Exceeded" errors:

1. **Wait** - limit resets every hour
2. **Cache images** - store URLs in your database
3. **Apply for production** - get 5,000/hour
4. **Optimize searches** - only search when adding new places

## Optimization Tips

### 1. Cache Image URLs

Store Unsplash URLs in your database to avoid repeated API calls:

```typescript
// In your place model
interface Place {
  id: string;
  name: string;
  imageUrl: string;  // Store this permanently
  unsplashPhotoId: string;  // Store for attribution
}
```

### 2. Lazy Loading

Only fetch images when they're visible:

```html
<img [src]="place.imageUrl" loading="lazy" />
```

### 3. Use Smaller Sizes

For thumbnails, use `small` or `thumb`:

```typescript
return photo.urls.small;  // Instead of regular
```

### 4. Debounce Searches

If implementing live search preview:

```typescript
// Wait 500ms after user stops typing before searching
debounceTime(500)
```

## Alternatives to Unsplash

If you need something different:

### Pexels API
- **Free tier**: 200 requests/hour
- **No credit card**: Required for sign-up
- **Includes**: Videos
- **Website**: https://www.pexels.com/api/

### Pixabay API
- **Free tier**: Unlimited (with reasonable use)
- **No credit card**: Required for sign-up  
- **Includes**: Illustrations, vectors
- **Website**: https://pixabay.com/api/docs/

### Wikimedia Commons API
- **Free tier**: Unlimited
- **No sign-up**: Required
- **Content**: Encyclopedia images, historical photos
- **Website**: https://commons.wikimedia.org/wiki/Commons:API

## Advanced: Adding Attribution Display

To display photographer credits (encouraged by Unsplash):

1. **Update Place interface** to store photo credits:

```typescript
interface Place {
  id: string;
  name: string;
  imageUrl: string;
  photoCredit?: {
    photographer: string;
    photographerUrl: string;
  };
}
```

2. **Store credit info** when fetching photo:

```typescript
const newPlace: Place = {
  // ... other fields
  imageUrl: photo.urls.regular,
  photoCredit: {
    photographer: photo.user.name,
    photographerUrl: this.unsplashService.getAttributionLink(photo)
  }
};
```

3. **Display credit** on the place card:

```html
<div class="text-xs text-gray-500">
  Photo by 
  <a [href]="place.photoCredit.photographerUrl" target="_blank" class="underline">
    {{ place.photoCredit.photographer }}
  </a>
</div>
```

## Resources

- **API Documentation**: https://unsplash.com/documentation
- **Guidelines**: https://help.unsplash.com/en/collections/1463188-unsplash-api
- **Rate Limits**: https://help.unsplash.com/en/articles/3887917
- **Your Apps**: https://unsplash.com/oauth/applications
- **Support**: https://help.unsplash.com/

## Legal

- Photos on Unsplash are free to use for commercial and non-commercial purposes
- No permission needed from photographer
- Attribution is appreciated but not required
- You cannot sell unmodified photos
- You cannot create a competing service

Full license: https://unsplash.com/license

---

Enjoy beautiful, free images for your travel itineraries! 🎨📸
