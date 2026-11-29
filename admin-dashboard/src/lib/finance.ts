import { supabase, isSupabaseConfigured } from './supabase';
import { FinanceEntry, DistributionRecord, Order, AdminSettings } from '../types';
import { getLocalMonthKey, isCompletedOrderStatus, isOrderInLocalMonth } from './order-analytics';

const LOCAL_STORAGE_FINANCE_KEY = 'sawah_admin_finance_';
const LOCAL_STORAGE_DIST_KEY = 'sawah_admin_distributions';

function getLocalFinance(type: string): FinanceEntry[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_FINANCE_KEY}${type}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalFinance(type: string, entries: FinanceEntry[]) {
  try {
    localStorage.setItem(`${LOCAL_STORAGE_FINANCE_KEY}${type}`, JSON.stringify(entries));
  } catch {
    // Ignore storage quota
  }
}

function getLocalDistributions(): DistributionRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DIST_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalDistributions(records: DistributionRecord[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_DIST_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota
  }
}

export async function addFinanceEntry(
  type: 'reinvestments' | 'withdrawals' | 'investments',
  data: Omit<FinanceEntry, 'id' | 'date' | 'createdBy'>
): Promise<string> {
  const timestamp = Date.now();
  const entryId = crypto.randomUUID ? crypto.randomUUID() : `entry-${timestamp}`;

  if (isSupabaseConfigured()) {
    const { data: userSession } = await supabase.auth.getSession();
    const userEmail = userSession?.session?.user?.email || 'System';

    const { data: record, error } = await supabase
      .from('finance_entries')
      .insert({
        id: entryId,
        entry_type: type,
        amount: data.amount,
        description: data.description,
        investor: data.investor || null,
        entry_date: timestamp,
        created_by: userEmail,
      })
      .select()
      .single();

    if (error) throw error;

    const createdEntry: FinanceEntry = {
      id: record.id,
      amount: Number(record.amount),
      description: record.description,
      investor: record.investor || undefined,
      date: Number(record.entry_date),
      createdBy: record.created_by,
    };
    const next = [createdEntry, ...(cachedFinance[type].length > 0 ? cachedFinance[type] : getLocalFinance(type)).filter(e => e.id !== createdEntry.id)];
    cachedFinance[type] = next;
    saveLocalFinance(type, next);
    notifyFinanceListeners(type, next);
    return record.id;
  }

  // Local fallback
  const newEntry: FinanceEntry = {
    id: entryId,
    amount: data.amount,
    description: data.description,
    investor: data.investor,
    date: timestamp,
    createdBy: 'Admin',
  };

  const existing = cachedFinance[type].length > 0 ? cachedFinance[type] : getLocalFinance(type);
  const next = [newEntry, ...existing];
  cachedFinance[type] = next;
  saveLocalFinance(type, next);
  notifyFinanceListeners(type, next);
  return entryId;
}

export async function deleteFinanceEntry(
  type: 'reinvestments' | 'withdrawals' | 'investments',
  id: string
): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await supabase.from('finance_entries').delete().eq('id', id);
    if (error) throw error;
  }

  const existing = cachedFinance[type].length > 0 ? cachedFinance[type] : getLocalFinance(type);
  const remaining = existing.filter(e => e.id !== id);
  cachedFinance[type] = remaining;
  saveLocalFinance(type, remaining);
  notifyFinanceListeners(type, remaining);
}

type FinanceType = 'reinvestments' | 'withdrawals' | 'investments';
type FinanceListener = (entries: FinanceEntry[]) => void;
const financeListeners: Record<FinanceType, Set<FinanceListener>> = {
  reinvestments: new Set(),
  withdrawals: new Set(),
  investments: new Set(),
};
const cachedFinance: Record<FinanceType, FinanceEntry[]> = {
  reinvestments: [],
  withdrawals: [],
  investments: [],
};
const financeChannels: Record<FinanceType, any> = {
  reinvestments: null,
  withdrawals: null,
  investments: null,
};

export async function fetchFinanceEntries(type: FinanceType): Promise<FinanceEntry[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('finance_entries')
        .select('*')
        .eq('entry_type', type)
        .order('entry_date', { ascending: false });

      if (!error && data) {
        const mapped: FinanceEntry[] = data.map(row => ({
          id: row.id,
          amount: Number(row.amount),
          description: row.description,
          investor: row.investor || undefined,
          date: Number(row.entry_date),
          createdBy: row.created_by,
        }));
        cachedFinance[type] = mapped;
        saveLocalFinance(type, mapped);
        notifyFinanceListeners(type, mapped);
        return mapped;
      }
    } catch (err) {
      console.warn(`Error fetching ${type} from Supabase:`, err);
    }
  }

  const local = getLocalFinance(type);
  cachedFinance[type] = local;
  notifyFinanceListeners(type, local);
  return local;
}

function notifyFinanceListeners(type: FinanceType, entries: FinanceEntry[]) {
  const listeners = financeListeners[type];
  if (!listeners) return;
  for (const listener of listeners) {
    try {
      listener(entries);
    } catch (err) {
      console.error(`Error in finance listener for ${type}:`, err);
    }
  }
}

export function subscribeToFinanceEntries(
  type: 'reinvestments' | 'withdrawals' | 'investments',
  callback: (entries: FinanceEntry[]) => void
): () => void {
  financeListeners[type].add(callback);

  const initial = cachedFinance[type].length > 0 ? cachedFinance[type] : getLocalFinance(type);
  if (initial.length > 0) {
    callback(initial);
  }

  if (financeListeners[type].size === 1) {
    if (isSupabaseConfigured()) {
      try {
        const channel = supabase.channel(`admin-finance-stream-${type}`);
        channel
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'finance_entries' },
            () => {
              fetchFinanceEntries(type);
            }
          )
          .subscribe((status: string, err?: Error) => {
            if (err || status === 'CHANNEL_ERROR') {
              console.warn(`Realtime finance channel warning for ${type}:`, status, err);
            }
          });
        financeChannels[type] = channel;
      } catch (err) {
        console.warn(`Failed to initialize Realtime finance channel for ${type}:`, err);
      }
    }

    fetchFinanceEntries(type);
  } else {
    fetchFinanceEntries(type);
  }

  return () => {
    financeListeners[type].delete(callback);

    if (financeListeners[type].size === 0 && financeChannels[type]) {
      try {
        supabase.removeChannel(financeChannels[type]);
      } catch (err) {
        console.warn(`Error removing finance Realtime channel for ${type}:`, err);
      }
      financeChannels[type] = null;
    }
  };
}

export async function logDistribution(
  data: Omit<DistributionRecord, 'id' | 'date' | 'createdBy'>
): Promise<string> {
  const timestamp = Date.now();
  const recordId = crypto.randomUUID ? crypto.randomUUID() : `dist-${timestamp}`;

  if (isSupabaseConfigured()) {
    const { data: userSession } = await supabase.auth.getSession();
    const userEmail = userSession?.session?.user?.email || 'System';

    const { data: record, error } = await supabase
      .from('finance_distributions')
      .insert({
        id: recordId,
        entry_date: timestamp,
        period: data.period,
        faraz_amount: data.farazAmount,
        arifeen_amount: data.arifeenAmount,
        net_profit: data.netProfit,
        created_by: userEmail,
      })
      .select()
      .single();

    if (error) throw error;

    const createdDist: DistributionRecord = {
      id: record.id,
      date: Number(record.entry_date),
      period: record.period,
      farazAmount: Number(record.faraz_amount),
      arifeenAmount: Number(record.arifeen_amount),
      netProfit: Number(record.net_profit),
      createdBy: record.created_by,
    };
    const existing = cachedDistributions.length > 0 ? cachedDistributions : getLocalDistributions();
    const next = [createdDist, ...existing.filter(d => d.id !== createdDist.id)];
    cachedDistributions = next;
    saveLocalDistributions(next);
    notifyDistributionsListeners(next);
    return record.id;
  }

  const newDist: DistributionRecord = {
    id: recordId,
    date: timestamp,
    period: data.period,
    farazAmount: data.farazAmount,
    arifeenAmount: data.arifeenAmount,
    netProfit: data.netProfit,
    createdBy: 'Admin',
  };

  const existing = cachedDistributions.length > 0 ? cachedDistributions : getLocalDistributions();
  const next = [newDist, ...existing];
  cachedDistributions = next;
  saveLocalDistributions(next);
  notifyDistributionsListeners(next);
  return recordId;
}

function notifyDistributionsListeners(records: DistributionRecord[]) {
  for (const listener of distributionsListeners) {
    try {
      listener(records);
    } catch (err) {
      console.error('Error invoking distribution listener:', err);
    }
  }
}

type DistributionsListener = (records: DistributionRecord[]) => void;
const distributionsListeners = new Set<DistributionsListener>();
let cachedDistributions: DistributionRecord[] = [];
let distributionsChannel: any = null;

export async function fetchDistributions(): Promise<DistributionRecord[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('finance_distributions')
        .select('*')
        .order('entry_date', { ascending: false });

      if (!error && data) {
        const mapped: DistributionRecord[] = data.map(row => ({
          id: row.id,
          date: Number(row.entry_date),
          period: row.period,
          farazAmount: Number(row.faraz_amount),
          arifeenAmount: Number(row.arifeen_amount),
          netProfit: Number(row.net_profit),
          createdBy: row.created_by,
        }));
        cachedDistributions = mapped;
        saveLocalDistributions(mapped);
        for (const listener of distributionsListeners) {
          try {
            listener(mapped);
          } catch (err) {
            console.error('Error invoking distribution listener:', err);
          }
        }
        return mapped;
      }
    } catch (err) {
      console.warn('Error fetching distributions from Supabase:', err);
    }
  }

  const local = getLocalDistributions();
  cachedDistributions = local;
  for (const listener of distributionsListeners) {
    try {
      listener(local);
    } catch (err) {
      console.error('Error invoking distribution listener:', err);
    }
  }
  return local;
}

export function subscribeToDistributions(
  callback: (records: DistributionRecord[]) => void
): () => void {
  distributionsListeners.add(callback);

  const initial = cachedDistributions.length > 0 ? cachedDistributions : getLocalDistributions();
  if (initial.length > 0) {
    callback(initial);
  }

  if (distributionsListeners.size === 1) {
    if (isSupabaseConfigured()) {
      try {
        const channel = supabase.channel('admin-distributions-stream');
        channel
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'finance_distributions' },
            () => {
              fetchDistributions();
            }
          )
          .subscribe((status: string, err?: Error) => {
            if (err || status === 'CHANNEL_ERROR') {
              console.warn('Realtime distributions channel warning:', status, err);
            }
          });
        distributionsChannel = channel;
      } catch (err) {
        console.warn('Failed to initialize Realtime distributions channel:', err);
      }
    }

    fetchDistributions();
  } else {
    fetchDistributions();
  }

  return () => {
    distributionsListeners.delete(callback);

    if (distributionsListeners.size === 0 && distributionsChannel) {
      try {
        supabase.removeChannel(distributionsChannel);
      } catch (err) {
        console.warn('Error removing distributions Realtime channel:', err);
      }
      distributionsChannel = null;
    }
  };
}

export interface MonthlyFinancialSummary {
  monthlyOrders: Order[];
  monthlyRevenue: number;
  monthlyFrameRevenue: number;
  monthlyDeliveryCharge: number;
  monthlyCOGS: number;
  monthlyOtherCosts: number;
  monthlyNetProfit: number;
}

/**
 * Authoritative centralized calculation of monthly financials for Sawah.
 * Harmonizes Dashboard and Finance views:
 * Net Profit = Grand Total Revenue - COGS (direct unit costs) - Monthly Operating Overhead
 */
export function calculateMonthlyFinancials(
  orders: Order[],
  settings: AdminSettings | null,
  periodYearMonth?: string
): MonthlyFinancialSummary {
  const targetPeriod = periodYearMonth || getLocalMonthKey();
  const [targetYear, targetMonth] = targetPeriod.split('-').map(Number);

  const completedOrders = orders.filter((o) => {
    if (!isCompletedOrderStatus(o.status)) return false;
    return isOrderInLocalMonth(o.createdAt, targetYear, targetMonth);
  });

  const monthlyRevenue = completedOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
  const monthlyFrameRevenue = completedOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);
  const monthlyDeliveryCharge = completedOrders.reduce((sum, o) => sum + (o.deliveryCharge || 0), 0);

  // COGS Calculation (direct product costs per unit sold)
  const monthlyCOGS = completedOrders.reduce((sum, o) => {
    const productCost = settings?.productCosts?.[o.productType] || 0;
    return sum + (o.quantity * productCost);
  }, 0);

  const monthlyOtherCosts = settings?.monthlyCosts?.[targetPeriod] ?? 0;
  const monthlyNetProfit = monthlyRevenue - monthlyCOGS - monthlyOtherCosts;

  return {
    monthlyOrders: completedOrders,
    monthlyRevenue,
    monthlyFrameRevenue,
    monthlyDeliveryCharge,
    monthlyCOGS,
    monthlyOtherCosts,
    monthlyNetProfit,
  };
}

