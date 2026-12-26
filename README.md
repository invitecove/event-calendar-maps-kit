# Event Calendar & Maps Kit (`@invitecove/event-calendar-maps-kit`)

> Zero-dependency, edge-runtime-safe (**Browser / Cloudflare Workers / Node / Deno / Bun**) utilities for:
> 1. **Parsing messy Google Maps & Apple Maps share pastes and international URLs** (`maps.app.goo.gl`, `google.co.uk`, `google.com.mx`, `google.es`, multi-line phone shares, coordinates, and multilingual street addresses).
> 2. **Generating strict RFC 5545 `.ics` calendar files** with UTF-8 75-octet line folding, multi-part schedules (e.g. Ceremony + Reception), and `VALARM` reminders.
> 3. **Building Google Calendar template deep-links** with IANA timezone (`ctz`) support.

Extracted from [**InviteCove**](https://invitecove.com) — ad-free online digital invitations with family RSVP tracking, ceremony/reception schedules, and printable QR cards.

### Try It Live in Your Browser (No Sign-Up)

- **Bilingual WhatsApp Wording + Smart Maps Paste & `.ics` Generator:** [invitecove.com/tools/whatsapp-wording](https://invitecove.com/tools/whatsapp-wording)
- **Printable 90×55 mm QR RSVP Card Studio:** [invitecove.com/tools/qr-rsvp-card](https://invitecove.com/tools/qr-rsvp-card)

---

## Features

- **Zero runtime dependencies** — uses standard Web APIs (`URL`, `URLSearchParams`, `TextEncoder`, `Intl`).
- **International Google Maps support** — handles `google.com`, `google.co.uk`, `google.com.mx`, `google.com.ar`, `google.es`, `maps.app.goo.gl`, `goo.gl/maps`, `g.co/kgs`, plus `maps.apple.com`.
- **Multilingual venue vs. street splitting** — recognizes numbered streets, Spanish/French/Italian/Indonesian/Vietnamese prefixes (`Calle`, `Avenida`, `Av.`, `Rue`, `Via`, `Jl.`, `Đường`), and Chinese street numbers (`大道/路/街...号`).
- **Strict RFC 5545 `.ics` folding** — measures UTF-8 byte lengths (not UTF-16 code units), so accented Spanish (`Quinceañera`), French, Vietnamese, CJK, and emoji never break Apple Calendar or Outlook.

---

## Quick Start

```js
import {
  parseGoogleMapsPaste,
  extractCoordinatesFromMapUrl,
  buildIcsCalendar,
  buildGoogleCalendarLink,
} from '@invitecove/event-calendar-maps-kit';

// 1. Parse a multi-line Google Maps share copied from a phone
const pasted = parseGoogleMapsPaste(`Hacienda San Gabriel
Av. Reforma 240, Cuauhtémoc, Ciudad de México
https://maps.app.goo.gl/exampleShortCode`);
// => {
//   url: 'https://maps.app.goo.gl/exampleShortCode',
//   location: {
//     venue: 'Hacienda San Gabriel',
//     address: 'Av. Reforma 240, Cuauhtémoc, Ciudad de México'
//   }
// }

// 2. Extract exact pin coordinates from a Google Maps URL
const coords = extractCoordinatesFromMapUrl(
  'https://www.google.com/maps/place/Botanical+Garden/@34.05,-118.24,17z/data=!3m1!4b1!4m5!3d34.058325!4d-118.24758'
);
// => { lat: 34.058325, lng: -118.24758 }

// 3. Generate a multi-part RFC 5545 .ics calendar file
const ics = buildIcsCalendar({
  prodId: '-//InviteCove//Event//EN',
  events: [
    {
      uid: 'sofia-mateo-ceremony@invitecove.com',
      title: 'Sofía & Mateo · Ceremony',
      startEpoch: Date.parse('2026-10-17T22:00:00Z'),
      endEpoch: Date.parse('2026-10-17T23:00:00Z'),
      location: 'Parroquia San Agustín, Polanco',
      description: 'Please arrive 15 minutes early.',
      url: 'https://invitecove.com/e/demo',
    },
    {
      uid: 'sofia-mateo-reception@invitecove.com',
      title: 'Sofía & Mateo · Reception',
      startEpoch: Date.parse('2026-10-18T00:00:00Z'),
      endEpoch: Date.parse('2026-10-18T05:00:00Z'),
      location: 'Hacienda San Gabriel, Av. Reforma 240',
      description: 'Dinner & dancing.',
      url: 'https://invitecove.com/e/demo',
    },
  ],
});

// 4. Generate a Google Calendar template deep-link
const gcalUrl = buildGoogleCalendarLink({
  title: 'Sofía & Mateo Wedding',
  startsAt: '2026-10-17T17:00',
  endsAt: '2026-10-17T23:00',
  timeZone: 'America/Mexico_City',
  location: 'Hacienda San Gabriel, Av. Reforma 240',
  description: 'Open full invitation & RSVP: https://invitecove.com/e/demo',
});
```

---

## Running Tests

```bash
npm test
```

## License

MIT — Copyright (c) 2026 [InviteCove](https://invitecove.com).
