import { Injectable } from '@angular/core';
import { BookingType } from './booking.service';

export interface ParsedBooking {
  type: BookingType;
  title: string;
  confirmationCode?: string;
  startDateTime?: string;
  endDateTime?: string;
  location?: string;
  notes?: string;
  link?: string;
  detectedFields: string[];
}

const CODE_STOPWORDS = new Set([
  'NUMBER', 'CODE', 'DATE', 'NAME', 'TIME', 'STATUS', 'CONFIRMED', 'BOOKING',
  'RESERVATION', 'CONFIRMATION', 'REFERENCE', 'EMAIL', 'PHONE', 'TOTAL', 'PRICE',
  'DETAILS', 'INFO', 'GUEST', 'PASSENGER', 'FLIGHT', 'HOTEL', 'TICKET', 'ORDER',
]);

@Injectable({ providedIn: 'root' })
export class BookingParserService {
  /**
   * Extract text from a PDF, image screenshot (OCR), or text/HTML/EML file
   * completely client-side and parse out structured booking fields.
   */
  async scanFile(file: File, onProgress?: (status: string) => void): Promise<ParsedBooking> {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    let rawText = '';

    if (file.type === 'application/pdf' || ext === 'pdf') {
      onProgress?.('Reading PDF text…');
      rawText = await this.extractPdfText(file);
    } else if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'bmp'].includes(ext)) {
      onProgress?.('Loading OCR engine…');
      rawText = await this.extractImageText(file, onProgress);
    } else {
      onProgress?.('Reading document…');
      const text = await file.text();
      rawText = ext === 'html' || ext === 'htm' || text.includes('<html')
        ? this.stripHtml(text)
        : text;
    }

    onProgress?.('Extracting booking details…');
    return this.parseText(rawText, file.name);
  }

  private async extractPdfText(file: File): Promise<string> {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/pdf.worker.min.mjs';

    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const maxPages = Math.min(pdf.numPages, 5);
    const pageTexts: string[] = [];

    for (let p = 1; p <= maxPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      let lastY: number | null = null;
      const lines: string[] = [];
      let currentLine = '';

      for (const item of content.items as any[]) {
        const str: string = item.str ?? '';
        const y: number | undefined = item.transform?.[5];
        if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = str;
        } else {
          currentLine += (currentLine && str && !currentLine.endsWith(' ') ? ' ' : '') + str;
        }
        if (y !== undefined) lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pageTexts.push(lines.join('\n'));
    }

    return pageTexts.join('\n');
  }

  private async extractImageText(file: File, onProgress?: (status: string) => void): Promise<string> {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng', 1, {
      logger: (m: any) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          onProgress?.(`Scanning image… ${Math.round(m.progress * 100)}%`);
        }
      },
    });
    try {
      const { data } = await worker.recognize(file);
      return data.text ?? '';
    } finally {
      await worker.terminate();
    }
  }

  private stripHtml(html: string): string {
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<(br|\/p|\/div|\/tr|\/li|\/h[1-6])[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/[ \t]+/g, ' ');
  }

  /**
   * Pure text parser — exported for easy testing and reuse.
   */
  parseText(rawText: string, fileName?: string): ParsedBooking {
    const text = rawText.replace(/\r\n?/g, '\n');
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

    const type = this.detectType(text);
    const confirmationCode = this.extractConfirmationCode(text);
    const { startDateTime, endDateTime } = this.extractDates(text);
    const title = this.extractTitle(text, lines, type, fileName);
    const location = this.extractLocation(text, lines, type);
    const link = this.extractLink(text);
    const notes = this.extractNotes(text);

    const detectedFields: string[] = [];
    if (title) detectedFields.push('title');
    if (confirmationCode) detectedFields.push('confirmation code');
    if (startDateTime) detectedFields.push('start date/time');
    if (endDateTime) detectedFields.push('end date/time');
    if (location) detectedFields.push('location');
    if (link) detectedFields.push('link');
    if (notes) detectedFields.push('notes');

    return {
      type,
      title,
      confirmationCode,
      startDateTime,
      endDateTime,
      location,
      notes,
      link,
      detectedFields,
    };
  }

  private detectType(text: string): BookingType {
    const scores: Record<BookingType, number> = {
      flight: 0,
      hotel: 0,
      train: 0,
      activity: 0,
    };

    const add = (type: BookingType, regex: RegExp, weight = 1) => {
      const matches = text.match(regex);
      if (matches) scores[type] += matches.length * weight;
    };

    add('flight', /\b(flight|airline|airways|boarding|pnr|e-?ticket|airport|terminal|baggage|gate|departure|arrival)\b/gi, 2);
    add('flight', /\b[A-Z]{2}\s?\d{3,4}\b/g, 2);

    add('hotel', /\b(hotel|resort|ryokan|hostel|inn|suites?|check-?\s?in|check-?\s?out|nights?|room\s+type|guest|agoda|booking\.com|airbnb)\b/gi, 2);

    add('train', /\b(shinkansen|train|rail|railway|jr\s+pass|express|platform|coach|car\s+\d+|station)\b/gi, 2);

    add('activity', /\b(ticket|admission|voucher|klook|museum|tour|entry|pass|theme\s+park|experience|attraction|exhibition)\b/gi, 2);

    let best: BookingType = 'activity';
    let bestScore = -1;
    for (const [k, v] of Object.entries(scores) as [BookingType, number][]) {
      if (v > bestScore) {
        best = k;
        bestScore = v;
      }
    }
    return bestScore > 0 ? best : 'flight';
  }

  private extractConfirmationCode(text: string): string | undefined {
    const patterns = [
      /(?:confirmation|booking|reservation|reference|order|locator|pnr|itinerary)(?:\s+(?:number|no\.?|code|id|reference|ref\.?))?\s*(?:#|:|-|\s)\s*([A-Z0-9][A-Z0-9\-]{3,15})\b/gi,
      /\bPNR\s*[:#\-\s]\s*([A-Z0-9]{5,8})\b/gi,
    ];

    for (const regex of patterns) {
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        const candidate = match[1].trim().toUpperCase();
        if (
          candidate.length >= 4 &&
          !CODE_STOPWORDS.has(candidate) &&
          /\d/.test(candidate) // Real confirmation/booking codes almost always contain at least one digit
        ) {
          return candidate;
        }
      }
    }

    // Second pass: allow all-letter 6-char airline PNRs when explicitly labeled PNR / Record Locator
    const pnrMatch = text.match(/(?:pnr|record\s+locator|booking\s+reference|booking\s+ref\.?)\s*[:#\-]\s*([A-Z]{6})\b/i);
    if (pnrMatch && !CODE_STOPWORDS.has(pnrMatch[1].toUpperCase())) {
      return pnrMatch[1].toUpperCase();
    }

    return undefined;
  }

  private extractDates(text: string): { startDateTime?: string; endDateTime?: string } {
    const dateExpr =
      '(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,?\\s+)?(?:' +
      '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{1,2}(?:,?\\s+20\\d{2})?' +
      '|\\d{1,2}\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?(?:\\s+20\\d{2})?' +
      '|20\\d{2}[-/]\\d{1,2}[-/]\\d{1,2}' +
      '|\\d{1,2}/\\d{1,2}/20\\d{2}' +
      ')(?:[,\\s]+(?:at\\s+)?\\d{1,2}:\\d{2}(?:\\s*[AP]M)?)?';

    const startRegex = new RegExp(
      `(?:check-?\\s?in|departure|depart(?:ing|s)?|from|start(?:\\s+date)?|outbound|visit\\s+date)\\s*[:\\-]?\\s*(${dateExpr})`,
      'i'
    );
    const endRegex = new RegExp(
      `(?:check-?\\s?out|arrival|arriv(?:ing|es)?|return(?:ing)?|until|end(?:\\s+date)?)\\s*[:\\-]?\\s*(${dateExpr})`,
      'i'
    );

    let startDateTime = text.match(startRegex)?.[1]?.replace(/\s+/g, ' ').trim();
    let endDateTime = text.match(endRegex)?.[1]?.replace(/\s+/g, ' ').trim();

    if (!startDateTime || !endDateTime) {
      const allDates = Array.from(text.matchAll(new RegExp(dateExpr, 'gi')))
        .map(m => m[0].replace(/\s+/g, ' ').trim())
        .filter((v, idx, arr) => arr.indexOf(v) === idx);

      if (!startDateTime && allDates[0]) startDateTime = allDates[0];
      if (!endDateTime && allDates[1] && allDates[1] !== startDateTime) endDateTime = allDates[1];
    }

    return { startDateTime, endDateTime };
  }

  private extractTitle(text: string, lines: string[], type: BookingType, fileName?: string): string {
    if (type === 'flight') {
      const flightMatch = text.match(/\b((?:ANA|JAL|PAL|Cebu\s+Pacific|AirAsia|Singapore\s+Airlines|Cathay\s+Pacific|Korean\s+Air|United|Delta|American|ZIPAIR|Peach|Scoot|Jetstar)?\s*[A-Z]{2}\s?\d{3,4})\b/);
      const routeMatch = text.match(/\b([A-Z]{3})\s*(?:→|->|to|-)\s*([A-Z]{3})\b/);
      if (flightMatch && routeMatch) {
        return `${flightMatch[1].replace(/\s+/g, ' ').trim()} (${routeMatch[1]} → ${routeMatch[2]})`;
      }
      if (flightMatch) {
        return `Flight ${flightMatch[1].replace(/\s+/g, ' ').trim()}`;
      }
    }

    if (type === 'hotel') {
      const labeled = text.match(/(?:property|hotel|accommodation)\s*(?:name)?\s*[:\-]\s*([^\n]{3,70})/i);
      if (labeled) return labeled[1].trim();

      const hotelLine = lines.find(
        l => /\b(hotel|resort|ryokan|hostel|inn|suites?|apartments?)\b/i.test(l) && l.length <= 70 && !/confirmation|booking|voucher|receipt/i.test(l)
      );
      if (hotelLine) return hotelLine;
    }

    // General: look for explicit Activity/Event/Train label
    const labeledTitle = text.match(/(?:activity|attraction|event|tour|train|service)\s*[:\-]\s*([^\n]{3,70})/i);
    if (labeledTitle) return labeledTitle[1].trim();

    // First clean non-boilerplate heading line
    const candidate = lines.find(
      l =>
        l.length >= 4 &&
        l.length <= 65 &&
        !/^(confirmation|booking|reservation|invoice|receipt|thank you|dear |http|www\.|page \d)/i.test(l) &&
        !/@/.test(l)
    );
    if (candidate) return candidate;

    // Fallback to cleaned filename
    if (fileName) {
      return fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    }
    return '';
  }

  private extractLocation(text: string, lines: string[], type: BookingType): string | undefined {
    const labeled = text.match(/(?:address|location|venue|airport|station)\s*[:\-]\s*([^\n]{4,100})/i);
    if (labeled) return labeled[1].trim();

    if (type === 'flight') {
      const termGate = text.match(/(terminal\s+[A-Z0-9]+(?:\s*,?\s*gate\s+[A-Z0-9]+)?)/i);
      if (termGate) return termGate[1].trim();
    }

    const streetLine = lines.find(
      l => /\b(\d{1,4}[-\s]\d{1,4}|street|st\.|ave\.|avenue|road|rd\.|ku,|city,|tokyo|osaka|kyoto|manila|singapore|seoul)\b/i.test(l) && l.length <= 95
    );
    return streetLine;
  }

  private extractLink(text: string): string | undefined {
    const matches = text.match(/https?:\/\/[^\s<>"')]+/gi) ?? [];
    return matches.find(url => !/\.(png|jpg|jpeg|gif|svg|css|js)(\?|$)/i.test(url) && !/unsubscribe|tracking|pixel/i.test(url));
  }

  private extractNotes(text: string): string | undefined {
    const snippets: string[] = [];
    const seat = text.match(/\b(seat\s*[:#]?\s*\d{1,2}[A-K])\b/i);
    if (seat) snippets.push(seat[1]);

    const baggage = text.match(/\b((?:checked\s+)?baggage\s*[:\-]?\s*\d+\s*kg)\b/i);
    if (baggage) snippets.push(baggage[1]);

    const room = text.match(/\b(room(?:\s+type)?\s*[:\-]\s*[^\n]{3,45})/i);
    if (room) snippets.push(room[1].trim());

    return snippets.length > 0 ? snippets.join(' · ') : undefined;
  }
}
