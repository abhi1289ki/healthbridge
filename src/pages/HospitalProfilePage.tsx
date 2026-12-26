import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Phone,
  Mail,
  BedDouble,
  ShieldCheck,
  Star,
  CalendarPlus,
  Clock,
  Award,
  Globe,
  Building2,
  Stethoscope,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { PublicLayout } from '../components/PublicLayout';
import { Avatar, Badge, EmptyState, HospitalLogo, StarRating } from '../components/ui';
import { formatCurrency, formatDate } from '../lib/utils';

export const HospitalProfilePage: React.FC = () => {
  const { hospitalId } = useParams<{ hospitalId: string }>();
  const { store, currentUser, getDoctorsForHospital, addReview, notify } = useHealthBridge();

  const [specFilter, setSpecFilter] = useState('All');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const hospital = useMemo(
    () => store.hospitals.find((h) => h.id === hospitalId) ?? null,
    [store.hospitals, hospitalId]
  );

  const affiliatedDoctors = useMemo(
    () => (hospital ? getDoctorsForHospital(hospital.id) : []),
    [hospital, getDoctorsForHospital]
  );

  const filteredDoctors = useMemo(
    () =>
      affiliatedDoctors.filter(
        ({ doctor }) => specFilter === 'All' || doctor.specialization === specFilter
      ),
    [affiliatedDoctors, specFilter]
  );

  const hospitalReviews = useMemo(
    () =>
      hospital
        ? store.reviews
            .filter((r) => r.hospital_id === hospital.id)
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
        : [],
    [store.reviews, hospital]
  );

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hospital) return;
    if (!currentUser) {
      notify('Please sign in to submit a review.', 'error');
      return;
    }
    if (comment.trim().length < 5) {
      notify('Please write at least 5 characters for your review.', 'error');
      return;
    }
    await addReview({ hospital_id: hospital.id, rating, comment });
    setComment('');
    setRating(5);
  };

  if (!hospital) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16">
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="Hospital not found"
            description="This hospital profile may have been removed or the link is invalid."
            action={
              <Link to="/hospitals" className="hb-btn-primary">
                <ArrowLeft className="h-4 w-4" />
                Back to Hospital Directory
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      {/* Hero Banner */}
      <div className="relative bg-navy-950 text-white overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: `url('${hospital.image_url || '/images/hospital-card.jpg'}')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-900/90 to-navy-900/60" />

        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Link
            to="/hospitals"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 hover:text-teal-200 mb-6"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Hospital Directory
          </Link>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="flex items-start gap-4">
              <HospitalLogo name={hospital.name} size="lg" />
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {hospital.is_verified && (
                    <Badge variant="teal" className="bg-teal-400/20 text-teal-200 border-teal-300/30">
                      <ShieldCheck className="h-3.5 w-3.5" /> Verified Hospital (Demo)
                    </Badge>
                  )}
                  <Badge
                    variant={hospital.emergency_available ? 'green' : 'amber'}
                    className={
                      hospital.emergency_available
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                    }
                  >
                    {hospital.emergency_available ? '24/7 Emergency' : 'Scheduled OP Only'}
                  </Badge>
                </div>
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">{hospital.name}</h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-teal-300 shrink-0" />
                    {hospital.address}
                  </span>
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-200">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-300 text-sm">
                    <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                    {hospital.rating.toFixed(1)} ({hospitalReviews.length} reviews)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-teal-300" /> {hospital.phone}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-teal-300" /> {hospital.email}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BedDouble className="h-3.5 w-3.5 text-teal-300" /> {hospital.beds_count} beds
                  </span>
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <Link
                to={`/book-op?hospital=${hospital.id}`}
                className="hb-btn-primary px-6 py-3 text-sm shadow-lg"
              >
                <CalendarPlus className="h-4 w-4" />
                Book Appointment Here
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
        {/* About + Departments + Facilities */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="hb-card p-6">
              <h2 className="text-lg font-extrabold text-navy-900">About {hospital.name}</h2>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{hospital.description}</p>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-navy-50 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">City</p>
                  <p className="text-sm font-extrabold text-navy-900 mt-0.5">{hospital.city}</p>
                </div>
                <div className="rounded-xl bg-navy-50 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Doctors Listed</p>
                  <p className="text-sm font-extrabold text-navy-900 mt-0.5 tabular-nums">{affiliatedDoctors.length}</p>
                </div>
                <div className="rounded-xl bg-navy-50 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Established</p>
                  <p className="text-sm font-extrabold text-navy-900 mt-0.5 tabular-nums">
                    {hospital.established_year ?? 'Demo'}
                  </p>
                </div>
              </div>
            </div>

            <div className="hb-card p-6">
              <h2 className="text-base font-extrabold text-navy-900 flex items-center gap-2 mb-3">
                <Layers className="h-4 w-4 text-teal-600" />
                Available Departments
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {(hospital.departments.length > 0 ? hospital.departments : hospital.specialties).map((dept) => (
                  <div
                    key={dept}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-navy-900"
                  >
                    <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
                    {dept}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="hb-card p-6">
              <h2 className="text-base font-extrabold text-navy-900 flex items-center gap-2 mb-3">
                <Stethoscope className="h-4 w-4 text-teal-600" />
                Available Specialties
              </h2>
              <div className="flex flex-wrap gap-2">
                {hospital.specialties.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => setSpecFilter(specFilter === spec ? 'All' : spec)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      specFilter === spec
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-navy-100 bg-navy-50 text-navy-800 hover:border-teal-400'
                    }`}
                  >
                    {spec}
                  </button>
                ))}
              </div>
            </div>

            <div className="hb-card p-6">
              <h2 className="text-base font-extrabold text-navy-900 mb-3">Facilities &amp; Services</h2>
              <div className="flex flex-wrap gap-2">
                {hospital.facilities.map((fac) => (
                  <Badge key={fac} variant="teal">{fac}</Badge>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* DOCTORS WORKING AT THIS HOSPITAL */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-600">
                Hospital–Doctor Directory
              </p>
              <h2 className="text-2xl font-extrabold text-navy-900">
                Doctors Practicing at {hospital.name} ({filteredDoctors.length})
              </h2>
            </div>
            {specFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setSpecFilter('All')}
                className="hb-btn-secondary py-1.5 text-xs"
              >
                Show All Specialties ({affiliatedDoctors.length})
              </button>
            )}
          </div>

          {filteredDoctors.length === 0 ? (
            <EmptyState
              icon={<Stethoscope className="h-6 w-6" />}
              title="No doctors listed for this filter"
              description="Clear the specialty filter to see all doctors affiliated with this hospital."
              action={
                <button type="button" onClick={() => setSpecFilter('All')} className="hb-btn-secondary">
                  Show All Doctors
                </button>
              }
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredDoctors.map(({ doctor, affiliation }) => (
                <div key={affiliation.id} className="hb-card p-6 flex flex-col">
                  <div className="flex items-start gap-3.5">
                    <Avatar name={doctor.full_name} size="xl" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-navy-900 leading-snug">
                        {doctor.full_name}
                      </h3>
                      <p className="text-xs font-bold text-teal-700 mt-0.5">{doctor.specialization}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{doctor.qualifications}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <StarRating rating={doctor.rating} />
                        <Badge variant={affiliation.is_available ? 'green' : 'amber'}>
                          {affiliation.is_available ? 'Available' : 'Next Slot Soon'}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs space-y-1.5 text-slate-600">
                    <p className="font-semibold text-navy-900">
                      Department: <span className="text-teal-700">{affiliation.department}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                      {doctor.experience_years} years experience
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                      {affiliation.availability_days.join(', ')}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                      {doctor.languages.join(', ')}
                    </p>
                  </div>

                  <div className="mt-auto pt-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Fee at This Hospital
                      </p>
                      <p className="text-lg font-extrabold text-navy-900 tabular-nums">
                        {formatCurrency(affiliation.consultation_fee)}
                      </p>
                    </div>
                    <Link
                      to={`/book-op?hospital=${hospital.id}&doctor=${doctor.id}`}
                      className="hb-btn-primary py-2.5 text-xs"
                    >
                      <CalendarPlus className="h-4 w-4" />
                      Book Appointment
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* RATINGS & REVIEWS */}
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 hb-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-navy-900">
                Patient Reviews ({hospitalReviews.length})
              </h2>
              <StarRating rating={hospital.rating} count={hospitalReviews.length} />
            </div>
            <div className="space-y-3">
              {hospitalReviews.length === 0 ? (
                <p className="text-sm text-slate-500">No reviews yet. Share the first review!</p>
              ) : (
                hospitalReviews.map((rev) => (
                  <div key={rev.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-navy-900">{rev.patient_name}</span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600">{rev.comment}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400">{formatDate(rev.created_at)}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <form onSubmit={handleReviewSubmit} className="lg:col-span-5 hb-card p-6 space-y-4 h-fit">
            <h3 className="text-base font-extrabold text-navy-900">Rate &amp; Review This Hospital</h3>
            {!currentUser ? (
              <p className="text-sm text-slate-500">
                Please <Link to="/login" className="font-bold text-teal-700 underline">sign in</Link> to post a verified review.
              </p>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">Your Rating:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} stars`}
                    >
                      <Star
                        className={`h-6 w-6 ${
                          n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience with doctors, waiting times, and facilities..."
                  className="hb-input"
                />
                <button type="submit" className="hb-btn-primary w-full py-2.5 text-sm">
                  Submit Review
                </button>
              </>
            )}
          </form>
        </section>
      </div>
    </PublicLayout>
  );
};
