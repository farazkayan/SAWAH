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
  if (isSupabaseConfigured()) {
    const { error } = await supabase
      .from('admin_settings')
      .upsert({
        id: 'appSettings',
        data: settings,
        updated_at: new Date().toISOString(),
      });

    if (error) throw error;
  }

  cachedSettings = settings;
  saveLocalSettings(settings);
  notifySettingsListeners(settings);
}

type SettingsListener = (settings: AdminSettings) => void;
const settingsListeners = new Set<SettingsListener>();
let cachedSettings: AdminSettings | null = null;
let settingsChannel: any = null;
let isFetchingSettings = false;

function notifySettingsListeners(settings: AdminSettings) {
  for (const listener of settingsListeners) {
    try {
      listener(settings);
    } catch (err) {
      console.error('Error invoking settings listener:', err);
    }
  }
}

export async function refreshSettings(): Promise<AdminSettings> {
  if (isFetchingSettings && cachedSettings) {
    return cachedSettings;
  }
  isFetchingSettings = true;
  try {
    const current = await getAdminSettings();
    cachedSettings = current;
    notifySettingsListeners(current);
    return current;
  } finally {
    isFetchingSettings = false;
  }
}

export function subscribeToSettings(
  callback: (settings: AdminSettings) => void,
  onError?: (error: Error) => void
): () => void {
  settingsListeners.add(callback);

  if (cachedSettings) {
    callback(cachedSettings);
  }

  if (settingsListeners.size === 1) {
    if (isSupabaseConfigured()) {
      try {
        const channel = supabase.channel('admin-settings-stream');
        channel
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'admin_settings' },
            () => {
              refreshSettings().catch((err) => {
                if (onError) onError(err);
              });
            }
          )
          .subscribe((status: string, err?: Error) => {
            if (err || status === 'CHANNEL_ERROR') {
              console.warn('Realtime settings channel warning:', status, err);
            }
          });
        settingsChannel = channel;
      } catch (err) {
        console.warn('Failed to initialize Realtime settings channel:', err);
      }
    }

    refreshSettings().catch((err) => {
      if (onError) onError(err);
    });
  } else {
    refreshSettings().catch((err) => {
      if (onError) onError(err);
    });
  }

  return () => {
    settingsListeners.delete(callback);

    if (settingsListeners.size === 0 && settingsChannel) {
      try {
        supabase.removeChannel(settingsChannel);
      } catch (err) {
        console.warn('Error removing settings Realtime channel:', err);
      }
      settingsChannel = null;
    }
  };
}
