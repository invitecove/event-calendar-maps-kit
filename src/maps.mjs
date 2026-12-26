const GOOGLE_MAPS_SHARE_ORIGIN = 'https://maps.app.goo.gl';
const GOOGLE_MAPS_HOST_PATTERN =
  /^(?:www\.|maps\.)?google\.(?:com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/i;
const NUMBERED_STREET = /^\d+\p{L}?(?:-\d+)?\s+\p{L}/u;
const NAMED_STREET_PREFIX =
  /^(?:Av\.?|Avenida|Calle|Calz\.?|Calzada|Blvd\.?|Boulevard|Rue|Via|Viale|Piazza|Jl\.?|Jalan|Đường|Duong|Số|So|No\.?\s*\d|Suite|Ste\.?\s*\d|P\.?\s*O\.?\s*Box)\b/iu;
const NUMBERED_CHINESE_STREET =
  /^[\p{Script=Han}\d ]+(?:大道|路|街|巷|弄) *\d+(?:-\d+)? *[号號](?=$|[\d ,，之附院栋棟楼樓室层層座区區])/u;
const URL_IN_TEXT = /https?:\/\/[^\s<>"']+/i;
const GENERIC_MAPS_TEXT =
  /^(?:google maps|find local businesses|view maps and get driving directions|explore|maps)$/i;
const RATING_SUMMARY_TEXT = /^[★☆\d.,\s]+(?:\(\d[\d,.]*\))?\s*·/;

export function isOfficialGoogleMapsHost(hostname) {
  return GOOGLE_MAPS_HOST_PATTERN.test(hostname.toLowerCase());
}

export function buildGoogleMapsSearchUrl(venue, address) {
  const streetAddress = String(address ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!streetAddress) return null;
  const query = [
    String(venue ?? '')
      .trim()
      .replace(/\s+/g, ' '),
    streetAddress,
  ]
    .filter(Boolean)
    .join(', ');
  const url = new URL('https://www.google.com/maps/search/');
  url.searchParams.set('api', '1');
  url.searchParams.set('query', query);
  const result = url.toString();
  return result.length <= 2000 ? result : null;
}

export function googleMapsShareUrl(value) {
  const link = String(value ?? '').trim();
  if (link.length > 2000) return null;
  try {
    const url = new URL(link);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) {
      return null;
    }
    if (url.origin === GOOGLE_MAPS_SHARE_ORIGIN) {
      if (!/^\/[A-Za-z0-9_-]{1,64}\/?$/.test(url.pathname)) return null;
      return new URL(url.pathname, GOOGLE_MAPS_SHARE_ORIGIN);
    }
    if (
      (url.hostname === 'goo.gl' || url.hostname === 'www.goo.gl') &&
      /^\/maps\/[A-Za-z0-9_-]{1,64}\/?$/.test(url.pathname)
    ) {
      return new URL(url.pathname, 'https://goo.gl');
    }
    if (
      url.hostname === 'g.co' &&
      /^\/kgs\/[A-Za-z0-9_-]{1,64}\/?$/.test(url.pathname)
    ) {
      return new URL(url.pathname, 'https://g.co');
    }
    return null;
  } catch {
    return null;
  }
}

export function isGoogleMapsUrl(value) {
  if (googleMapsShareUrl(value)) return true;
  try {
    const url = new URL(String(value ?? '').trim());
    return (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username &&
      !url.password &&
      !url.port &&
      isOfficialGoogleMapsHost(url.hostname) &&
      (url.hostname.toLowerCase().startsWith('maps.') ||
        /^\/maps(?:\/|$)/.test(url.pathname))
    );
  } catch {
    return false;
  }
}

function validCoordinates(latText, lngText) {
  if (!latText || !lngText) return undefined;
  const lat = Number(latText);
  const lng = Number(lngText);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return undefined;
  }
  return { lat, lng };
}

export function extractCoordinatesFromMapUrl(value) {
  const input = String(value ?? '');
  const pinMatch = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(input);
  if (pinMatch) {
    const parsed = validCoordinates(pinMatch[1], pinMatch[2]);
    if (parsed) return parsed;
  }
  try {
    const url = new URL(input);
    const decodedPath = decodeURIComponent(url.pathname).replace(/\+/g, ' ');
    const pathCoord =
      /\/maps\/(?:search|place)\/\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\/|$)/.exec(
        decodedPath
      );
    if (pathCoord) {
      const parsed = validCoordinates(pathCoord[1], pathCoord[2]);
      if (parsed) return parsed;
    }
    for (const key of ['query', 'q', 'll', 'center']) {
      const rawParam = url.searchParams.get(key);
      if (!rawParam) continue;
      const paramCoord =
        /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(
          rawParam.replace(/\+/g, ' ')
        );
      if (paramCoord) {
        const parsed = validCoordinates(paramCoord[1], paramCoord[2]);
        if (parsed) return parsed;
      }
    }
  } catch {
    // Fall through to @lat,lng check.
  }
  const atMatch = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(input);
  return atMatch ? validCoordinates(atMatch[1], atMatch[2]) : undefined;
}

function locationText(text, limit) {
  const value = text?.trim().replace(/\s+/g, ' ');
  if (!value || value.length > limit) return undefined;
  if (/^@?[-+]?\d+(?:\.\d+)?\s*,\s*[-+]?\d+(?:\.\d+)?$/.test(value)) {
    return undefined;
  }
  return value;
}

function looksLikeStreetAddress(value) {
  return (
    NUMBERED_STREET.test(value) ||
    NUMBERED_CHINESE_STREET.test(value) ||
    NAMED_STREET_PREFIX.test(value)
  );
}

export function splitVenueAndAddress(query) {
  const value = locationText(query, 662);
  if (!value) return null;
  for (const separator of value.matchAll(/^|[,，]\s*/gu)) {
    const address = value.slice(separator.index + separator[0].length);
    if (looksLikeStreetAddress(address)) {
      return {
        venue: locationText(value.slice(0, separator.index), 160),
        address: locationText(address, 500),
      };
    }
  }
  return { venue: locationText(value, 160) };
}

export function parseMapUrl(value) {
  const link = String(value ?? '').trim();
  if (link.length > 2000 || !/^https?:\/\//i.test(link)) return null;
  try {
    const { hostname, password, pathname, port, searchParams, username } =
      new URL(link);
    if (username || password || port) return null;
    const host = hostname.toLowerCase();
    const path = pathname.replace(/\/+$/, '');
    if (host === 'maps.apple.com') {
      if (path === '/place' || !path) {
        const address = searchParams.get('address');
        if (path === '/place' || address) {
          return {
            venue: locationText(
              searchParams.get('name') ?? searchParams.get('q'),
              160
            ),
            address: locationText(address, 500),
          };
        }
      }
      if (!path || path === '/search') {
        return splitVenueAndAddress(
          searchParams.get('query') ?? searchParams.get('q')
        );
      }
      return null;
    }
    if (!isOfficialGoogleMapsHost(host)) return null;
    const place = /^\/maps\/place\/([^/]+)/.exec(path);
    if (place) {
      return splitVenueAndAddress(
        decodeURIComponent(place[1].replace(/\+/g, ' '))
      );
    }
    if (
      path === '/maps/search' ||
      path === '/maps' ||
      (!path && host.startsWith('maps.'))
    ) {
      return splitVenueAndAddress(
        searchParams.get('query') ?? searchParams.get('q')
      );
    }
    return null;
  } catch {
    return null;
  }
}

export function parseGoogleMapsPaste(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return {};
  const urlMatch = URL_IN_TEXT.exec(trimmed);
  const extractedUrl = urlMatch?.[0]?.replace(/[),.;]+$/, '');

  if (extractedUrl && extractedUrl === trimmed) {
    const parsed = parseMapUrl(extractedUrl);
    return parsed
      ? { url: extractedUrl, location: parsed }
      : { url: extractedUrl };
  }

  const lines = trimmed
    .replace(URL_IN_TEXT, '')
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return extractedUrl ? { url: extractedUrl } : {};
  }

  let location = null;
  if (lines.length >= 2) {
    const first = locationText(lines[0], 160);
    const rest = locationText(lines.slice(1).join(', '), 500);
    if (first && looksLikeStreetAddress(first) && !rest) {
      location = { address: first };
    } else {
      location = { venue: first, address: rest };
    }
  } else {
    location = splitVenueAndAddress(lines[0]);
  }

  const fromUrl = extractedUrl ? parseMapUrl(extractedUrl) : null;
  const merged = {
    venue: location?.venue ?? fromUrl?.venue,
    address: location?.address ?? fromUrl?.address,
  };
  return {
    url: extractedUrl,
    location: merged.venue || merged.address ? merged : undefined,
  };
}

function decodeHtmlEntities(input) {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = Number.parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    });
}

function readMetaContent(html, attr, value) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const firstOrder = new RegExp(
    `<meta\\b[^>]*\\b${attr}=["']${escaped}["'][^>]*\\bcontent=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const secondOrder = new RegExp(
    `<meta\\b[^>]*\\bcontent=["']([^"']+)["'][^>]*\\b${attr}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const match = firstOrder.exec(html) ?? secondOrder.exec(html);
  if (!match?.[1]) return undefined;
  return decodeHtmlEntities(match[1]).trim().replace(/\s+/g, ' ');
}

export function extractGoogleMapsMetaFromHtml(html) {
  const rawTitle =
    readMetaContent(html, 'property', 'og:title') ??
    readMetaContent(html, 'itemprop', 'name');
  const cleanedTitle = rawTitle
    ?.replace(/\s*[-–—|]\s*Google\s*Maps\s*$/i, '')
    .trim();
  const title =
    cleanedTitle && !GENERIC_MAPS_TEXT.test(cleanedTitle)
      ? cleanedTitle
      : undefined;
  const description =
    readMetaContent(html, 'property', 'og:description') ??
    readMetaContent(html, 'itemprop', 'description');

  let venue;
  let address;

  if (title) {
    const parts = title
      .split(/\s*·\s*/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      venue = parts[0].slice(0, 160);
      const rest = parts.slice(1).join(', ').trim();
      if (rest && !GENERIC_MAPS_TEXT.test(rest)) {
        address = rest.slice(0, 500);
      }
    } else {
      const split = splitVenueAndAddress(title);
      venue = split?.venue;
      address = split?.address;
    }
  }

  if (!address && description) {
    const cleanedDesc = description.trim();
    if (
      cleanedDesc &&
      !GENERIC_MAPS_TEXT.test(cleanedDesc) &&
      !RATING_SUMMARY_TEXT.test(cleanedDesc)
    ) {
      const parts = cleanedDesc
        .split(/\s*·\s*/)
        .map((part) => part.trim())
        .filter((part) => part && !RATING_SUMMARY_TEXT.test(`${part} ·`));
      if (parts.length >= 2) {
        venue ??= parts[0].slice(0, 160);
        address = parts.slice(1).join(', ').slice(0, 500);
      } else if (parts.length === 1 && parts[0] !== venue) {
        const split = splitVenueAndAddress(parts[0]);
        if (split?.address) {
          venue ??= split.venue;
          address = split.address;
        } else if (venue && /[\d,]/.test(parts[0]) && parts[0].length <= 500) {
          address = parts[0];
        }
      }
    }
  }

  if (!venue && !address) return null;
  return {
    ...(venue ? { venue } : {}),
    ...(address ? { address } : {}),
  };
}
