# PDF Export Feature

The itinerary page includes a full-featured PDF export that generates a professional, formatted document of your trip.

## Features

### What's Included in the PDF

✅ **Trip Header**
- Trip title with flag emoji
- Date range
- Formatted with your brand colors

✅ **Daily Itinerary**
- Day headers (Month, Day, Title, Day of Week)
- Schedule section with times and descriptions
- Places to visit with addresses and hours
- Notes section

✅ **Professional Formatting**
- Clean typography
- Proper spacing and pagination
- Automatic page breaks
- Text wrapping for long content
- Color-coded sections

### File Naming

PDFs are automatically named:
```
{trip-title}-itinerary-{date}.pdf
```

Example: `tokyo-trip-2027-itinerary-2026-07-31.pdf`

## How to Use

1. Navigate to your itinerary page
2. Click the **"Export as PDF"** button in the trip summary card
3. PDF automatically downloads to your browser's download folder

## Technical Details

### Library Used
- **jsPDF** - Client-side PDF generation
- No server required
- Works completely offline
- Fast generation

### PDF Structure

```
┌─────────────────────────────────────┐
│ 🇯🇵 Tokyo Trip 2027                 │
│ March 27, 2027 - April 1, 2027      │
├─────────────────────────────────────┤
│                                     │
│ MARCH 27 - Arrival Day              │
│ Monday                              │
│                                     │
│ Schedule                            │
│   2:30 PM                           │
│   Departure from NAIA               │
│                                     │
│   7:50 PM - 11:00 PM                │
│   Arrival at Narita Airport         │
│   Look for Klook Private Transfer   │
│                                     │
│ Places to Visit                     │
│   Ueno Zoo                          │
│   9-83 Ueno Park, Taito-ku, Tokyo   │
│   6:30 AM - 5:30 PM                 │
│                                     │
│   Ueno Park                         │
│   ...                               │
│                                     │
│ Notes                               │
│   This is a note                    │
│   • lol                             │
│                                     │
├─────────────────────────────────────┤
│ (Next day...)                       │
└─────────────────────────────────────┘
```

### Colors Used

- **Brown (#6D4C16)** - Section headers
- **Green (#387945)** - Day titles
- **Gray (#646464)** - Body text
- **Light Gray (#999999)** - Metadata

### Page Management

- Automatic page breaks when content exceeds page height
- Smart pagination to avoid orphaned content
- Maintains formatting across pages
- Standard A4 page size

## Customization

### Modify Colors

Edit `pdf-export.service.ts`:

```typescript
// Change header color
doc.setTextColor(109, 76, 22); // RGB values

// Change accent color
doc.setTextColor(56, 121, 69);
```

### Modify Layout

```typescript
// Change margins
doc.text('Content', 20, yPos); // 20 = left margin

// Change font size
doc.setFontSize(24); // For headers
doc.setFontSize(12); // For body
```

### Add Logo/Images

```typescript
// Add image (base64 or URL)
doc.addImage(imageData, 'PNG', x, y, width, height);
```

### Custom Fonts

```typescript
// Add custom font
doc.addFont('path/to/font.ttf', 'FontName', 'normal');
doc.setFont('FontName');
```

## Troubleshooting

### PDF won't download

**Check:**
1. Browser pop-up blocker settings
2. Browser permissions for file downloads
3. Available disk space
4. Console for JavaScript errors

### Content cut off

**Solution:**
- Content is automatically paginated
- Very long text is wrapped
- If issues persist, adjust `yPos` thresholds in service

### Missing content

**Check:**
1. Data is populated in itinerary
2. Console for errors
3. All required fields have values

### Formatting issues

**Solution:**
- Clear browser cache
- Rebuild application: `npm run build`
- Check for console errors

## Browser Compatibility

✅ **Chrome/Edge** - Full support  
✅ **Firefox** - Full support  
✅ **Safari** - Full support  
✅ **Mobile browsers** - Full support  

## Performance

- **Generation time**: < 1 second for typical itinerary
- **File size**: 50-200 KB typically
- **No server required**: All processing client-side
- **Works offline**: No internet connection needed

## Future Enhancements

Possible improvements:

1. **Include images** from places
2. **Add maps** showing locations
3. **Custom templates** for different styles
4. **QR codes** linking to digital version
5. **Multi-language** support
6. **Budget summary** page
7. **Weather forecast** integration
8. **Flight/hotel details** section

## API Reference

### PdfExportService

```typescript
exportItinerary(trip: Trip, itinerary: DayItinerary[]): void
```

**Parameters:**
- `trip` - Trip metadata (title, dates, flag)
- `itinerary` - Array of daily itineraries

**Returns:** `void` (triggers download)

**Example:**
```typescript
this.pdfExportService.exportItinerary(
  this.trip,
  this.itinerary()
);
```

## Dependencies

```json
{
  "jspdf": "^2.x.x"
}
```

Install with:
```bash
npm install jspdf
```

## License Notes

jsPDF is MIT licensed and free to use in commercial applications.

---

Enjoy generating beautiful PDF itineraries! 📄✨
