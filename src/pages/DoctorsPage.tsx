import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Building2, Clock, Globe, CalendarPlus, Award, MapPin, Star } from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { PublicLayout } from '../components/PublicLayout';
import { Avatar, Badge, EmptyState, StarRating } from '../components/ui';
import { SPECIALTIES } from '../data/seedData';
import { formatCurrency } from '../lib/utils';

export const DoctorsPage: React.FC = () => {
  const { store, getHospitalsForDoctor } = useHealthBridge();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [specialty, setSpecialty] = useState(searchParams.get('specialty') ?? 'All');
  const [hospitalId, setHospitalId] = useState(searchParams.get('hospital') ?? 'All');
  const [availableOnly, setAvailableOnly] = useState(false);

  const doctorsWithHospitals = useMemo(
    () =>
      store.doctors
        .map((doctor) => ({
          doctor,
          affiliations: getHospitalsForDoctor(doctor.id),
        }))
        // Never display a doctor without at least one associated hospital
        .filter((entry) => entry.affiliations.length > 0),
    [store.doctors, getHospitalsForDoctor]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return doctorsWithHospitals.filter(({ doctor, affiliations }) => {
      if (specialty !== 'All' && doctor.specialization !== specialty) return false;
      if (hospitalId !== 'All' && !affiliations.some((a) => a.hospital.id === hospitalId)) {
        return false;
      }
      if (
        availableOnly &&
        !affiliations.some((a) =>
          hospitalId === 'All' ? a.affiliation.is_available : a.hospital.id === hospitalId && a.affiliation.is_available
        )
      ) {
        return false;
      }
      if (!q) return true;
      const hospMatch = affiliations.some(
        ({ hospital, affiliation }) =>
          hospital.name.toLowerCase().includes(q) ||
          hospital.city.toLowerCase().includes(q) ||
          affiliation.department.toLowerCase().includes(q)
      );
      return (
        doctor.full_name.toLowerCase().includes(q) ||
        doctor.specialization.toLowerCase().includes(q) ||
        doctor.qualifications.toLowerCase().includes(q) ||
        hospMatch
      );
    });
  }, [doctorsWithHospitals, query, specialty, hospitalId, availableOnly]);

  return (
    <PublicLayout>
      <div className="bg-navy-900 text-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-300">Doctor Directory</p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold">Connect With Specialist Doctors</h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-300">
            Every doctor lists their verified hospital affiliation, address, rating, departments, fees, and live availability. Click any hospital name to view its full profile.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="hb-card p-4 sm:p-5 mb-8 grid gap-3 md:grid-cols-12 items-end">
          <div className="md:col-span-4">
            <label className="hb-label" htmlFor="doc-search">Search Doctors or Hospitals</label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                id="doc-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Doctor name, specialty, hospital, department…"
                className="hb-input pl-10"
              />
            </div>
          </div>
          <div className="md:col-span-3">
            <label className="hb-label" htmlFor="doc-spec">Specialization</label>
            <select id="doc-spec" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="hb-input">
              <option value="All">All Specialties</option>
              {SPECIALTIES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="hb-label" htmlFor="doc-hosp">Filter by Hospital</label>
            <select id="doc-hosp" value={hospitalId} onChange={(e) => setHospitalId(e.target.value)} className="hb-input">
              <option value="All">All Hospitals</option>
              {store.hospitals.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-navy-900 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="accent-teal-600 h-4 w-4"
              />
              Available Now
            </label>
          </div>
        </div>

        <p className="mb-4 text-sm font-medium text-slate-500">
          Showing <strong className="text-navy-900">{filtered.length}</strong> fictional specialist{filtered.length === 1 ? '' : 's'} with active hospital affiliations
        </p>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title={
              doctorsWithHospitals.length === 0
                ? 'No verified real doctors loaded yet'
                : 'No doctors found'
            }
            description={
              doctorsWithHospitals.length === 0
                ? 'All fictional sample doctors have been removed. Connect Supabase and import verified doctor profiles with official hospital source URLs into the doctors and doctor_hospitals tables.'
                : 'Adjust your specialty, hospital, or search terms to view matching verified specialists.'
            }
            action={
              doctorsWithHospitals.length === 0 ? (
                <Link to="/real-hospitals" className="hb-btn-primary">
                  Find Real Hospitals
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSpecialty('All');
                    setHospitalId('All');
                    setAvailableOnly(false);
                  }}
                  className="hb-btn-secondary"
                >
                  Reset Filters
                </button>
              )
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {filtered.map(({ doctor, affiliations }) => {
              const displayedAffiliations =
                hospitalId === 'All'
                  ? affiliations
                  : affiliations.filter((a) => a.hospital.id === hospitalId);
              const primaryAff = displayedAffiliations[0] ?? affiliations[0];

              return (
                <div key={doctor.id} className="hb-card p-6 flex flex-col">
                  <div className="flex items-start gap-4">
                    <Avatar name={doctor.full_name} size="xl" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h2 className="text-lg font-extrabold text-navy-900 leading-snug">
                            {doctor.full_name}
                          </h2>
                          <p className="text-xs font-bold text-teal-700 mt-0.5">
                            {doctor.specialization}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{doctor.qualifications}</p>
                        </div>
                        <StarRating rating={doctor.rating} />
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Award className="h-3.5 w-3.5 text-teal-600" />
                          {doctor.experience_years} yrs experience
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-3.5 w-3.5 text-teal-600" />
                          {doctor.languages.join(', ')}
                        </span>
                        <Badge variant={affiliations.length > 1 ? 'teal' : 'navy'}>
                          {affiliations.length} Hospital{affiliations.length === 1 ? '' : 's'}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 leading-relaxed">{doctor.bio}</p>

                  {/* Hospital Affiliations (Required on every doctor profile) */}
                  <div className="mt-4 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Associated Hospital{displayedAffiliations.length > 1 ? 's' : ''} &amp; Schedule
                    </p>
                    {displayedAffiliations.map(({ hospital, affiliation }) => (
                      <div
                        key={affiliation.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/hospitals/${hospital.id}`}
                              className="inline-flex items-center gap-1.5 text-sm font-bold text-navy-900 hover:text-teal-700 hover:underline"
                            >
                              <Building2 className="h-4 w-4 text-teal-600 shrink-0" />
                              {hospital.name}
                            </Link>
                            <p className="mt-0.5 flex items-start gap-1 text-[11px] text-slate-500">
                              <MapPin className="h-3 w-3 text-slate-400 shrink-0 mt-0.5" />
                              <span>{hospital.address}</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {hospital.rating.toFixed(1)}
                            </span>
                            <Badge variant={affiliation.is_available ? 'green' : 'amber'}>
                              {affiliation.is_available ? 'Available' : 'Next Slot'}
                            </Badge>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-teal-800">{affiliation.department}</p>
                            <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {affiliation.availability_days.join(', ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-extrabold text-navy-900 tabular-nums">
                              {formatCurrency(affiliation.consultation_fee)}
                            </span>
                            <Link
                              to={`/book-op?hospital=${hospital.id}&doctor=${doctor.id}`}
                              className="hb-btn-primary py-1.5 px-3 text-xs"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" />
                              Book Here
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {primaryAff && hospitalId === 'All' && (
                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Specialties at {primaryAff.hospital.name}:{' '}
                        <strong className="text-navy-800">
                          {primaryAff.hospital.specialties.slice(0, 3).join(', ')}
                        </strong>
                      </span>
                      <Link
                        to={`/hospitals/${primaryAff.hospital.id}`}
                        className="font-bold text-teal-700 hover:underline shrink-0 ml-2"
                      >
                        Hospital Profile →
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
};
