import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildGoogleCalendarLink,
  buildGoogleMapsSearchUrl,
  buildIcsCalendar,
  extractCoordinatesFromMapUrl,
  extractGoogleMapsMetaFromHtml,
  foldIcsLine,
  isGoogleMapsUrl,
  parseGoogleMapsPaste,
  parseMapUrl,
} from '../src/index.mjs';

test('parseGoogleMapsPaste handles multi-line mobile share with short URL', () => {
  const result = parseGoogleMapsPaste(
    'Hacienda San Gabriel\nAv. Reforma 240, Ciudad de México\nhttps://maps.app.goo.gl/abc123XYZ'
  );
  assert.equal(result.url, 'https://maps.app.goo.gl/abc123XYZ');
  assert.deepEqual(result.location, {
    venue: 'Hacienda San Gabriel',
    address: 'Av. Reforma 240, Ciudad de México',
  });
});

test('parseMapUrl supports international Google Maps and Apple Maps links', () => {
  const uk = parseMapUrl(
    'https://www.google.co.uk/maps/place/Kew+Gardens,+123+Kew+Road,+Richmond/'
  );
  assert.deepEqual(uk, {
    venue: 'Kew Gardens',
    address: '123 Kew Road, Richmond',
  });

  const apple = parseMapUrl(
    'https://maps.apple.com/place?name=Rose%20Hall&address=420%20Garden%20Way'
  );
  assert.deepEqual(apple, {
    venue: 'Rose Hall',
    address: '420 Garden Way',
  });

  assert.equal(
    isGoogleMapsUrl('https://www.google.com.ar/maps/place/Palermo'),
    true
  );
  assert.match(
    buildGoogleMapsSearchUrl('Rose Hall', '420 Garden Way') ?? '',
    /google\.com\/maps\/search/
  );
});

test('extractCoordinatesFromMapUrl prefers exact pin coordinates over viewport center', () => {
  const coords = extractCoordinatesFromMapUrl(
    'https://www.google.com/maps/place/Test/@34.05,-118.24,17z/data=!3m1!4b1!4m5!3d34.058325!4d-118.24758'
  );
  assert.deepEqual(coords, { lat: 34.058325, lng: -118.24758 });
});

test('extractGoogleMapsMetaFromHtml decodes og:title venue and street address', () => {
  const html =
    '<meta property="og:title" content="Jardín Botánico · Av. Santa Fe 3951 - Google Maps" />';
  assert.deepEqual(extractGoogleMapsMetaFromHtml(html), {
    venue: 'Jardín Botánico',
    address: 'Av. Santa Fe 3951',
  });
});

test('foldIcsLine respects 75 UTF-8 octets for Spanish and CJK characters', () => {
  const line =
    'SUMMARY:Quinceañera de Sofía · Recepción familiar en Ciudad de México con cena y baile';
  const folded = foldIcsLine(line);
  const segments = folded.split('\r\n');
  assert.ok(segments.length >= 2);
  for (const segment of segments) {
    assert.ok(new TextEncoder().encode(segment).length <= 75);
  }
});

test('buildIcsCalendar emits valid multi-event RFC 5545 calendar with VALARM', () => {
  const ics = buildIcsCalendar({
    nowEpoch: Date.parse('2026-09-01T12:00:00Z'),
    events: [
      {
        uid: 'evt-1@invitecove.com',
        title: 'Ceremony, Sofía & Mateo',
        startEpoch: Date.parse('2026-10-17T22:00:00Z'),
        endEpoch: Date.parse('2026-10-17T23:00:00Z'),
        location: 'Parroquia San Agustín',
        reminderMinutesBefore: 60,
      },
    ],
  });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /SUMMARY:Ceremony\\, Sofía & Mateo/);
  assert.match(ics, /TRIGGER:-PT60M/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});

test('buildGoogleCalendarLink produces a valid ctz-aware template URL', () => {
  const href = buildGoogleCalendarLink({
    title: 'Sofía & Mateo Wedding',
    startsAt: '2026-10-17T17:00',
    endsAt: '2026-10-17T23:00',
    timeZone: 'America/Mexico_City',
    location: 'Hacienda San Gabriel',
  });
  assert.ok(href);
  const parsed = new URL(href);
  assert.equal(
    parsed.searchParams.get('dates'),
    '20261017T170000/20261017T230000'
  );
  assert.equal(parsed.searchParams.get('ctz'), 'America/Mexico_City');
});
