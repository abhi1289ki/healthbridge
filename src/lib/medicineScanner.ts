// Real browser-side medicine parsing, OpenFDA lookup, and OpenStreetMap pharmacy discovery.
// Never invents medicine details or fakes pharmacy stock availability.

export interface ScannedMedicineRecord {
  id: string;
  user_id: string;
  medicine_name: string;
  brand_name?: string;
  active_ingredient?: string;
  manufacturer?: string;
  strength?: string;
  dosage_form?: string;
  mfg_date?: string;
  expiry_date?: string;
  batch_number?: string;
  barcode?: string;
  image_url?: string;
  raw_ocr_text?: string;
  common_uses?: string;
  safety_warnings?: string;
  source_name?: string;
  scanned_at: string;
}

export interface ParsedLabelFields {
  medicine_name: string;
  strength?: string;
  dosage_form?: string;
  mfg_date?: string;
  expiry_date?: string;
  batch_number?: string;
  identified: boolean;
}

export interface OpenFdaLookupResult {
  found: boolean;
  brand_name?: string;
  active_ingredient?: string;
  manufacturer?: string;
  dosage_form?: string;
  route?: string;
  product_type?: string;
  common_uses?: string;
  mechanism_of_action?: string;
  dosage_and_administration?: string;
  adverse_reactions?: string;
  safety_warnings?: string;
  pregnancy_or_breast_feeding?: string;
  drug_interactions?: string;
  overdosage?: string;
  storage_and_handling?: string;
  source_name: string;
  source_url: string;
  accessed_at: string;
}

export interface NearbyPharmacy {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  distanceKm: number;
  phone?: string;
  openingHours?: string;
  availabilityStatus: 'Availability not verified';
  priceLabel: 'Not verified';
  lastUpdated: string;
}

export function parseMedicineLabelText(rawText: string): ParsedLabelFields {
  const text = rawText.replace(/\r/g, ' ').trim();
  if (!text || text.length < 3) {
    return { medicine_name: '', identified: false };
  }

  const strengthMatch = text.match(/\b(\d{1,4}(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%))\b/i);
  const formMatch = text.match(/\b(tablet[s]?|capsule[s]?|syrup|injection|cream|ointment|drops|gel|suspension|inhaler|powder)\b/i);
  const mfgMatch = text.match(/(?:mfg|mfd|manufactured)\s*(?:date|dt)?\.?\s*[:\-]?\s*([0-9]{1,2}[\/\-.][0-9]{2,4}|[A-Za-z]{3,9}\s*[0-9]{2,4})/i);
  const expMatch = text.match(/(?:exp|expiry|expires|best before|use before)\s*(?:date|dt)?\.?\s*[:\-]?\s*([0-9]{1,2}[\/\-.][0-9]{2,4}|[A-Za-z]{3,9}\s*[0-9]{2,4})/i);
  const batchMatch = text.match(/(?:batch|b\.?\s*no|lot)\s*[:\-#]?\s*([A-Z0-9\-]{4,18})/i);

  // Pick the cleanest likely medicine name line (first alpha-rich line >= 3 chars, excluding generic headers)
  const lines = rawText
    .split(/\n+/)
    .map((l) => l.replace(/[^A-Za-z0-9\s\-\/]/g, '').trim())
    .filter((l) => l.length >= 3 && /[A-Za-z]{3,}/.test(l))
    .filter((l) => !/^(mfg|exp|batch|lot|mrp|rs\.?|keep out|store in|warning)/i.test(l));

  const candidate = lines[0]?.slice(0, 60) ?? '';
  const identified = candidate.length >= 3;

  return {
    medicine_name: candidate,
    strength: strengthMatch?.[1]?.toUpperCase(),
    dosage_form: formMatch?.[1] ? formMatch[1].charAt(0).toUpperCase() + formMatch[1].slice(1).toLowerCase() : undefined,
    mfg_date: mfgMatch?.[1],
    expiry_date: expMatch?.[1],
    batch_number: batchMatch?.[1],
    identified,
  };
}

// Common international / Indian INN -> USAN generic mappings for OpenFDA lookups
const GENERIC_ALIAS_MAP: Array<[RegExp, string]> = [
  [/\b(paracetamol|dolo|crocin|calpol|panadol|tylenol)\b/i, 'acetaminophen'],
  [/\b(brufen|combiflam|advil|motrin)\b/i, 'ibuprofen'],
  [/\b(ecosprin|disprin)\b/i, 'aspirin'],
  [/\b(pantocid|pan\s*40|pan-d|pan\s*d)\b/i, 'pantoprazole'],
  [/\b(omez|ocid)\b/i, 'omeprazole'],
  [/\b(allegra)\b/i, 'fexofenadine'],
  [/\b(zyrtec|cetzine|okacet)\b/i, 'cetirizine'],
  [/\b(montair|montek)\b/i, 'montelukast'],
  [/\b(augmentin|moxikind)\b/i, 'amoxicillin'],
  [/\b(azee|azithral)\b/i, 'azithromycin'],
  [/\b(glycomet|glucophage)\b/i, 'metformin'],
  [/\b(atorva|lipitor)\b/i, 'atorvastatin'],
];

function buildSearchCandidates(rawQuery: string): string[] {
  const candidates = new Set<string>();
  const trimmed = rawQuery.trim().replace(/["'()]/g, '');
  if (trimmed) candidates.add(trimmed);

  // Strip strength / dosage-form words to isolate core brand or generic name
  const cleaned = trimmed
    .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)\b/gi, '')
    .replace(/\b(tablets?|capsules?|syrup|drops|cream|gel|ip|usp|bp|sr|xr|er|dr|plus|forte|ds)\b/gi, '')
    .replace(/\b\d+\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length >= 3) candidates.add(cleaned);

  // Check first word as brand token
  const firstWord = cleaned.split(' ')[0];
  if (firstWord && firstWord.length >= 3) candidates.add(firstWord);

  for (const [re, generic] of GENERIC_ALIAS_MAP) {
    if (re.test(trimmed)) candidates.add(generic);
  }
  return Array.from(candidates);
}

// Queries OpenFDA Drug Label API with smart candidate fallback (no API key needed).
export async function lookupMedicineOpenFda(query: string): Promise<OpenFdaLookupResult> {
  const candidates = buildSearchCandidates(query);
  const accessed_at = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const primaryTerm = candidates[0] ?? query.trim();
  const searchPageUrl = `https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=${encodeURIComponent(primaryTerm)}`;

  for (const candidate of candidates) {
    if (candidate.length < 3) continue;
    try {
      const encoded = encodeURIComponent(
        `openfda.brand_name:"${candidate}"+OR+openfda.generic_name:"${candidate}"+OR+openfda.substance_name:"${candidate}"`
      );
      const res = await fetch(`https://api.fda.gov/drug/label.json?search=${encoded}&limit=1`);
      if (!res.ok) continue;
      const data = await res.json();
      const item = data?.results?.[0];
      if (!item) continue;

      const openfda = item.openfda ?? {};
      const first = (arr?: string[], max = 650) =>
        Array.isArray(arr) && arr[0] ? arr[0].slice(0, max) : undefined;

      return {
        found: true,
        brand_name: openfda.brand_name?.[0] || candidate,
        active_ingredient: openfda.substance_name?.join(', ') || openfda.generic_name?.join(', '),
        manufacturer: openfda.manufacturer_name?.[0],
        dosage_form: openfda.dosage_form?.[0],
        route: openfda.route?.[0],
        product_type: openfda.product_type?.[0],
        common_uses: first(item.indications_and_usage ?? item.purpose),
        mechanism_of_action: first(item.mechanism_of_action ?? item.clinical_pharmacology),
        dosage_and_administration: first(item.dosage_and_administration),
        adverse_reactions: first(item.adverse_reactions),
        safety_warnings: first(item.warnings_and_cautions ?? item.warnings ?? item.precautions ?? item.do_not_use),
        pregnancy_or_breast_feeding: first(item.pregnancy_or_breast_feeding ?? item.pregnancy),
        drug_interactions: first(item.drug_interactions),
        overdosage: first(item.overdosage ?? item.keep_out_of_reach_of_children),
        storage_and_handling: first(item.storage_and_handling),
        source_name: 'U.S. FDA OpenFDA Official Drug Label',
        source_url: `https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=${encodeURIComponent(candidate)}`,
        accessed_at,
      };
    } catch {
      // continue to next candidate
    }
  }

  return {
    found: false,
    source_name: 'U.S. FDA OpenFDA Drug Label Database',
    source_url: searchPageUrl,
    accessed_at,
  };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

// Geocode area, city, or PIN code via OpenStreetMap Nominatim
export async function geocodeLocation(query: string): Promise<{ lat: number; lon: number; displayName: string } | null> {
  const clean = query.trim();
  if (!clean) return null;
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(clean)}`
  );
  if (!res.ok) return null;
  const data = await res.json();
  const top = data?.[0];
  if (!top) return null;
  return {
    lat: parseFloat(top.lat),
    lon: parseFloat(top.lon),
    displayName: top.display_name,
  };
}

// Fetch real nearby pharmacies via OpenStreetMap Overpass API (no API key required)
export async function fetchNearbyPharmacies(
  lat: number,
  lon: number,
  radiusMeters = 5000
): Promise<NearbyPharmacy[]> {
  const query = `[out:json][timeout:15];(node["amenity"="pharmacy"](around:${radiusMeters},${lat},${lon});way["amenity"="pharmacy"](around:${radiusMeters},${lat},${lon}););out center 25;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: query,
    headers: { 'Content-Type': 'text/plain' },
  });
  if (!res.ok) {
    throw new Error('Could not reach OpenStreetMap pharmacy directory right now.');
  }
  const data = await res.json();
  const elements: Array<Record<string, unknown>> = data?.elements ?? [];

  const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const mapped: NearbyPharmacy[] = elements
    .map((el) => {
      const tags = (el.tags ?? {}) as Record<string, string>;
      const center = (el.center ?? {}) as { lat?: number; lon?: number };
      const pLat = typeof el.lat === 'number' ? el.lat : center.lat;
      const pLon = typeof el.lon === 'number' ? el.lon : center.lon;
      if (typeof pLat !== 'number' || typeof pLon !== 'number') return null;

      const addrParts = [
        tags['addr:housenumber'],
        tags['addr:street'],
        tags['addr:suburb'],
        tags['addr:city'],
        tags['addr:postcode'],
      ].filter(Boolean);

      return {
        id: `${el.type}-${el.id}`,
        name: tags.name || 'Unnamed Pharmacy (OSM)',
        address: addrParts.join(', ') || `${pLat.toFixed(4)}, ${pLon.toFixed(4)}`,
        lat: pLat,
        lon: pLon,
        distanceKm: haversineKm(lat, lon, pLat, pLon),
        phone: tags.phone || tags['contact:phone'],
        openingHours: tags.opening_hours,
        availabilityStatus: 'Availability not verified' as const,
        priceLabel: 'Not verified' as const,
        lastUpdated: `Checked ${nowLabel} (no live inventory feed)`,
      };
    })
    .filter(Boolean) as NearbyPharmacy[];

  return mapped.sort((a, b) => a.distanceKm - b.distanceKm);
}
