import { describe, it, expect } from 'vitest';
import { BookingParserService } from './booking-parser.service';

describe('BookingParserService', () => {
  const parser = new BookingParserService();

  it('parses an airline flight e-ticket confirmation', () => {
    const sample = `
      ANA E-Ticket Itinerary Receipt
      Booking Reference: X7K9P2
      Flight: ANA NH820
      Route: MNL -> NRT
      Departure: Mar 27, 2027 2:30 PM
      Arrival: Mar 27, 2027 7:50 PM
      Terminal 3, Gate 114
      Seat 14A
      Checked Baggage: 23kg
      Manage booking: https://www.ana.co.jp/manage/X7K9P2
    `;

    const result = parser.parseText(sample);
    expect(result.type).toBe('flight');
    expect(result.title).toContain('NH820');
    expect(result.title).toContain('MNL → NRT');
    expect(result.confirmationCode).toBe('X7K9P2');
    expect(result.startDateTime).toBe('Mar 27, 2027 2:30 PM');
    expect(result.endDateTime).toBe('Mar 27, 2027 7:50 PM');
    expect(result.location).toContain('Terminal 3');
    expect(result.notes).toContain('Seat 14A');
    expect(result.link).toBe('https://www.ana.co.jp/manage/X7K9P2');
  });

  it('parses a hotel reservation voucher', () => {
    const sample = `
      Booking.com Confirmation
      Hotel Gracery Shinjuku
      Confirmation Number: 4829-1920-44
      Check-in: 27 Mar 2027 15:00
      Check-out: 01 Apr 2027 11:00
      Address: 1-19-1 Kabukicho, Shinjuku-ku, Tokyo
      Room Type: Deluxe Twin Non-Smoking
    `;

    const result = parser.parseText(sample);
    expect(result.type).toBe('hotel');
    expect(result.title).toBe('Hotel Gracery Shinjuku');
    expect(result.confirmationCode).toBe('4829-1920-44');
    expect(result.startDateTime).toBe('27 Mar 2027 15:00');
    expect(result.endDateTime).toBe('01 Apr 2027 11:00');
    expect(result.location).toContain('Kabukicho');
    expect(result.notes).toContain('Deluxe Twin');
  });

  it('parses an activity / attraction voucher', () => {
    const sample = `
      Klook Voucher
      Activity: teamLab Planets TOKYO Admission Ticket
      Order ID: KLK8829104
      Visit Date: 2027-03-29 10:00
      Venue: 6-1-16 Toyosu, Koto-ku, Tokyo
    `;

    const result = parser.parseText(sample);
    expect(result.type).toBe('activity');
    expect(result.title).toContain('teamLab Planets TOKYO');
    expect(result.confirmationCode).toBe('KLK8829104');
    expect(result.startDateTime).toBe('2027-03-29 10:00');
    expect(result.location).toContain('Toyosu');
  });
});
