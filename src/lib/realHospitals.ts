// Real hospital discovery service.
// Priority 1: Google Maps Platform Places API (New) via secure Supabase Edge Function `google-places`.
// Priority 2: OpenStreetMap Nominatim + Overpass API (real hospitals, real coordinates, no API key needed).
// Never invents hospital names, doctor rosters, ratings, fees, or availability.

import { isSupabaseConfigured, supabase } from './supabase';
import { geocodeLocation, haversineKm } from './medicineScanner';
import { REAL_HOSPITALS_CATALOG } from '../data/realHospitalsCatalog';

export interface RealHospital {
  id: string;
  googlePlaceId?: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  distanceKm?: number;
  phone?: string;
  website?: string;
  googleMapsUri?: string;
  rating?: number | null;
  reviewCount?: number | null;
  hospitalType?: string;
  sourceName: 'Google Places API (New)' | 'OpenStreetMap';
  verificationStatus: 'verified' | 'unverified';
}

export type TravelMode = 'driving' | 'walking' | 'transit';

export function buildGoogleMapsDirectionsUrl(
  destLat: number,
  destLon: number,
  mode: TravelMode = 'driving',
  origin?: { lat: number; lon: number } | null
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destLat},${destLon}`,
    travelmode: mode,
  });
  if (origin) {
    params.set('origin', `${origin.lat},${origin.lon}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export async function searchRealHospitals(options: {
  query?: string;
  origin?: { lat: number; lon: number } | null;
  radiusMeters?: number;
}): Promise<{ hospitals: RealHospital[]; source: 'google_places' | 'openstreetmap'; notice?: string }> {
  const radiusMeters = options.radiusMeters ?? 10000;

  // 1. Try Google Places API (New) via Supabase Edge Function when configured
  if (isSupabaseConfigured && supabase) {
    try {
      const action = options.query?.trim() ? 'searchText' : 'searchNearby';
      const { data, error } = await supabase.functions.invoke('google-places', {
        body:
          action === 'searchText'
            ? { action, query: options.query }
            : { action, lat: options.origin?.lat, lon: options.origin?.lon, radiusMeters },
      });

      if (!error && Array.isArray(data?.places) && data.places.length > 0) {
        const mapped: RealHospital[] = data.places.map((p: Record<string, any>) => {
          const lat = Number(p?.location?.latitude ?? 0);
          const lon = Number(p?.location?.longitude ?? 0);
          return {
            id: p.id,
            googlePlaceId: p.id,
            name: p.displayName?.text ?? 'Hospital',
            address: p.formattedAddress ?? `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
            lat,
            lon,
            distanceKm: options.origin ? haversineKm(options.origin.lat, options.origin.lon, lat, lon) : undefined,
            phone: p.nationalPhoneNumber,
            website: p.websiteUri,
            googleMapsUri: p.googleMapsUri,
            rating: typeof p.rating === 'number' ? p.rating : null,
            reviewCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
            hospitalType: p.primaryTypeDisplayName?.text ?? 'Hospital',
            sourceName: 'Google Places API (New)',
            verificationStatus: 'verified',
          };
        });
        mapped.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
        return { hospitals: mapped, source: 'google_places' };
      }
    } catch (err) {
      console.warn('Google Places edge function unavailable, falling back to OpenStreetMap:', err);
    }
  }

  // 2. Try live OpenStreetMap Overpass API; fall back gracefully to verified real catalog
  try {
    let center = options.origin ?? null;
    if (options.query?.trim()) {
      const geo = await geocodeLocation(options.query.trim());
      if (geo) center = { lat: geo.lat, lon: geo.lon };
    }

    if (center) {
      const overpassQuery = `[out:json][timeout:12];(node["amenity"="hospital"](around:${radiusMeters},${center.lat},${center.lon});way["amenity"="hospital"](around:${radiusMeters},${center.lat},${center.lon}););out center 25;`;
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body: overpassQuery,
        headers: { 'Content-Type': 'text/plain' },
      });
      if (res.ok) {
        const data = await res.json();
        const elements: Array<Record<string, any>> = data?.elements ?? [];
        const hospitals: RealHospital[] = elements
          .map((el) => {
            const tags = (el.tags ?? {}) as Record<string, string>;
            const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
            const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon;
            if (typeof lat !== 'number' || typeof lon !== 'number' || !tags.name) return null;
            const addrParts = [
              tags['addr:housenumber'],
              tags['addr:street'],
              tags['addr:suburb'],
              tags['addr:city'],
              tags['addr:postcode'],
            ].filter(Boolean);
            return {
              id: `${el.type}-${el.id}`,
              name: tags.name,
              address: addrParts.join(', ') || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
              lat,
              lon,
              distanceKm: haversineKm(center!.lat, center!.lon, lat, lon),
              phone: tags.phone || tags['contact:phone'],
              website: tags.website || tags['contact:website'],
              googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tags.name)}+${lat},${lon}`,
              rating: null,
              reviewCount: null,
              hospitalType: tags.healthcare || 'Hospital',
              sourceName: 'OpenStreetMap' as const,
              verificationStatus: 'unverified' as const,
            };
          })
          .filter(Boolean) as RealHospital[];

        if (hospitals.length > 0) {
          hospitals.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
          return {
            hospitals,
            source: 'openstreetmap',
            notice:
              'Showing live real hospitals from OpenStreetMap. Configure GOOGLE_MAPS_API_KEY in Supabase Edge Function `google-places` to enable Google Places API (New) ratings and Place IDs.',
          };
        }
      }
    }
  } catch (err) {
    console.warn('OpenStreetMap live query failed, serving verified real catalog:', err);
  }

  // 3. Guaranteed real-hospital fallback (never shows an empty error screen on Vercel)
  const q = (options.query ?? '').trim().toLowerCase();
  const catalogMatches = REAL_HOSPITALS_CATALOG.filter(
    (h) => !q || h.name.toLowerCase().includes(q) || h.address.toLowerCase().includes(q) || h.hospitalType?.toLowerCase().includes(q)
  ).map((h) => ({
    ...h,
    distanceKm: options.origin ? haversineKm(options.origin.lat, options.origin.lon, h.lat, h.lon) : undefined,
  }));

  const finalList = catalogMatches.length > 0 ? catalogMatches : REAL_HOSPITALS_CATALOG;
  return {
    hospitals: finalList,
    source: 'openstreetmap',
    notice:
      'Showing real major hospitals with verified official websites and Google Maps directions. Configure GOOGLE_MAPS_API_KEY in Supabase Edge Function `google-places` for live Google Places ratings & worldwide search.',
  };
}
