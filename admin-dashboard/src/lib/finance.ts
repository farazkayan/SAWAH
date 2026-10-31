import { supabase, isSupabaseConfigured } from './supabase';
import { FinanceEntry, DistributionRecord, Order, AdminSettings } from '../types';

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
    try {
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
      return record.id;
    } catch (err) {
      console.warn('Error saving finance entry to Supabase:', err);
    }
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

  const existing = getLocalFinance(type);
  saveLocalFinance(type, [newEntry, ...existing]);
  return entryId;
}

export async function deleteFinanceEntry(
  type: 'reinvestments' | 'withdrawals' | 'investments',
  id: string
): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase.from('finance_entries').delete().eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.warn('Error deleting finance entry in Supabase:', err);
    }
  }

  const existing = getLocalFinance(type);
  saveLocalFinance(type, existing.filter(e => e.id !== id));
}

export function subscribeToFinanceEntries(
  type: 'reinvestments' | 'withdrawals' | 'investments',
  callback: (entries: FinanceEntry[]) => void
) {
  let isCancelled = false;

  async function fetchEntries() {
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
          saveLocalFinance(type, mapped);
          if (!isCancelled) callback(mapped);
          return;
        }
      } catch (err) {
        console.warn(`Error fetching ${type} from Supabase:`, err);
      }
    }

    if (!isCancelled) {
      callback(getLocalFinance(type));
    }
  }

  fetchEntries();

  let channel: any = null;
  if (isSupabaseConfigured()) {
    channel = supabase
      .channel(`schema-finance-${type}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'finance_entries' },
        () => {
          fetchEntries();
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

export async function logDistribution(
  data: Omit<DistributionRecord, 'id' | 'date' | 'createdBy'>
): Promise<string> {
  const timestamp = Date.now();
  const recordId = crypto.randomUUID ? crypto.randomUUID() : `dist-${timestamp}`;

  if (isSupabaseConfigured()) {
    try {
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
      return record.id;
    } catch (err) {
      console.warn('Error logging distribution to Supabase:', err);
    }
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

  const existing = getLocalDistributions();
  saveLocalDistributions([newDist, ...existing]);
  return recordId;
}

export function subscribeToDistributions(callback: (records: DistributionRecord[]) => void) {
  let isCancelled = false;

  async function fetchDistributions() {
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
          saveLocalDistributions(mapped);
          if (!isCancelled) callback(mapped);
          return;
        }
      } catch (err) {
        console.warn('Error fetching distributions from Supabase:', err);
      }
    }

    if (!isCancelled) {
      callback(getLocalDistributions());
    }
  }

  fetchDistributions();

  let channel: any = null;
  if (isSupabaseConfigured()) {
    channel = supabase
      .channel('schema-distributions')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'finance_distributions' },
        () => {
          fetchDistributions();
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
  const targetPeriod = periodYearMonth || new Date().toISOString().slice(0, 7);
  const [targetYear, targetMonth] = targetPeriod.split('-').map(Number);

  const completedOrders = orders.filter((o) => {
    if (o.status !== 'Completed') return false;
    const date = new Date(o.createdAt);
    return date.getFullYear() === targetYear && date.getMonth() + 1 === targetMonth;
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

