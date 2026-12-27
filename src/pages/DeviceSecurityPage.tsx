import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Laptop,
  ShieldCheck,
  Bell,
  LogOut,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { Badge, EmptyState } from '../components/ui';
import {
  DeviceNotification,
  fetchDeviceSecurityData,
  getDeviceMetadata,
  LoginActivityRecord,
  UserDevice,
} from '../lib/deviceSecurity';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export const DeviceSecurityPage: React.FC = () => {
  const { currentUser, mode, logoutAllDevices, notify } = useHealthBridge();
  const navigate = useNavigate();

  const currentMeta = getDeviceMetadata();
  const [devices, setDevices] = useState<UserDevice[]>([]);
  const [activity, setActivity] = useState<LoginActivityRecord[]>([]);
  const [notifications, setNotifications] = useState<DeviceNotification[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!currentUser || mode !== 'supabase' || !isSupabaseConfigured) return;
    setLoading(true);
    const data = await fetchDeviceSecurityData(currentUser.id);
    setDevices(data.devices);
    setActivity(data.activity);
    setNotifications(data.notifications);
    setLoading(false);
  }, [currentUser, mode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleTrust = async (device: UserDevice) => {
    if (!supabase) return;
    const next = !device.is_trusted;
    const { error } = await supabase
      .from('user_devices')
      .update({ is_trusted: next })
      .eq('id', device.id);
    if (error) {
      notify(error.message, 'error');
      return;
    }
    setDevices((prev) => prev.map((d) => (d.id === device.id ? { ...d, is_trusted: next } : d)));
    notify(next ? 'Device marked as trusted.' : 'Device trust removed.', 'info');
  };

  const revokeDevice = async (device: UserDevice) => {
    if (!supabase || !currentUser) return;
    const { error } = await supabase
      .from('user_devices')
      .update({ is_revoked: true, is_trusted: false })
      .eq('id', device.id);
    if (error) {
      notify(error.message, 'error');
      return;
    }
    await supabase.from('login_activity').insert({
      user_id: currentUser.id,
      device_id: device.device_id,
      browser: device.browser,
      os: device.os,
      auth_method: 'session_revoked',
      event_type: 'revoked',
    });
    setDevices((prev) =>
      prev.map((d) => (d.id === device.id ? { ...d, is_revoked: true, is_trusted: false } : d))
    );
    notify(`Revoked session for ${device.device_label}.`, 'info');
  };

  const markNotifRead = async (id: string) => {
    if (!supabase) return;
    await supabase.from('device_notifications').update({ is_read: true }).eq('id', id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const handleLogoutAll = async () => {
    await logoutAllDevices();
    navigate('/login');
  };

  return (
    <DashboardLayout
      title="Device Security & Sessions"
      subtitle="Monitor active devices, manage trusted browsers, and protect your account."
      headerAction={
        <button type="button" onClick={handleLogoutAll} className="hb-btn-navy py-2 text-xs">
          <LogOut className="h-4 w-4" />
          Logout From All Devices
        </button>
      }
    >
      <div className="space-y-6">
        {mode !== 'supabase' && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>Supabase Configuration Required for Live Session History:</strong> Add{' '}
              <code className="bg-white px-1 rounded">VITE_SUPABASE_URL</code> and{' '}
              <code className="bg-white px-1 rounded">VITE_SUPABASE_ANON_KEY</code> and run migration{' '}
              <code className="bg-white px-1 rounded">008_auth_otp_and_devices.sql</code> to persist
              authenticated device sessions across devices. Below is your live current browser session.
            </span>
          </div>
        )}

        {/* Current Device Card */}
        <div className="hb-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#B0D0FF]">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#1259C3] shrink-0">
              <Laptop className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-[#17324D]">Current Device</h2>
                <Badge variant="green">Active Now</Badge>
              </div>
              <p className="text-sm font-semibold text-[#1259C3] mt-0.5">{currentMeta.deviceLabel}</p>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                <span><strong>Browser:</strong> {currentMeta.browser}</span>
                <span><strong>Operating System:</strong> {currentMeta.os}</span>
                <span><strong>Device ID:</strong> <code className="bg-slate-100 px-1 rounded">{currentMeta.deviceId.slice(0, 14)}…</code></span>
              </div>
            </div>
          </div>
          {mode === 'supabase' && (
            <button type="button" onClick={loadData} disabled={loading} className="hb-btn-secondary py-2 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          )}
        </div>

        {/* New-Device Notifications */}
        {notifications.length > 0 && (
          <div className="hb-card p-6 space-y-3">
            <h3 className="text-base font-extrabold text-[#17324D] flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#1259C3]" /> Security Alerts
            </h3>
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                    n.is_read ? 'border-slate-200 bg-slate-50 text-slate-600' : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <div>
                    <p className="font-bold">{n.title}</p>
                    <p className="mt-0.5">{n.message}</p>
                    <p className="text-[11px] opacity-70 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                  </div>
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markNotifRead(n.id)}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active Sessions & Devices */}
        <div className="hb-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-[#17324D]">Authenticated Devices &amp; Sessions</h3>
              <p className="text-xs text-slate-500">
                No passwords or OTPs are ever stored in device records.
              </p>
            </div>
            <Badge variant="navy">{devices.length} Recorded</Badge>
          </div>

          {devices.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title="No remote device history loaded"
              description="Sign in with Supabase Auth configured to view and revoke sessions across your devices."
            />
          ) : (
            <div className="space-y-3">
              {devices.map((dev) => {
                const isCurrent = dev.device_id === currentMeta.deviceId;
                return (
                  <div
                    key={dev.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#17324D]">{dev.device_label}</p>
                        {isCurrent && <Badge variant="teal">This Device</Badge>}
                        {dev.is_trusted && <Badge variant="green">Trusted</Badge>}
                        {dev.is_revoked && <Badge variant="rose">Revoked</Badge>}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                        <span>First login: {new Date(dev.login_at).toLocaleString()}</span>
                        <span>Last active: {new Date(dev.last_active_at).toLocaleString()}</span>
                      </p>
                    </div>
                    {!dev.is_revoked && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => toggleTrust(dev)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#17324D] hover:bg-[#EAF3FF]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#1259C3]" />
                          {dev.is_trusted ? 'Untrust' : 'Trust Device'}
                        </button>
                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={() => revokeDevice(dev)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Revoke
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Login Activity */}
        {activity.length > 0 && (
          <div className="hb-card p-6 space-y-3">
            <h3 className="text-base font-extrabold text-[#17324D] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#1259C3]" /> Recent Login Activity
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-bold uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Event</th>
                    <th className="py-2.5 pr-4">Browser &amp; OS</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5">Date &amp; Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activity.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-4 font-bold text-[#17324D]">{a.event_type}</td>
                      <td className="py-2.5 pr-4">{a.browser} • {a.os}</td>
                      <td className="py-2.5 pr-4 text-[#1259C3] font-semibold">{a.auth_method}</td>
                      <td className="py-2.5 text-slate-500">{new Date(a.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};
