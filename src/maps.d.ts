export interface MapLocation {
  venue?: string;
  address?: string;
}

export interface GoogleMapsPasteResult {
  url?: string;
  location?: MapLocation;
}

export function isOfficialGoogleMapsHost(hostname: string): boolean;
export function buildGoogleMapsSearchUrl(
  venue: string,
  address: string
): string | null;
export function googleMapsShareUrl(value: string): URL | null;
export function isGoogleMapsUrl(value: string): boolean;
export function extractCoordinatesFromMapUrl(
  value: string
): { lat: number; lng: number } | undefined;
export function splitVenueAndAddress(query: string | null): MapLocation | null;
export function parseMapUrl(value: string): MapLocation | null;
export function parseGoogleMapsPaste(raw: string): GoogleMapsPasteResult;
export function extractGoogleMapsMetaFromHtml(html: string): MapLocation | null;
