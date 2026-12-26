import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Phone,
  BedDouble,
  ShieldCheck,
  CalendarPlus,
  ArrowRight,
  Stethoscope,
  Layers,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { PublicLayout } from '../components/PublicLayout';
import { Badge, EmptyState, HospitalLogo, StarRating } from '../components/ui';
import { CITIES, SPECIALTIES } from '../data/seedData';

export const HospitalsPage: React.FC = () => {
  const { store, getDoctorsForHospital } = useHealthBridge();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [city, setCity] = useState('All');
  const [specialty, setSpecialty] = useState('All');
  const [emergencyOnly, setEmergencyOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return store.hospitals.filter((h) => {
      if (city !== 'All' && h.city !== city) return false;
      if (specialty !== 'All' && !h.specialties.includes(specialty)) return false;
      if (emergencyOnly && !h.emergency_available) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.city.toLowerCase().includes(q) ||
        h.location.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q) ||
        h.specialties.some((s) => s.toLowerCase().includes(q)) ||
        h.departments.some((d) => d.toLowerCase().includes(q)) ||
        h.facilities.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [store.hospitals, query, city, specialty, emergencyOnly]);

  return (
    <PublicLayout>
      <div className="bg-navy-900 text-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-300">Hospital Directory</p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold">Explore Registered Hospitals</h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-300">
            Search by hospital name, location, or specialty. Open any hospital profile to view its departments, doctors, fees, and reviews.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Filters */}
        <div className="hb-card p-4 sm:p-5 mb-8 grid gap-3 md:grid-cols-12 items-end">
          <div className="md:col-span-5">
            <label className="hb-label" htmlFor="hosp-search">Search by Name, Location, or Specialty</label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                id="hosp-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Crestview, Metro City, Cardiology, NICU…"
                className="hb-input pl-10"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="hb-label" htmlFor="hosp-city">City</label>
            <select id="hosp-city" value={city} onChange={(e) => setCity(e.target.value)} className="hb-input">
              <option value="All">All Cities</option>
              {Array.from(new Set([...CITIES, ...store.hospitals.map((h) => h.city)])).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="hb-label" htmlFor="hosp-spec">Specialty</label>
            <select id="hosp-spec" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="hb-input">
              <option value="All">All Specialties</option>
              {SPECIALTIES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-navy-900 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={emergencyOnly}
                onChange={(e) => setEmergencyOnly(e.target.checked)}
                className="accent-teal-600 h-4 w-4"
              />
              24/7 Emergency
            </label>
          </div>
        </div>

        <p className="mb-4 text-sm font-medium text-slate-500">
          Showing <strong className="text-navy-900">{filtered.length}</strong> registered fictional hospital{filtered.length === 1 ? '' : 's'}
        </p>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title="No hospitals match your filters"
            description="Try clearing a filter or searching with another name, city, or specialty."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCity('All');
                  setSpecialty('All');
                  setEmergencyOnly(false);
                }}
                className="hb-btn-secondary"
              >
                Reset Filters
              </button>
            }
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {filtered.map((h) => {
              const affiliatedDocs = getDoctorsForHospital(h.id);
              const reviewCount = store.reviews.filter((r) => r.hospital_id === h.id).length;
              return (
                <div key={h.id} className="hb-card overflow-hidden flex flex-col">
                  <Link to={`/hospitals/${h.id}`} className="relative h-48 overflow-hidden bg-navy-900 block group">
                    <img
                      src={h.image_url || '/images/hospital-card.jpg'}
                      alt={h.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      {h.is_verified && (
                        <Badge variant="teal" className="bg-white/95">
                          <ShieldCheck className="h-3.5 w-3.5" /> Verified (Demo)
                        </Badge>
                      )}
                      {h.emergency_available && (
                        <Badge variant="green" className="bg-white/95">
                          24/7 ER
                        </Badge>
                      )}
                    </div>
                  </Link>

                  <div className="p-6 flex flex-1 flex-col">
                    <div className="flex items-start gap-3.5">
                      <HospitalLogo name={h.name} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/hospitals/${h.id}`}
                            className="text-lg font-extrabold text-navy-900 hover:text-teal-700 transition leading-snug"
                          >
                            {h.name}
                          </Link>
                          <StarRating rating={h.rating} count={reviewCount} />
                        </div>
                        <p className="mt-1 flex items-start gap-1 text-xs text-slate-500">
                          <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                          <span>{h.address}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 inline-flex items-center gap-1">
                        <Layers className="h-3 w-3 text-teal-600" /> Available Departments
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(h.departments.length > 0 ? h.departments : h.specialties).slice(0, 4).map((d) => (
                          <Badge key={d} variant="navy">{d}</Badge>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        Specialties &amp; Facilities
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {h.specialties.slice(0, 3).map((s) => (
                          <Badge key={s} variant="teal">{s}</Badge>
                        ))}
                        {h.facilities.slice(0, 2).map((f) => (
                          <Badge key={f} variant="slate">{f}</Badge>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-semibold text-navy-900">
                        <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
                        {affiliatedDocs.length} Doctor{affiliatedDocs.length === 1 ? '' : 's'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BedDouble className="h-3.5 w-3.5 text-navy-700" />
                        {h.beds_count} beds
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-teal-600" />
                        {h.phone}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link to={`/hospitals/${h.id}`} className="hb-btn-navy flex-1 py-2 text-xs">
                        View Hospital Profile
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link to={`/book-op?hospital=${h.id}`} className="hb-btn-primary py-2 text-xs">
                        <CalendarPlus className="h-4 w-4" />
                        Book OP
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
};
