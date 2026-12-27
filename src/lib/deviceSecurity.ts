import { isSupabaseConfigured, supabase } from './supabase';
import { generateId } from './utils';

const DEVICE_ID_KEY = 'hb_device_id_v1';

export interface DeviceMetadata {
  deviceId: string;
  deviceLabel: string;
  browser: string;
  os: string;
}

export interface UserDevice {
  id: string;
  user_id: string;
  device_id: string;
  device_label: string;
  browser: string;
  os: string;
  is_trusted: boolean;
  is_revoked: boolean;
  login_at: string;
  last_active_at: string;
}

export interface LoginActivityRecord {
  id: string;
  user_id: string;
  device_id: string;
  browser: string;
  os: string;
  auth_method: string;
  event_type: 'login' | 'new_device' | 'revoked' | 'logout_all' | 'password_reset';
  created_at: string;
}

export interface DeviceNotification {
  id: string;
  user_id: string;
  device_id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export function getDeviceMetadata(): DeviceMetadata {
  let deviceId = '';
  try {
    deviceId = localStorage.getItem(DEVICE_ID_KEY) ?? '';
    if (!deviceId) {
      deviceId = generateId('dev');
      localStorage.setItem(DEVICE_ID_KEY, deviceId);
    }
  } catch {
    deviceId = 'browser-session';
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let browser = 'Unknown Browser';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Apple Safari';

  let os = 'Unknown OS';
  if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return {
    deviceId,
    deviceLabel: `${browser} on ${os}`,
    browser,
    os,
  };
}

export function formatE164Phone(countryCode: string, localNumber: string): string {
  const cc = countryCode.replace(/[^\d+]/g, '');
  const num = localNumber.replace(/\D/g, '');
  if (!num) return '';
  const prefix = cc.startsWith('+') ? cc : `+${cc}`;
  return `${prefix}${num}`;
}

export async function recordAuthenticatedDeviceSession(
  userId: string,
  authMethod: string
): Promise<{ isNewDevice: boolean }> {
  if (!isSupabaseConfigured || !supabase) {
    return { isNewDevice: false };
  }

  const meta = getDeviceMetadata();
  const now = new Date().toISOString();

  try {
    const { data: existing } = await supabase
      .from('user_devices')
      .select('*')
      .eq('user_id', userId)
      .eq('device_id', meta.deviceId)
      .maybeSingle();

    const isNewDevice = !existing;

    await supabase.from('user_devices').upsert(
      {
        user_id: userId,
        device_id: meta.deviceId,
        device_label: meta.deviceLabel,
        browser: meta.browser,
        os: meta.os,
        is_revoked: false,
        login_at: existing?.login_at ?? now,
        last_active_at: now,
      },
      { onConflict: 'user_id,device_id' }
    );

    await supabase.from('login_activity').insert({
      user_id: userId,
      device_id: meta.deviceId,
      browser: meta.browser,
      os: meta.os,
      auth_method: authMethod,
      event_type: isNewDevice ? 'new_device' : 'login',
    });

    if (isNewDevice) {
      await supabase.from('device_notifications').insert({
        user_id: userId,
        device_id: meta.deviceId,
        title: 'New Device Sign-In Detected',
        message: `Your account was signed into from ${meta.deviceLabel} using ${authMethod}. If this wasn't you, revoke this session immediately.`,
      });
    }

    return { isNewDevice };
  } catch (err) {
    console.warn('Device session logging skipped (check migration 008):', err);
    return { isNewDevice: false };
  }
}

export async function fetchDeviceSecurityData(userId: string): Promise<{
  devices: UserDevice[];
  activity: LoginActivityRecord[];
  notifications: DeviceNotification[];
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { devices: [], activity: [], notifications: [] };
  }

  const [devRes, actRes, notifRes] = await Promise.all([
    supabase
      .from('user_devices')
      .select('*')
      .eq('user_id', userId)
      .order('last_active_at', { ascending: false }),
    supabase
      .from('login_activity')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('device_notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  return {
    devices: (devRes.data as UserDevice[]) ?? [],
    activity: (actRes.data as LoginActivityRecord[]) ?? [],
    notifications: (notifRes.data as DeviceNotification[]) ?? [],
  };
}
