import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Building2,
  Stethoscope,
  Calendar,
  Plus,
  Trash2,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { Badge, Modal, StarRating, StatCard, statusBadgeVariant } from '../components/ui';
import { SPECIALTIES } from '../data/seedData';
import { UserRole } from '../types';
import { formatCurrency, formatDate } from '../lib/utils';

export const AdminDashboard: React.FC = () => {
  const {
    store,
    updateProfile,
    addHospital,
    updateHospital,
    deleteHospital,
    addDoctor,
    deleteDoctor,
    updateAppointmentStatus,
    deleteAppointment,
    getHospitalsForDoctor,
  } = useHealthBridge();

  const [tab, setTab] = useState<'users' | 'hospitals' | 'doctors' | 'appointments'>('users');
  const [search, setSearch] = useState('');
  const [addHospOpen, setAddHospOpen] = useState(false);
  const [addDocOpen, setAddDocOpen] = useState(false);

  const [hospForm, setHospForm] = useState({
    name: '',
    location: '',
    city: 'Metro City',
    address: '',
    phone: '+1 (555) 900-0000',
    email: 'contact@hospital.example',
    description: '',
    beds_count: 150,
    emergency_available: true,
    specialties: 'General Medicine, Cardiology',
    facilities: '24/7 Emergency, Digital Lab, Pharmacy',
  });

  const [docForm, setDocForm] = useState({
    hospital_id: store.hospitals[0]?.id ?? '',
    full_name: '',
    qualifications: 'MBBS, MD',
    specialization: 'General Medicine',
    experience_years: 6,
    consultation_fee: 600,
    bio: '',
  });

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.profiles.filter(
      (u) => !q || u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.includes(q)
    );
  }, [store.profiles, search]);

  const handleAddHospital = async (e: React.FormEvent) => {
    e.preventDefault();
    await addHospital({
      name: hospForm.name.trim(),
      location: hospForm.location.trim(),
      city: hospForm.city.trim(),
      address: hospForm.address.trim() || `${hospForm.location}, ${hospForm.city} (Fictional)`,
      phone: hospForm.phone.trim(),
      email: hospForm.email.trim(),
      description: hospForm.description.trim() || 'Fictional hospital added via Platform Admin Dashboard.',
      facilities: hospForm.facilities.split(',').map((s) => s.trim()).filter(Boolean),
      specialties: hospForm.specialties.split(',').map((s) => s.trim()).filter(Boolean),
      departments: hospForm.specialties.split(',').map((s) => `${s.trim()} Department`).filter(Boolean),
      emergency_available: hospForm.emergency_available,
      beds_count: Number(hospForm.beds_count) || 100,
      is_verified: true,
      image_url: '/images/hospital-card.jpg',
    });
    setAddHospOpen(false);
    setHospForm({
      name: '',
      location: '',
      city: 'Metro City',
      address: '',
      phone: '+1 (555) 900-0000',
      email: 'contact@hospital.example',
      description: '',
      beds_count: 150,
      emergency_available: true,
      specialties: 'General Medicine, Cardiology',
      facilities: '24/7 Emergency, Digital Lab, Pharmacy',
    });
  };

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    await addDoctor({
      hospital_id: docForm.hospital_id || store.hospitals[0]?.id || '',
      full_name: docForm.full_name.trim(),
      qualifications: docForm.qualifications.trim(),
      specialization: docForm.specialization,
      experience_years: Number(docForm.experience_years) || 1,
      consultation_fee: Number(docForm.consultation_fee) || 500,
      bio: docForm.bio.trim() || 'Fictional doctor added via Platform Admin Console.',
      availability_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      time_slots: ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'],
      rating: 4.7,
      languages: ['English'],
      is_available: true,
      license_number: `DEMO-ADM-${Math.floor(1000 + Math.random() * 9000)}`,
    });
    setAddDocOpen(false);
    setDocForm({ ...docForm, full_name: '', bio: '' });
  };

  return (
    <DashboardLayout
      title="Platform Admin Console"
      subtitle="Oversee users, hospitals, specialists, and appointments across HealthBridge."
      headerAction={
        <div className="flex gap-2">
          <button type="button" onClick={() => setAddHospOpen(true)} className="hb-btn-secondary py-2 text-xs">
            <Plus className="h-4 w-4" /> Hospital
          </button>
          <button type="button" onClick={() => setAddDocOpen(true)} className="hb-btn-primary py-2 text-xs">
            <Plus className="h-4 w-4" /> Doctor
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Platform Users"
            value={store.profiles.length}
            helper={`${store.profiles.filter((p) => p.is_active).length} active accounts`}
            icon={<Users className="h-5 w-5" />}
            accent="navy"
          />
          <StatCard
            label="Partner Hospitals"
            value={store.hospitals.length}
            helper={`${store.hospitals.filter((h) => h.is_verified).length} verified`}
            icon={<Building2 className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Listed Doctors"
            value={store.doctors.length}
            helper="Across all specialties"
            icon={<Stethoscope className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Total Appointments"
            value={store.appointments.length}
            helper={`${store.appointments.filter((a) => a.status === 'completed').length} completed`}
            icon={<Calendar className="h-5 w-5" />}
            accent="amber"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
            {(
              [
                ['users', `Users (${store.profiles.length})`],
                ['hospitals', `Hospitals (${store.hospitals.length})`],
                ['doctors', `Doctors (${store.doctors.length})`],
                ['appointments', `Appointments (${store.appointments.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  tab === key ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'users' && (
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search users…"
                className="hb-input py-2 pl-9 text-xs"
              />
            </div>
          )}
        </div>

        {tab === 'users' && (
          <div className="hb-card p-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">User</th>
                  <th className="py-3 pr-4">Email</th>
                  <th className="py-3 pr-4">Role</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-bold text-navy-900">{u.full_name}</td>
                    <td className="py-3 pr-4 text-xs text-slate-500">{u.email}</td>
                    <td className="py-3 pr-4">
                      <select
                        value={u.role}
                        onChange={(e) => updateProfile(u.id, { role: e.target.value as UserRole })}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-navy-900"
                      >
                        <option value="patient">patient</option>
                        <option value="doctor">doctor</option>
                        <option value="hospital_admin">hospital_admin</option>
                        <option value="platform_admin">platform_admin</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant={u.is_active ? 'green' : 'rose'}>
                        {u.is_active ? 'Active' : 'Suspended'}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => updateProfile(u.id, { is_active: !u.is_active })}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                      >
                        {u.is_active ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'hospitals' && (
          <div className="hb-card p-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">Hospital</th>
                  <th className="py-3 pr-4">City</th>
                  <th className="py-3 pr-4">Rating</th>
                  <th className="py-3 pr-4">Verified</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {store.hospitals.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 pr-4 font-bold text-navy-900">
                      <Link to={`/hospitals/${h.id}`} className="hover:text-teal-700 hover:underline">
                        {h.name}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{h.city}</td>
                    <td className="py-3 pr-4"><StarRating rating={h.rating} count={h.review_count} /></td>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => updateHospital(h.id, { is_verified: !h.is_verified })}
                        className="inline-flex items-center gap-1"
                      >
                        <Badge variant={h.is_verified ? 'teal' : 'amber'}>
                          <ShieldCheck className="h-3 w-3" />
                          {h.is_verified ? 'Verified' : 'Unverified'}
                        </Badge>
                      </button>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteHospital(h.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${h.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'doctors' && (
          <div className="hb-card p-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">Doctor</th>
                  <th className="py-3 pr-4">Specialty</th>
                  <th className="py-3 pr-4">Hospital</th>
                  <th className="py-3 pr-4">Fee</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {store.doctors.map((d) => {
                  const affs = getHospitalsForDoctor(d.id);
                  return (
                    <tr key={d.id}>
                      <td className="py-3 pr-4 font-bold text-navy-900">{d.full_name}</td>
                      <td className="py-3 pr-4 text-xs font-semibold text-teal-700">{d.specialization}</td>
                      <td className="py-3 pr-4 text-xs text-slate-600">
                        <div className="flex flex-wrap gap-1.5">
                          {affs.map(({ hospital }) => (
                            <Link
                              key={hospital.id}
                              to={`/hospitals/${hospital.id}`}
                              className="rounded-full bg-navy-50 px-2.5 py-0.5 font-semibold text-navy-800 hover:bg-teal-50 hover:text-teal-800"
                            >
                              {hospital.name}
                            </Link>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-4 tabular-nums">{formatCurrency(d.consultation_fee)}</td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteDoctor(d.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${d.full_name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'appointments' && (
          <div className="hb-card p-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">Token</th>
                  <th className="py-3 pr-4">Patient</th>
                  <th className="py-3 pr-4">Doctor</th>
                  <th className="py-3 pr-4">Hospital</th>
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {store.appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-4 font-extrabold tabular-nums text-navy-900">{a.token_number}</td>
                    <td className="py-3 pr-4">{store.profiles.find((p) => p.id === a.patient_id)?.full_name ?? 'Patient'}</td>
                    <td className="py-3 pr-4">{store.doctors.find((d) => d.id === a.doctor_id)?.full_name ?? 'Doctor'}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{store.hospitals.find((h) => h.id === a.hospital_id)?.name ?? 'Hospital'}</td>
                    <td className="py-3 pr-4 tabular-nums">{formatDate(a.appointment_date)}</td>
                    <td className="py-3 pr-4"><Badge variant={statusBadgeVariant(a.status)}>{a.status}</Badge></td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      {a.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => updateAppointmentStatus(a.id, 'completed')}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800"
                        >
                          Complete
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteAppointment(a.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete appointment"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Hospital Modal */}
      <Modal open={addHospOpen} onClose={() => setAddHospOpen(false)} title="Add Fictional Hospital">
        <form onSubmit={handleAddHospital} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="hb-label">Hospital Name</label>
              <input required className="hb-input" value={hospForm.name} onChange={(e) => setHospForm({ ...hospForm, name: e.target.value })} />
            </div>
            <div>
              <label className="hb-label">City</label>
              <input required className="hb-input" value={hospForm.city} onChange={(e) => setHospForm({ ...hospForm, city: e.target.value })} />
            </div>
            <div>
              <label className="hb-label">Area / Location</label>
              <input required className="hb-input" value={hospForm.location} onChange={(e) => setHospForm({ ...hospForm, location: e.target.value })} />
            </div>
            <div>
              <label className="hb-label">Bed Count</label>
              <input type="number" className="hb-input" value={hospForm.beds_count} onChange={(e) => setHospForm({ ...hospForm, beds_count: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className="hb-label">Specialties (comma separated)</label>
            <input className="hb-input" value={hospForm.specialties} onChange={(e) => setHospForm({ ...hospForm, specialties: e.target.value })} />
          </div>
          <div>
            <label className="hb-label">Facilities (comma separated)</label>
            <input className="hb-input" value={hospForm.facilities} onChange={(e) => setHospForm({ ...hospForm, facilities: e.target.value })} />
          </div>
          <div>
            <label className="hb-label">Description</label>
            <textarea rows={2} className="hb-input" value={hospForm.description} onChange={(e) => setHospForm({ ...hospForm, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddHospOpen(false)} className="hb-btn-secondary">Cancel</button>
            <button type="submit" className="hb-btn-primary">Create Hospital</button>
          </div>
        </form>
      </Modal>

      {/* Add Doctor Modal */}
      <Modal open={addDocOpen} onClose={() => setAddDocOpen(false)} title="Add Fictional Doctor">
        <form onSubmit={handleAddDoctor} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="hb-label">Doctor Full Name</label>
              <input required className="hb-input" placeholder="Dr. Alex Rivera (Demo)" value={docForm.full_name} onChange={(e) => setDocForm({ ...docForm, full_name: e.target.value })} />
            </div>
            <div>
              <label className="hb-label">Hospital</label>
              <select className="hb-input" value={docForm.hospital_id} onChange={(e) => setDocForm({ ...docForm, hospital_id: e.target.value })}>
                {store.hospitals.map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="hb-label">Specialization</label>
              <select className="hb-input" value={docForm.specialization} onChange={(e) => setDocForm({ ...docForm, specialization: e.target.value })}>
                {SPECIALTIES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="hb-label">Consultation Fee (₹)</label>
              <input type="number" className="hb-input" value={docForm.consultation_fee} onChange={(e) => setDocForm({ ...docForm, consultation_fee: Number(e.target.value) })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddDocOpen(false)} className="hb-btn-secondary">Cancel</button>
            <button type="submit" className="hb-btn-primary">Create Doctor</button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
