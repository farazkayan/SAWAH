import { supabase, isSupabaseConfigured } from './supabase';
import { AdminSettings } from '../types';
import { PRODUCT_TYPES, FRAME_COLORS } from '../constants';

const LOCAL_STORAGE_SETTINGS_KEY = 'sawah_admin_settings';

export const DEFAULT_SETTINGS: AdminSettings = {
  defaultUnitPrice: 480,
  defaultDeliveryCharge: 60,
  businessName: 'Sawah',
  instagramHandle: 'sawah.official',
  productTypes: PRODUCT_TYPES,
  frameColors: FRAME_COLORS,
  monthlyCosts: {},
  ownerPercentages: {
    faraz: 50,
    arifeen: 50,
  },
  productCosts: {},
  packagingItems: [
    'Kraft Wrapped',
    'Jute Rope',
    'Bubble Wrap',
    'Logo Sticker',
    'Thank You Card',
    'Chocolate',
  ],
};

function getLocalSettings(): AdminSettings {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveLocalSettings(settings: AdminSettings) {
  try {
    localStorage.setItem(LOCAL_STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export async function getAdminSettings(): Promise<AdminSettings> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('admin_settings')
        .select('data')
        .eq('id', 'appSettings')
        .maybeSingle();

      if (!error && data?.data) {
        const settings = { ...DEFAULT_SETTINGS, ...data.data };
        saveLocalSettings(settings);
        return settings;
      }
    } catch (err) {
      console.warn('Failed to load settings from Supabase:', err);
    }
  }

  return getLocalSettings();
}

export async function updateAdminSettings(settings: AdminSettings): Promise<void> {
  saveLocalSettings(settings);

  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase
        .from('admin_settings')
        .upsert({
          id: 'appSettings',
          data: settings,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;
    } catch (err) {
      console.warn('Failed to save settings to Supabase:', err);
    }
  }
}

export function subscribeToSettings(
  callback: (settings: AdminSettings) => void,
  onError?: (error: Error) => void
) {
  let isCancelled = false;

  async function fetchSettings() {
    try {
      const current = await getAdminSettings();
      if (!isCancelled) callback(current);
    } catch (err: any) {
      if (onError) onError(err);
    }
  }

  fetchSettings();

  let channel: any = null;
  if (isSupabaseConfigured()) {
    channel = supabase
      .channel('schema-settings-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_settings' },
        () => {
          fetchSettings();
        }
      )
      .subscribe();
  }

  return () => {
    isCancelled = true;
    if (channel) {
      supabase.removeChannel(channel);
    }
  };
}
