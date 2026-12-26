import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Stethoscope,
  Building2,
  CalendarCheck,
  Navigation,
  ScanLine,
  Bot,
  HeartPulse,
  Brain,
  Baby,
  Bone,
  Eye,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { Reveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { Avatar, StarRating } from '../components/ui';

export const HomePage: React.FC = () => {
  const { store, getHospitalsForDoctor } = useHealthBridge();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      navigate('/hospitals');
      return;
    }
    navigate(`/hospitals?q=${encodeURIComponent(q)}`);
  };

  const specialties = [
    { name: 'Cardiology', desc: 'Heart & blood pressure care', icon: HeartPulse },
    { name: 'Neurology', desc: 'Brain, spine & nerve health', icon: Brain },
    { name: 'Pediatrics', desc: 'Care for babies & children', icon: Baby },
    { name: 'Orthopedics', desc: 'Bones, joints & sports care', icon: Bone },
    { name: 'General Medicine', desc: 'Everyday checkups & fevers', icon: Stethoscope },
    { name: 'Eye & ENT', desc: 'Vision, ear, nose & throat', icon: Eye },
  ];

  const steps = [
    {
      num: '1',
      title: 'Search a Hospital or Doctor',
      desc: 'Type a city, area, hospital name, or specialty in simple English to see real options near you.',
      icon: Search,
    },
    {
      num: '2',
      title: 'Check Details & Directions',
      desc: 'Read hospital addresses, phone numbers, verified doctor profiles, and open Google Maps directions.',
      icon: Navigation,
    },
    {
      num: '3',
      title: 'Book & Manage Your Care',
      desc: 'Book appointments, scan medicine labels, track reminders, and ask HealthBridge AI for simple explanations.',
      icon: CalendarCheck,
    },
  ];

  return (
    <PublicLayout>
      {/* HERO SECTION */}
      <section className="bg-gradient-to-b from-[#EAF3FF] via-[#F4F8FF] to-[#F6F8FB] border-b border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#B0D0FF] bg-white px-4 py-1.5 text-xs font-bold text-[#1259C3] shadow-sm mb-5">
                <ShieldCheck className="h-4 w-4" />
                Trusted Healthcare Platform • Simple &amp; Easy to Use
              </span>
              <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-[#17324D] leading-[1.1]">
                Your Health,{' '}
                <span className="text-[#1259C3]">Our Priority.</span>
              </h1>
              <p className="mt-4 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
                HealthBridge helps you and your family find real hospitals, get clear directions,
                book doctor appointments, scan medicine labels, and understand health information in
                simple English.
              </p>

              {/* Prominent Search Bar */}
              <form
                onSubmit={handleSearch}
                className="mt-7 flex flex-col sm:flex-row gap-2.5 rounded-2xl bg-white p-2.5 border border-slate-200 shadow-elevated max-w-2xl"
              >
                <div className="relative flex-1 flex items-center">
                  <Search className="ml-3 h-5 w-5 text-[#1259C3] shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search hospitals, doctors or specialties."
                    aria-label="Search hospitals, doctors or specialties"
                    className="w-full bg-transparent px-3 py-3 text-base text-[#17324D] placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                <button type="submit" className="hb-btn-primary px-7 py-3 text-sm whitespace-nowrap">
                  Search
                </button>
              </form>

              {/* Clear Primary Actions */}
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/doctors" className="hb-btn-primary px-6 py-3 text-sm">
                  <Stethoscope className="h-4 w-4" />
                  Find a Doctor
                </Link>
                <Link to="/hospitals" className="hb-btn-secondary px-6 py-3 text-sm">
                  <Building2 className="h-4 w-4 text-[#1259C3]" />
                  Find Hospitals
                </Link>
                <Link to="/book-op" className="hb-btn-secondary px-6 py-3 text-sm">
                  <CalendarCheck className="h-4 w-4 text-[#1259C3]" />
                  Book Appointment
                </Link>
              </div>
            </div>

            {/* Hero Healthcare Image */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-white p-3 border border-slate-200 shadow-elevated">
                <img
                  src="/images/hero-healthcare.jpg"
                  alt="Modern bright hospital reception and healthcare facility"
                  className="h-72 sm:h-80 w-full rounded-2xl object-cover"
                />
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <Link
                    to="/medicine-scanner"
                    className="flex items-center gap-2.5 rounded-xl bg-[#EAF3FF] p-3 text-xs font-bold text-[#17324D] hover:bg-[#D5E7FF] transition"
                  >
                    <ScanLine className="h-5 w-5 text-[#1259C3] shrink-0" />
                    <span>Scan Medicine Label</span>
                  </Link>
                  <Link
                    to="/assistant"
                    className="flex items-center gap-2.5 rounded-xl bg-[#EAF3FF] p-3 text-xs font-bold text-[#17324D] hover:bg-[#D5E7FF] transition"
                  >
                    <Bot className="h-5 w-5 text-[#1259C3] shrink-0" />
                    <span>Ask HealthBridge AI</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* POPULAR MEDICAL SPECIALTIES */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1259C3]">Medical Specialties</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#17324D]">
              Popular specialties we help you find
            </h2>
          </div>
          <Link to="/doctors" className="text-sm font-bold text-[#1259C3] hover:underline inline-flex items-center gap-1">
            View all doctors <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>

        <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {specialties.map((spec) => {
            const Icon = spec.icon;
            return (
              <StaggerItem key={spec.name}>
                <Link
                  to={`/doctors?specialty=${encodeURIComponent(spec.name)}`}
                  className="hb-card p-5 flex items-center gap-4 hover:border-[#2878E5] hover:shadow-elevated hover:-translate-y-0.5"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#1259C3]">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#17324D]">{spec.name}</h3>
                    <p className="text-sm text-slate-600">{spec.desc}</p>
                  </div>
                </Link>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* REAL HOSPITALS & DOCTORS CALLOUT (Zero fake data) */}
      <section className="bg-white border-y border-slate-200/80 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-[#F6F8FB] p-7 flex flex-col justify-between">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1259C3] text-white mb-4">
                  <Building2 className="h-6 w-6" />
                </div>
                <h2 className="text-2xl font-extrabold text-[#17324D]">Find Real Hospitals Near You</h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Search by city, area, PIN code, or use your current location to discover real
                  hospital addresses, phone numbers, and Google Maps directions.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/hospitals" className="hb-btn-primary">
                  Search Real Hospitals
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#EAF3FF] p-7 flex flex-col justify-between">
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#17324D] text-white mb-4">
                  <Stethoscope className="h-6 w-6" />
                </div>
                <h2 className="text-2xl font-extrabold text-[#17324D]">Verified Doctor Directory</h2>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                  HealthBridge never invents fake doctors. Verified doctor profiles linked to their
                  real hospitals appear automatically once connected to Supabase.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/doctors" className="hb-btn-navy">
                  Open Doctor Directory
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Render real doctors dynamically ONLY if present in database */}
          {store.doctors.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {store.doctors.slice(0, 4).map((doc) => {
                const aff = getHospitalsForDoctor(doc.id)[0];
                return (
                  <div key={doc.id} className="hb-card p-5 flex flex-col">
                    <div className="flex items-center gap-3">
                      <Avatar name={doc.full_name} size="md" />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-[#17324D]">{doc.full_name}</h3>
                        <p className="text-xs font-semibold text-[#1259C3]">{doc.specialization}</p>
                      </div>
                    </div>
                    {aff && <p className="mt-2 text-xs text-slate-600 truncate">{aff.hospital.name}</p>}
                    <div className="mt-2">
                      <StarRating rating={doc.rating} />
                    </div>
                    <Link to="/doctors" className="hb-btn-secondary mt-4 py-2 text-xs w-full">
                      View Details
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* HOW HEALTHBRIDGE WORKS IN 3 SIMPLE STEPS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-wider text-[#1259C3]">Easy to Use</p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#17324D]">
            How HealthBridge works in 3 simple steps
          </h2>
        </Reveal>

        <StaggerGrid className="grid gap-6 md:grid-cols-3">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <StaggerItem key={s.num}>
                <div className="hb-card p-7 h-full text-center flex flex-col items-center">
                  <div className="relative mb-5">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#1259C3]">
                      <Icon className="h-7 w-7" />
                    </div>
                    <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#1259C3] text-xs font-extrabold text-white shadow">
                      {s.num}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#17324D]">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* HELPFUL TOOLS BANNER */}
      <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-[#1259C3] to-[#2878E5] p-8 sm:p-12 text-white shadow-elevated">
          <div className="grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-8">
              <h2 className="text-2xl sm:text-3xl font-extrabold">
                Need help reading a medicine label or health report?
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-blue-50 max-w-2xl leading-relaxed">
                Use our Medicine Scanner to read strips with your camera, find nearby pharmacies,
                or ask HealthBridge AI to explain medical terms in plain language.
              </p>
              <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-blue-50">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Free &amp; mobile-friendly</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Simple English explanations</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Clear emergency guidance</span>
              </div>
            </div>
            <div className="lg:col-span-4 flex flex-wrap gap-3 lg:justify-end">
              <Link
                to="/assistant"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#1259C3] shadow hover:bg-[#EAF3FF] transition"
              >
                <Bot className="h-5 w-5" />
                Open AI Assistant
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};
