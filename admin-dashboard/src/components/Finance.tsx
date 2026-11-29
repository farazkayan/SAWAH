import { useState, useEffect, useMemo } from 'react';
import { 
  Order, 
  AdminSettings, 
  FinanceEntry, 
  DistributionRecord 
} from '../types';
import { 
  subscribeToFinanceEntries, 
  addFinanceEntry, 
  deleteFinanceEntry, 
  logDistribution, 
  subscribeToDistributions,
  calculateMonthlyFinancials 
} from '../lib/finance';
import { subscribeToOrders } from '../lib/orders';
import { subscribeToSettings, updateAdminSettings } from '../lib/settings';
import { formatDate } from '../lib/utils';
import { 
  TrendingUp, 
  Plus, 
  Trash2, 
  DollarSign, 
  PieChart, 
  History, 
  PlusCircle,
  TrendingDown,
  ArrowRight,
  Target
} from 'lucide-react';
import { toast } from '../lib/toast';
import { motion } from 'motion/react';
import { calculateTotalRevenue, getLocalMonthKey } from '../lib/order-analytics';

interface FinanceProps {
  onPageChange: (page: string) => void;
}

export function Finance({ onPageChange }: FinanceProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [reinvestments, setReinvestments] = useState<FinanceEntry[]>([]);
  const [withdrawals, setWithdrawals] = useState<FinanceEntry[]>([]);
  const [investments, setInvestments] = useState<FinanceEntry[]>([]);
  const [distributions, setDistributions] = useState<DistributionRecord[]>([]);

  const [loading, setLoading] = useState(true);

  // Form states
  const [reinvestmentAmount, setReinvestmentAmount] = useState('');
  const [reinvestmentDesc, setReinvestmentDesc] = useState('');
  
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalDesc, setWithdrawalDesc] = useState('');

  const [investmentAmount, setInvestmentAmount] = useState('');
  const [investmentDesc, setInvestmentDesc] = useState('');
  const [investmentInvestor, setInvestmentInvestor] = useState<'Faraz' | 'Arifeen'>('Faraz');

  const [costs, setCosts] = useState('');
  const [farazPercent, setFarazPercent] = useState(50);
  const [arifeenPercent, setArifeenPercent] = useState(50);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const currentMonth = getLocalMonthKey();

  useEffect(() => {
    const unsubOrders = subscribeToOrders(setOrders);
    const unsubSettings = subscribeToSettings((s) => {
      setSettings(s);
      setFarazPercent(s.ownerPercentages?.faraz ?? 50);
      setArifeenPercent(s.ownerPercentages?.arifeen ?? 50);
      setCosts(s.monthlyCosts?.[currentMonth]?.toString() ?? '0');
      setLoading(false);
    });
    const unsubReinvest = subscribeToFinanceEntries('reinvestments', setReinvestments);
    const unsubWithdraw = subscribeToFinanceEntries('withdrawals', setWithdrawals);
    const unsubInvest = subscribeToFinanceEntries('investments', setInvestments);
    const unsubDist = subscribeToDistributions(setDistributions);

    return () => {
      unsubOrders();
      unsubSettings();
      unsubReinvest();
      unsubWithdraw();
      unsubInvest();
      unsubDist();
    };
  }, [currentMonth]);

  const stats = useMemo(() => {
    const totalRevenue = calculateTotalRevenue(orders);
    
    const monthly = calculateMonthlyFinancials(orders, settings, currentMonth);
    
    const totalReinvested = reinvestments.reduce((sum, r) => sum + r.amount, 0);
    const totalWithdrawn = withdrawals.reduce((sum, w) => sum + w.amount, 0);
    const totalInvested = investments.reduce((sum, i) => sum + i.amount, 0);

    return {
      totalRevenue,
      monthlyRevenue: monthly.monthlyRevenue,
      monthlyCOGS: monthly.monthlyCOGS,
      totalReinvested,
      totalWithdrawn,
      totalInvested,
      monthlyNetProfit: monthly.monthlyNetProfit,
      netRemaining: totalRevenue - totalReinvested - totalWithdrawn
    };
  }, [orders, reinvestments, withdrawals, investments, settings, currentMonth]);

  const handleUpdateCosts = async () => {
    if (!settings) return;
    const costNum = parseFloat(costs);
    if (!Number.isFinite(costNum) || costNum < 0) {
      toast.error('Enter a valid non-negative monthly cost.');
      return;
    }
    const updatedSettings = {
      ...settings,
      monthlyCosts: {
        ...(settings.monthlyCosts || {}),
        [currentMonth]: costNum
      }
    };
    try {
      await updateAdminSettings(updatedSettings);
      toast.success('Costs updated successfully');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update costs');
    }
  };

  const handleUpdatePercentages = async () => {
    if (!settings) return;
    if (
      !Number.isFinite(farazPercent) ||
      !Number.isFinite(arifeenPercent) ||
      farazPercent < 0 ||
      arifeenPercent < 0 ||
      farazPercent + arifeenPercent !== 100
    ) {
      toast.error('Owner percentages must be non-negative and sum to 100%.');
      return;
    }
    const updatedSettings = {
      ...settings,
      ownerPercentages: {
        faraz: farazPercent,
        arifeen: arifeenPercent
      }
    };
    try {
      await updateAdminSettings(updatedSettings);
      toast.success('Percentages updated successfully');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update percentages');
    }
  };

  const handleAddEntry = async (type: 'reinvestments' | 'withdrawals' | 'investments') => {
    let amount = 0;
    let description = '';
    let investor: string | undefined = undefined;

    if (type === 'reinvestments') {
      amount = parseFloat(reinvestmentAmount);
      description = reinvestmentDesc.trim();
    } else if (type === 'withdrawals') {
      amount = parseFloat(withdrawalAmount);
      description = withdrawalDesc.trim();
    } else if (type === 'investments') {
      amount = parseFloat(investmentAmount);
      description = investmentDesc.trim();
      investor = investmentInvestor;
    }
    
    if (!Number.isFinite(amount) || amount <= 0 || !description) {
      toast.error('Positive amount and description are required');
      return;
    }

    try {
      await addFinanceEntry(type, { amount, description, investor });
      toast.success('Entry added successfully');
      if (type === 'reinvestments') {
        setReinvestmentAmount('');
        setReinvestmentDesc('');
      } else if (type === 'withdrawals') {
        setWithdrawalAmount('');
        setWithdrawalDesc('');
      } else {
        setInvestmentAmount('');
        setInvestmentDesc('');
      }
    } catch (e) {
      toast.error('Failed to add entry');
    }
  };

  const handleDeleteEntry = async (type: 'reinvestments' | 'withdrawals' | 'investments', id: string) => {
    try {
      await deleteFinanceEntry(type, id);
      setConfirmDeleteKey(null);
      toast.success('Entry deleted successfully');
    } catch (e) {
      toast.error('Failed to delete entry');
    }
  };

  const handleDistribute = async () => {
    if (stats.monthlyNetProfit <= 0) {
      toast.error('Cannot distribute profit when monthly net profit is ৳0 or negative.');
      return;
    }
    if (
      !Number.isFinite(farazPercent) ||
      !Number.isFinite(arifeenPercent) ||
      farazPercent < 0 ||
      arifeenPercent < 0 ||
      farazPercent + arifeenPercent !== 100
    ) {
      toast.error('Owner split percentages must be non-negative and sum to 100% before distributing.');
      return;
    }

    const farazAmount = (stats.monthlyNetProfit * farazPercent) / 100;
    const arifeenAmount = (stats.monthlyNetProfit * arifeenPercent) / 100;

    try {
      await logDistribution({
        farazAmount,
        arifeenAmount,
        netProfit: stats.monthlyNetProfit,
        period: currentMonth
      });
      toast.success('Distribution logged successfully');
    } catch (e) {
      toast.error('Failed to log distribution');
    }
  };

  if (loading) return <div className="p-8 text-center text-sawah-muted">Loading finance data...</div>;

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-serif">Finance Dashboard</h1>
          <p className="text-sawah-muted mt-1">Real-time revenue, reinvestment and profit tracking.</p>
        </div>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Revenue', value: stats.totalRevenue, icon: TrendingUp, color: 'text-sawah-cream' },
          { label: 'Initial Capital', value: stats.totalInvested, icon: DollarSign, color: 'text-orange-400' },
          { label: 'Total Reinvested', value: stats.totalReinvested, icon: PlusCircle, color: 'text-blue-400' },
          { label: 'Total Withdrawn', value: stats.totalWithdrawn, icon: TrendingDown, color: 'text-sawah-danger' },
          { label: 'Net Remaining', value: stats.netRemaining, icon: DollarSign, color: 'text-sawah-success' },
        ].map((stat, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="card p-4 border-b-2 border-b-sawah-border"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`p-1.5 rounded-lg bg-sawah-bg border border-sawah-border`}>
                <stat.icon size={18} className={stat.color} />
              </div>
            </div>
            <p className="text-sawah-muted text-[10px] font-semibold uppercase tracking-wider">{stat.label}</p>
            <h3 className={`text-xl font-serif mt-1 ${stat.color}`}>৳{stat.value.toLocaleString()}</h3>
          </motion.div>
        ))}
      </div>

      {/* Break-Even Tracker */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card p-6 border-sawah-success/20 bg-sawah-success/5"
      >
        <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-sawah-bg rounded-lg border border-sawah-border">
              <Target size={20} className="text-sawah-success" />
            </div>
            <div>
              <h2 className="text-lg font-serif">Break-Even Progress</h2>
              <p className="text-[10px] text-sawah-muted uppercase font-bold tracking-widest">Investment Recovery</p>
            </div>
          </div>
          <div className="text-right">
            {stats.totalInvested <= 0 ? (
              <div className="text-sawah-muted text-xs">
                No initial capital recorded yet
              </div>
            ) : stats.totalRevenue >= stats.totalInvested ? (
              <div className="text-sawah-success font-bold text-sm tracking-tight flex items-center gap-2">
                Break-even reached! 🎉
              </div>
            ) : (
              <div className="text-sawah-muted text-xs">
                ৳{(stats.totalInvested - stats.totalRevenue).toLocaleString()} remaining to break-even
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs mb-1">
            {stats.totalInvested <= 0 ? (
              <span className="text-sawah-muted">
                Add initial capital below to track investment recovery against your <span className="font-bold text-sawah-cream">৳{stats.totalRevenue.toLocaleString()}</span> revenue
              </span>
            ) : (
              <span className="text-sawah-muted">
                You've recovered <span className="font-bold text-sawah-cream">৳{stats.totalRevenue.toLocaleString()}</span> of your <span className="font-bold text-sawah-cream">৳{stats.totalInvested.toLocaleString()}</span> initial investment
              </span>
            )}
            <span className="font-bold text-sawah-success">
              {stats.totalInvested > 0
                ? `${Math.min(100, Math.floor((stats.totalRevenue / stats.totalInvested) * 100))}%`
                : '0%'}
            </span>
          </div>
          <div className="h-4 bg-sawah-bg rounded-full overflow-hidden border border-sawah-border">
            <motion.div 
              initial={{ width: 0 }}
              animate={{
                width: `${stats.totalInvested > 0 ? Math.min(100, (stats.totalRevenue / stats.totalInvested) * 100) : 0}%`,
              }}
              className={`h-full transition-all duration-1000 ${stats.totalInvested > 0 && stats.totalRevenue >= stats.totalInvested ? 'bg-sawah-success' : 'bg-sawah-cream'}`}
            />
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Monthly Profit & Distribution */}
        <section className="space-y-6">
          <div className="card p-6 space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-sawah-track rounded-lg border border-sawah-border">
                <PieChart size={20} className="text-sawah-cream" />
              </div>
              <h2 className="text-xl font-serif">Monthly Profit ({currentMonth})</h2>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-4">
                <div>
                  <label className="label">Revenue This Month</label>
                  <p className="text-2xl font-medium">৳{stats.monthlyRevenue.toLocaleString()}</p>
                </div>
                <div>
                  <label className="label">COGS (Product Costs)</label>
                  <p className="text-sm font-medium text-blue-400">৳{stats.monthlyCOGS.toLocaleString()}</p>
                  <p className="text-[10px] text-sawah-muted">Sum of (qty × product cost)</p>
                </div>
                <div>
                  <label className="label">Monthly Other Costs (৳)</label>
                  <div className="flex gap-2">
                    <input 
                      type="number" 
                      value={costs}
                      onChange={(e) => setCosts(e.target.value)}
                      className="input-field py-1.5"
                    />
                    <button onClick={handleUpdateCosts} className="btn-secondary py-1.5 px-3">Update</button>
                  </div>
                  <p className="text-[10px] text-sawah-muted mt-1">Packaging, electricity, snacks, etc.</p>
                </div>
                <div className="pt-2">
                  <label className="label text-sawah-success">Net Profit</label>
                  <p className="text-3xl font-serif text-sawah-success">৳{stats.monthlyNetProfit.toLocaleString()}</p>
                  <p className="text-[10px] text-sawah-muted">Revenue - COGS - Other Costs</p>
                </div>
              </div>

              <div className="space-y-4 border-l border-sawah-border pl-6">
                <div>
                  <label className="label">Owner Split (%)</label>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-sawah-muted w-12 text-right">Faraz</span>
                      <input 
                        type="number" 
                        value={farazPercent}
                        onChange={(e) => setFarazPercent(parseInt(e.target.value) || 0)}
                        className="input-field py-1 w-16"
                      />
                      <span className="text-xs text-sawah-muted">%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-sawah-muted w-12 text-right">Arifeen</span>
                      <input 
                        type="number" 
                        value={arifeenPercent}
                        onChange={(e) => setArifeenPercent(parseInt(e.target.value) || 0)}
                        className="input-field py-1 w-16"
                      />
                      <span className="text-xs text-sawah-muted">%</span>
                    </div>
                    <button onClick={handleUpdatePercentages} className="btn-secondary w-full py-1 text-xs mt-1">Save Split</button>
                  </div>
                </div>
                
                <div className="pt-2">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-sawah-muted">Faraz Share:</span>
                      <span className="font-semibold text-sawah-cream">৳{((stats.monthlyNetProfit * farazPercent) / 100).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-sawah-muted">Arifeen Share:</span>
                      <span className="font-semibold text-sawah-cream">৳{((stats.monthlyNetProfit * arifeenPercent) / 100).toLocaleString()}</span>
                    </div>
                  </div>
                  <button 
                    onClick={handleDistribute}
                    className="btn-primary w-full mt-4 flex items-center justify-center gap-2 py-2"
                  >
                    <ArrowRight size={14} />
                    Distribute Profit
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-sawah-bg rounded-lg border border-sawah-border">
                <History size={20} className="text-sawah-cream" />
              </div>
              <h2 className="text-xl font-serif">Distribution History</h2>
            </div>
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 no-scrollbar">
              {distributions.length === 0 ? (
                <p className="text-center text-sawah-muted py-8 text-sm italic">No distribution records found.</p>
              ) : (
                distributions.map((dist) => (
                  <div key={dist.id} className="p-3 bg-sawah-bg/50 border border-sawah-border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sawah-muted">{dist.period}</span>
                      <span className="text-[10px] text-sawah-muted">{formatDate(dist.date)}</span>
                    </div>
                    <div className="flex justify-between items-end">
                      <div className="space-y-1">
                        <p className="text-xs">Faraz: <span className="text-sawah-cream font-medium">৳{dist.farazAmount.toLocaleString()}</span></p>
                        <p className="text-xs">Arifeen: <span className="text-sawah-cream font-medium">৳{dist.arifeenAmount.toLocaleString()}</span></p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-sawah-muted uppercase mb-1">Total Net</p>
                        <p className="text-sm font-serif text-sawah-success">৳{dist.netProfit.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Initial Investment Section (Pre-Business) */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-sawah-bg rounded-lg border border-sawah-border">
                  <DollarSign size={20} className="text-orange-400" />
                </div>
                <h2 className="text-xl font-serif">Initial Investment (Pocket Money)</h2>
              </div>
              <span className="text-xl font-serif text-orange-400">৳{stats.totalInvested.toLocaleString()}</span>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[100px_100px_1fr_auto] gap-2">
                <select 
                  value={investmentInvestor}
                  onChange={(e) => setInvestmentInvestor(e.target.value as any)}
                  className="input-field"
                >
                  <option value="Faraz">Faraz</option>
                  <option value="Arifeen">Arifeen</option>
                </select>
                <input 
                  placeholder="Amount" 
                  type="number" 
                  value={investmentAmount}
                  onChange={(e) => setInvestmentAmount(e.target.value)}
                  className="input-field"
                />
                <input 
                  placeholder="Description (e.g. Printer, First stock)" 
                  value={investmentDesc}
                  onChange={(e) => setInvestmentDesc(e.target.value)}
                  className="input-field"
                />
                <button 
                  onClick={() => handleAddEntry('investments')}
                  className="btn-primary p-3 flex items-center justify-center bg-orange-500 border-orange-500 hover:bg-orange-600"
                >
                  <Plus size={20} />
                </button>
              </div>

              <div className="mt-6 flex flex-wrap gap-4 text-sm mb-4">
                <div className="flex gap-2 items-center bg-sawah-bg px-3 py-1 rounded-full border border-sawah-border">
                  <span className="text-sawah-muted font-bold">Faraz:</span>
                  <span className="font-semibold">৳{investments.filter(i => i.investor === 'Faraz').reduce((sum, i) => sum + i.amount, 0).toLocaleString()}</span>
                </div>
                <div className="flex gap-2 items-center bg-sawah-bg px-3 py-1 rounded-full border border-sawah-border">
                  <span className="text-sawah-muted font-bold">Arifeen:</span>
                  <span className="font-semibold">৳{investments.filter(i => i.investor === 'Arifeen').reduce((sum, i) => sum + i.amount, 0).toLocaleString()}</span>
                </div>
              </div>

              <div className="mt-2 space-y-2 max-h-[300px] overflow-y-auto pr-2 no-scrollbar">
                {investments.map((i) => (
                  <div key={i.id} className="flex items-center justify-between p-3 bg-sawah-bg/30 border border-sawah-border rounded-lg hover:bg-sawah-bg/50 transition-colors">
                    <div>
                      <p className="text-sm font-medium">{i.description}</p>
                      <p className="text-[10px] text-sawah-muted uppercase mt-0.5">
                        <span className="font-bold text-orange-400">{i.investor}</span> • {formatDate(i.date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold text-orange-400">৳{i.amount.toLocaleString()}</span>
                      {confirmDeleteKey === `investments:${i.id}` ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry('investments', i.id)}
                            className="bg-sawah-danger text-white text-[10px] font-bold uppercase px-2 py-1 rounded"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="text-sawah-muted text-[10px] uppercase px-1.5 py-1 hover:text-sawah-cream"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`investments:${i.id}`)}
                          aria-label={`Delete investment ${i.description}`}
                          className="text-sawah-muted hover:text-sawah-danger transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {investments.length === 0 && <p className="text-center text-sawah-muted py-8 text-sm italic">No initial investment entries.</p>}
              </div>
            </div>
          </div>
        </section>

        {/* Reinvested & Withdrawn */}
        <section className="space-y-8">
          {/* Reinvested Section */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-sawah-bg rounded-lg border border-sawah-border">
                  <PlusCircle size={20} className="text-blue-400" />
                </div>
                <h2 className="text-xl font-serif">Reinvested</h2>
              </div>
              <span className="text-xl font-serif text-blue-400">৳{reinvestments.reduce((sum, r) => sum + r.amount, 0).toLocaleString()}</span>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr_auto] gap-2">
                <input 
                  placeholder="Amount" 
                  type="number" 
                  value={reinvestmentAmount}
                  onChange={(e) => setReinvestmentAmount(e.target.value)}
                  className="input-field"
                />
                <input 
                  placeholder="Description (e.g. Bulk Frame Purchase)" 
                  value={reinvestmentDesc}
                  onChange={(e) => setReinvestmentDesc(e.target.value)}
                  className="input-field"
                />
                <button 
                  onClick={() => handleAddEntry('reinvestments')}
                  className="btn-primary p-3 flex items-center justify-center"
                >
                  <Plus size={20} />
                </button>
              </div>

              <div className="mt-6 space-y-2 max-h-[300px] overflow-y-auto pr-2 no-scrollbar">
                {reinvestments.map((r) => (
                  <div key={r.id} className="flex items-center justify-between p-3 bg-sawah-bg/30 border border-sawah-border rounded-lg hover:bg-sawah-bg/50 transition-colors">
                    <div>
                      <p className="text-sm font-medium">{r.description}</p>
                      <p className="text-[10px] text-sawah-muted uppercase mt-0.5">{formatDate(r.date)}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold text-blue-400">৳{r.amount.toLocaleString()}</span>
                      {confirmDeleteKey === `reinvestments:${r.id}` ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry('reinvestments', r.id)}
                            className="bg-sawah-danger text-white text-[10px] font-bold uppercase px-2 py-1 rounded"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="text-sawah-muted text-[10px] uppercase px-1.5 py-1 hover:text-sawah-cream"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`reinvestments:${r.id}`)}
                          aria-label={`Delete reinvestment ${r.description}`}
                          className="text-sawah-muted hover:text-sawah-danger transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {reinvestments.length === 0 && <p className="text-center text-sawah-muted py-8 text-sm italic">No reinvestment entries.</p>}
              </div>
            </div>
          </div>

          {/* Withdrawn Section */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-sawah-bg rounded-lg border border-sawah-border">
                  <TrendingDown size={20} className="text-sawah-danger" />
                </div>
                <h2 className="text-xl font-serif">Withdrawn</h2>
              </div>
              <span className="text-xl font-serif text-sawah-danger">৳{withdrawals.reduce((sum, w) => sum + w.amount, 0).toLocaleString()}</span>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr_auto] gap-2">
                <input 
                  placeholder="Amount" 
                  type="number" 
                  value={withdrawalAmount}
                  onChange={(e) => setWithdrawalAmount(e.target.value)}
                  className="input-field"
                />
                <input 
                  placeholder="Description (e.g. Faraz School Fees)" 
                  value={withdrawalDesc}
                  onChange={(e) => setWithdrawalDesc(e.target.value)}
                  className="input-field"
                />
                <button 
                  onClick={() => handleAddEntry('withdrawals')}
                  className="btn-primary p-3 flex items-center justify-center bg-sawah-danger border-sawah-danger hover:bg-sawah-danger/80"
                >
                  <Plus size={20} />
                </button>
              </div>

              <div className="mt-6 space-y-2 max-h-[300px] overflow-y-auto pr-2 no-scrollbar">
                {withdrawals.map((w) => (
                  <div key={w.id} className="flex items-center justify-between p-3 bg-sawah-bg/30 border border-sawah-border rounded-lg hover:bg-sawah-bg/50 transition-colors">
                    <div>
                      <p className="text-sm font-medium">{w.description}</p>
                      <p className="text-[10px] text-sawah-muted uppercase mt-0.5">{formatDate(w.date)}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold text-sawah-danger">৳{w.amount.toLocaleString()}</span>
                      {confirmDeleteKey === `withdrawals:${w.id}` ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry('withdrawals', w.id)}
                            className="bg-sawah-danger text-white text-[10px] font-bold uppercase px-2 py-1 rounded"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="text-sawah-muted text-[10px] uppercase px-1.5 py-1 hover:text-sawah-cream"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`withdrawals:${w.id}`)}
                          aria-label={`Delete withdrawal ${w.description}`}
                          className="text-sawah-muted hover:text-sawah-danger transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {withdrawals.length === 0 && <p className="text-center text-sawah-muted py-8 text-sm italic">No withdrawal entries.</p>}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
