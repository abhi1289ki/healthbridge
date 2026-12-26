import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Navigation,
  Phone,
  Globe,
  ExternalLink,
  List,
  Map as MapIcon,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Star,
  Car,
  Footprints,
  TrainFront,
  Building2,
  CalendarCheck,
  Activity,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { Badge, EmptyState } from '../components/ui';
import {
  buildGoogleMapsDirectionsUrl,
  RealHospital,
  searchRealHospitals,
  TravelMode,
} from '../lib/realHospitals';

export const RealHospitalsPage: React.FC = () => {
  const [query, setQuery] = useState('Hyderabad');
  const [nameFilter, setNameFilter] = useState('');
  const [maxDistance, setMaxDistance] = useState(25);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [travelMode, setTravelMode] = useState<TravelMode>('driving');

  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null);
  const [selectedHospital, setSelectedHospital] = useState<RealHospital | null>(null);
  const [hospitals, setHospitals] = useState<RealHospital[]>([]);
  const [sourceNotice, setSourceNotice] = useState('');
  const [activeSource, setActiveSource] = useState<'google_places' | 'openstreetmap' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Auto-load real hospitals immediately on page open so users never see an empty screen
  useEffect(() => {
    runSearch({ query: 'Hyderabad' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runSearch = async (opts: { query?: string; origin?: { lat: number; lon: number } | null }) => {
    setLoading(true);
    setError('');
    try {
      const res = await searchRealHospitals({
        query: opts.query,
        origin: opts.origin ?? origin,
        radiusMeters: Math.min(maxDistance * 1000, 50000),
      });
      setHospitals(res.hospitals);
      setActiveSource(res.source);
      setSourceNotice(res.notice ?? '');
      if (res.hospitals[0]) setSelectedHospital(res.hospitals[0]);
      if (res.hospitals.length === 0 && !res.notice) {
        setError('No hospitals found for this search.');
      }
    } catch (err) {
      console.error(err);
      setError('Could not fetch live hospital data right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLocateMe = () => {
    setError('');
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser. Search by city or PIN code instead.');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setOrigin(coords);
        runSearch({ origin: coords });
      },
      () => {
        setLoading(false);
        setError('Location permission denied. Enter a city, area, or PIN code above to search real hospitals.');
      },
      { timeout: 10000 }
    );
  };

  const filtered = useMemo(() => {
    const q = nameFilter.trim().toLowerCase();
    return hospitals.filter((h) => {
      if (h.distanceKm !== undefined && h.distanceKm > maxDistance) return false;
      if (!q) return true;
      return h.name.toLowerCase().includes(q) || h.address.toLowerCase().includes(q);
    });
  }, [hospitals, nameFilter, maxDistance]);

  const mapCenter = selectedHospital
    ? { lat: selectedHospital.lat, lon: selectedHospital.lon }
    : origin ?? (filtered[0] ? { lat: filtered[0].lat, lon: filtered[0].lon } : null);

  return (
    <PublicLayout>
      <div className="bg-gradient-to-br from-navy-950 via-navy-900 to-teal-900 text-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge variant="teal" className="bg-teal-400/20 text-teal-200 border-teal-300/30 mb-3">
            Live Real-Data Discovery • Zero Fake Hospitals
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Find Real Hospitals Near You
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-300">
            Search actual hospitals by city, area, PIN code, or current location. Supports Google Places API (New) via Supabase Edge Functions and OpenStreetMap fallback with Google Maps directions.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {/* Search Bar */}
        <div className="hb-card p-5 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-end">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch({ query });
              }}
              className="flex-1 flex flex-col sm:flex-row gap-2"
            >
              <div className="flex-1">
                <label className="hb-label" htmlFor="real-hosp-q">Search City, Area, PIN Code, or Hospital Name</label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="real-hosp-q"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Hyderabad, 500001, Bangalore, Apollo…"
                    className="hb-input pl-10"
                  />
                </div>
              </div>
              <button type="submit" disabled={loading} className="hb-btn-navy px-6 py-2.5 sm:mt-6 whitespace-nowrap">
                {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Search
              </button>
            </form>
            <button
              type="button"
              disabled={loading}
              onClick={handleLocateMe}
              className="hb-btn-primary py-2.5 whitespace-nowrap"
            >
              <Navigation className="h-4 w-4" />
              Use Current Location
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={nameFilter}
                onChange={(e) => setNameFilter(e.target.value)}
                placeholder="Filter results by name…"
                className="hb-input py-1.5 text-xs w-48"
              />
              <select
                value={maxDistance}
                onChange={(e) => setMaxDistance(Number(e.target.value))}
                className="hb-input py-1.5 text-xs w-auto"
                aria-label="Maximum distance"
              >
                <option value={5}>Within 5 km</option>
                <option value={10}>Within 10 km</option>
                <option value={25}>Within 25 km</option>
                <option value={50}>Within 50 km</option>
              </select>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {(
                  [
                    ['driving', 'Drive', <Car key="c" className="h-3.5 w-3.5" />],
                    ['walking', 'Walk', <Footprints key="w" className="h-3.5 w-3.5" />],
                    ['transit', 'Transit', <TrainFront key="t" className="h-3.5 w-3.5" />],
                  ] as const
                ).map(([m, label, icon]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTravelMode(m)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                      travelMode === m ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-navy-900'
                    }`}
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'list' ? 'bg-teal-600 text-white' : 'text-slate-600'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'map' ? 'bg-teal-600 text-white' : 'text-slate-600'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" /> Map
              </button>
            </div>
          </div>
        </div>

        {/* Data Accuracy & Source Notice */}
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs text-teal-900 flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
          <span>
            <strong>Data Accuracy Notice:</strong>{' '}
            {sourceNotice ||
              'Google Maps and OpenStreetMap return real hospital locations only—not verified doctor lists or live OP appointment availability. Always check each hospital’s official website or phone number for verified doctors and appointments.'}
          </span>
        </div>

        {error && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Map View */}
        {viewMode === 'map' && mapCenter && (
          <div className="hb-card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3 flex items-center justify-between text-xs">
              <span className="font-bold text-navy-900">
                {selectedHospital ? selectedHospital.name : 'Map View'}
              </span>
              <span className="text-slate-500 tabular-nums">
                {mapCenter.lat.toFixed(5)}, {mapCenter.lon.toFixed(5)}
              </span>
            </div>
            <iframe
              title="Real Hospital Location Map"
              className="h-[420px] w-full border-0"
              loading="lazy"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${mapCenter.lon - 0.04}%2C${mapCenter.lat - 0.03}%2C${mapCenter.lon + 0.04}%2C${mapCenter.lat + 0.03}&layer=mapnik&marker=${mapCenter.lat}%2C${mapCenter.lon}`}
            />
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="hb-card p-12 text-center text-sm font-semibold text-navy-900">
            <RefreshCw className="mx-auto h-6 w-6 text-teal-600 animate-spin mb-2" />
            Discovering real hospitals…
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="Search real hospitals worldwide"
            description="Click Use Current Location or enter a city, area, or PIN code above to discover real hospital locations, contact info, and directions."
          />
        ) : (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-500">
              Showing <strong className="text-navy-900">{filtered.length}</strong> real hospital{filtered.length === 1 ? '' : 's'}
              {activeSource && (
                <span>
                  {' '}• Source: <strong>{activeSource === 'google_places' ? 'Google Places API (New)' : 'OpenStreetMap'}</strong>
                </span>
              )}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {filtered.map((h) => (
                <div
                  key={h.id}
                  className={`hb-card p-5 flex flex-col gap-3 cursor-pointer ${
                    selectedHospital?.id === h.id ? 'border-teal-400 ring-1 ring-teal-200' : ''
                  }`}
                  onClick={() => setSelectedHospital(h)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold text-navy-900">{h.name}</h2>
                      <p className="mt-1 flex items-start gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                        <span>{h.address}</span>
                      </p>
                    </div>
                    {typeof h.distanceKm === 'number' && (
                      <Badge variant="navy">{h.distanceKm.toFixed(2)} km</Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant={h.sourceName === 'Google Places API (New)' ? 'teal' : 'slate'}>
                      {h.sourceName}
                    </Badge>
                    {h.rating ? (
                      <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {h.rating.toFixed(1)} ({h.reviewCount ?? 0} reviews)
                      </span>
                    ) : (
                      <span className="text-slate-400">Rating: Not verified</span>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-teal-600" />
                      {h.phone ? (
                        <a href={`tel:${h.phone}`} className="font-semibold text-navy-900 hover:underline">
                          {h.phone}
                        </a>
                      ) : (
                        <span className="text-slate-400">Phone not provided</span>
                      )}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-teal-600" />
                      {h.website ? (
                        <a
                          href={h.website}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-teal-700 hover:underline truncate"
                        >
                          Official Website (Doctors &amp; Booking)
                        </a>
                      ) : (
                        <span className="text-slate-400">Website not provided</span>
                      )}
                    </p>
                  </div>

                  <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                    <a
                      href={buildGoogleMapsDirectionsUrl(h.lat, h.lon, travelMode, origin)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="hb-btn-primary py-2 text-xs flex-1"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Get Directions ({travelMode})
                    </a>
                    <Link
                      to="/book-op"
                      onClick={(e) => e.stopPropagation()}
                      className="hb-btn-navy py-2 text-xs"
                    >
                      <CalendarCheck className="h-3.5 w-3.5" />
                      Appointments
                    </Link>
                    <Link
                      to="/live-queue"
                      onClick={(e) => e.stopPropagation()}
                      className="hb-btn-secondary py-2 text-xs"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      Live Queue
                    </Link>
                    {h.googleMapsUri && (
                      <a
                        href={h.googleMapsUri}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="hb-btn-secondary py-2 text-xs"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Google Maps
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
};
