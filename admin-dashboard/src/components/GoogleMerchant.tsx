import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Store,
  RefreshCw,
  UploadCloud,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Eye,
  ShieldCheck,
  ShieldOff,
  History,
  Settings2,
  Trash2,
  Search,
  ChevronDown,
  ChevronUp,
  X,
  ExternalLink,
} from 'lucide-react';
import {
  type MerchantBulkBatchResponse,
  type MerchantCatalogItem,
  type MerchantPreviewResponse,
  type MerchantSettings,
  type MerchantSyncRun,
  approveAllPublishedForMerchant,
  approveProductForMerchant,
  deleteManagedMerchantProduct,
  fetchMerchantDashboardData,
  getNextDhakaRunIso,
  previewMerchantProduct,
  refreshMerchantStatuses,
  revokeProductMerchantApproval,
  syncAllMerchantProductsBatch,
  syncOneMerchantProduct,
  updateMerchantSettings,
} from '../lib/merchant';
import { toast } from '../lib/toast';

type ActiveTab = 'products' | 'history' | 'automation';
type StatusFilter = 'all' | 'approved' | 'waiting' | 'synced' | 'disapproved' | 'failed';

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatDhakaTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '02:00 Asia/Dhaka';
  return d.toLocaleString('en-GB', {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  }) + ' (Asia/Dhaka)';
}

function GoogleStatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'approved':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-sawah-success/20 text-sawah-success border border-sawah-success/30">
          <CheckCircle2 size={12} />
          Approved
        </span>
      );
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-sawah-warning/20 text-sawah-warning border border-sawah-warning/30">
          <Clock size={12} />
          Pending
        </span>
      );
    case 'disapproved':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-sawah-danger/20 text-sawah-danger border border-sawah-danger/30">
          <XCircle size={12} />
          Disapproved
        </span>
      );
    case 'limited':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-sawah-warning/20 text-sawah-warning border border-sawah-warning/40">
          <AlertTriangle size={12} />
          Limited
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-sawah-sidebar text-sawah-muted border border-sawah-border">
          Not Checked
        </span>
      );
  }
}

function SyncStateBadge({ status }: { status: string }) {
  switch (status) {
    case 'synced':
      return (
        <span className="text-[11px] font-medium text-sawah-success">Synced</span>
      );
    case 'failed':
    case 'invalid':
      return (
        <span className="text-[11px] font-medium text-sawah-danger uppercase">
          {status}
        </span>
      );
    case 'deleted':
      return (
        <span className="text-[11px] font-medium text-sawah-muted">Removed</span>
      );
    default:
      return (
        <span className="text-[11px] font-medium text-sawah-muted">Not synced</span>
      );
  }
}

export function GoogleMerchant() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MerchantCatalogItem[]>([]);
  const [runs, setRuns] = useState<MerchantSyncRun[]>([]);
  const [settings, setSettings] = useState<MerchantSettings | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);

  // Action states
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [refreshingStatuses, setRefreshingStatuses] = useState(false);
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<MerchantBulkBatchResponse | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Approval modal state (individual)
  const [approvingItem, setApprovingItem] = useState<MerchantCatalogItem | null>(null);
  const [rightsChecked, setRightsChecked] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');

  // Bulk approval modal state (Approve All)
  const [approveAllModalOpen, setApproveAllModalOpen] = useState(false);
  const [bulkRightsChecked, setBulkRightsChecked] = useState(false);
  const [bulkReviewNotes, setBulkReviewNotes] = useState('');
  const [bulkApproving, setBulkApproving] = useState(false);

  // Preview modal state
  const [previewData, setPreviewData] = useState<MerchantPreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchMerchantDashboardData();
      setItems(data.items);
      setRuns(data.runs);
      setSettings(data.settings);
    } catch (err: any) {
      toast.error('Failed to load Google Merchant data', err?.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Overview KPI calculations
  const stats = useMemo(() => {
    let approved = 0;
    let waiting = 0;
    let synced = 0;
    let pendingOnGoogle = 0;
    let disapprovedOnGoogle = 0;
    let syncFailures = 0;

    for (const item of items) {
      const c = item.control;
      if (c?.approved_for_sync && c?.rights_confirmed) {
        approved += 1;
      } else {
        waiting += 1;
      }
      if (c?.last_sync_status === 'synced') synced += 1;
      if (c?.last_sync_status === 'failed' || c?.last_sync_status === 'invalid') {
        syncFailures += 1;
      }
      if (c?.google_status === 'pending') pendingOnGoogle += 1;
      if (c?.google_status === 'disapproved') disapprovedOnGoogle += 1;
    }

    return {
      totalPublished: items.length,
      approved,
      waiting,
      synced,
      pendingOnGoogle,
      disapprovedOnGoogle,
      syncFailures,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const c = item.control;
      const isApproved = Boolean(c?.approved_for_sync && c?.rights_confirmed);

      if (statusFilter === 'approved' && !isApproved) return false;
      if (statusFilter === 'waiting' && isApproved) return false;
      if (statusFilter === 'synced' && c?.last_sync_status !== 'synced') return false;
      if (statusFilter === 'disapproved' && c?.google_status !== 'disapproved') return false;
      if (
        statusFilter === 'failed' &&
        c?.last_sync_status !== 'failed' &&
        c?.last_sync_status !== 'invalid'
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = item.product.name.toLowerCase().includes(q);
        const matchSlug = item.product.slug.toLowerCase().includes(q);
        if (!matchName && !matchSlug) return false;
      }

      return true;
    });
  }, [items, statusFilter, searchQuery]);

  const handleOpenApproveModal = (item: MerchantCatalogItem) => {
    setApprovingItem(item);
    setRightsChecked(false);
    setReviewNotes(item.control?.review_notes || '');
  };

  const handleConfirmApproval = async () => {
    if (!approvingItem || !rightsChecked) return;
    setBusyProductId(approvingItem.product.id);
    try {
      await approveProductForMerchant(approvingItem.product.id, reviewNotes);
      toast.success(
        'Product approved for Google Merchant',
        `"${approvingItem.product.name}" is now eligible for synchronization.`
      );
      setApprovingItem(null);
      await loadData();
    } catch (err: any) {
      toast.error('Approval failed', err?.message);
    } finally {
      setBusyProductId(null);
    }
  };

  const pendingApprovalItems = useMemo(() => {
    return items.filter(
      (item) => !(item.control?.approved_for_sync && item.control?.rights_confirmed)
    );
  }, [items]);

  const pendingWithIpWarningsCount = useMemo(() => {
    return pendingApprovalItems.filter((item) => item.ipAdvisoryLabels.length > 0).length;
  }, [pendingApprovalItems]);

  const handleOpenApproveAllModal = () => {
    setBulkRightsChecked(false);
    setBulkReviewNotes('');
    setApproveAllModalOpen(true);
  };

  const handleConfirmApproveAll = async () => {
    if (!bulkRightsChecked || bulkApproving) return;
    setBulkApproving(true);
    try {
      const res = await approveAllPublishedForMerchant(bulkReviewNotes);
      if (res.failedCount > 0) {
        toast.error(
          `Approved ${res.approvedCount} product${res.approvedCount === 1 ? '' : 's'} with ${res.failedCount} failure${res.failedCount === 1 ? '' : 's'}`,
          res.failures.slice(0, 3).map((f) => `${f.slug}: ${f.error}`).join(' | ')
        );
      } else {
        toast.success(
          `Approved ${res.approvedCount} published product${res.approvedCount === 1 ? '' : 's'}`,
          'Products are now eligible for synchronization. Click "Sync All Approved" when ready to upload.'
        );
      }
      setApproveAllModalOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error('Bulk approval failed', err?.message);
    } finally {
      setBulkApproving(false);
    }
  };

  const handleRevokeApproval = async (item: MerchantCatalogItem) => {
    setBusyProductId(item.product.id);
    try {
      await revokeProductMerchantApproval(item.product.id);
      toast.info(
        'Approval revoked',
        item.control?.managed_by_integration
          ? `"${item.product.name}" will be removed from Merchant Center on the next sync, or click Remove now.`
          : `"${item.product.name}" will no longer be synchronized.`
      );
      await loadData();
    } catch (err: any) {
      toast.error('Failed to revoke approval', err?.message);
    } finally {
      setBusyProductId(null);
    }
  };

  const handleDeleteManaged = async (item: MerchantCatalogItem) => {
    setBusyProductId(item.product.id);
    try {
      const res = await deleteManagedMerchantProduct(item.product.id);
      toast.success(
        'Removed from Google Merchant Center',
        `Product input "${res.deletedOfferId}" was deleted.`
      );
      await loadData();
    } catch (err: any) {
      toast.error('Merchant removal failed', err?.message);
    } finally {
      setBusyProductId(null);
    }
  };

  const handlePreview = async (item: MerchantCatalogItem) => {
    setPreviewLoading(true);
    setPreviewData(null);
    try {
      const res = await previewMerchantProduct(item.product.id);
      setPreviewData(res);
    } catch (err: any) {
      toast.error('Preview failed', err?.message);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSyncOne = async (item: MerchantCatalogItem) => {
    setBusyProductId(item.product.id);
    try {
      const res = await syncOneMerchantProduct(item.product.id);
      toast.success(
        'Product submitted to Google Merchant',
        `Offer "${res.submittedOfferId}" upserted successfully.`
      );
      await loadData();
    } catch (err: any) {
      toast.error('Single-product sync failed', err?.message);
    } finally {
      setBusyProductId(null);
    }
  };

  const handleSyncAll = async () => {
    if (bulkSyncing) return;
    setBulkSyncing(true);
    setBulkProgress(null);

    try {
      let currentRunId: string | undefined = undefined;
      let latest: MerchantBulkBatchResponse;

      do {
        latest = await syncAllMerchantProductsBatch({
          runId: currentRunId,
          batchSize: settings?.batch_size || 15,
        });
        currentRunId = latest.runId;
        setBulkProgress(latest);
      } while (latest.hasMore);

      toast.success(
        'Bulk synchronization finished',
        `Synced: ${latest.succeededCount}, Skipped: ${latest.skippedCount}, Deleted: ${latest.deletedCount}, Invalid: ${latest.invalidCount}, Failed: ${latest.failedCount}`
      );
      await loadData();
    } catch (err: any) {
      toast.error('Bulk synchronization failed', err?.message);
      await loadData();
    } finally {
      setBulkSyncing(false);
    }
  };

  const handleRefreshStatuses = async () => {
    if (refreshingStatuses) return;
    setRefreshingStatuses(true);
    try {
      const res = await refreshMerchantStatuses();
      toast.success(
        'Google Merchant statuses refreshed',
        `Matched ${res.matchedManagedCount} managed products across ${res.googleProductsCount} Google records.`
      );
      await loadData();
    } catch (err: any) {
      toast.error('Status refresh failed', err?.message);
    } finally {
      setRefreshingStatuses(false);
    }
  };

  const handleToggleScheduledSync = async () => {
    if (!settings || savingSettings) return;
    setSavingSettings(true);
    try {
      const updated = await updateMerchantSettings({
        scheduled_sync_enabled: !settings.scheduled_sync_enabled,
      });
      setSettings(updated);
      toast.success(
        updated.scheduled_sync_enabled
          ? 'Daily scheduled sync enabled'
          : 'Daily scheduled sync paused',
        'Schedule runs daily at 02:00 Asia/Dhaka.'
      );
    } catch (err: any) {
      toast.error('Failed to update automation settings', err?.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const recentErrors = useMemo(() => {
    return runs.filter(
      (r) => r.status === 'failed' || r.status === 'completed_with_errors' || r.error_message
    ).slice(0, 5);
  }, [runs]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 border-4 border-sawah-cream border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Store className="w-6 h-6 text-sawah-cream" />
            <h1 className="text-3xl font-serif text-sawah-cream">Google Merchant Center</h1>
          </div>
          <p className="text-xs text-sawah-muted mt-1">
            Account 5910526192 · Feed BD (en) · Primary API Data Source 10796753105
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleRefreshStatuses}
            disabled={refreshingStatuses || bulkSyncing || bulkApproving}
            className="btn-secondary flex items-center gap-2 text-sm cursor-pointer"
          >
            <RefreshCw size={15} className={refreshingStatuses ? 'animate-spin' : ''} />
            <span>{refreshingStatuses ? 'Refreshing...' : 'Refresh Google Statuses'}</span>
          </button>

          <button
            onClick={handleOpenApproveAllModal}
            disabled={bulkApproving || bulkSyncing || stats.waiting === 0}
            className="btn-secondary flex items-center gap-2 text-sm cursor-pointer"
            title={
              stats.waiting === 0
                ? 'All published products are already approved'
                : `Approve all ${stats.waiting} unapproved published products`
            }
          >
            <ShieldCheck size={15} />
            <span>
              {bulkApproving
                ? 'Approving...'
                : stats.waiting > 0
                ? `Approve All (${stats.waiting})`
                : 'Approve All'}
            </span>
          </button>

          <button
            onClick={handleSyncAll}
            disabled={bulkSyncing || refreshingStatuses || bulkApproving}
            className="btn-primary flex items-center gap-2 text-sm cursor-pointer"
          >
            <UploadCloud size={15} className={bulkSyncing ? 'animate-bounce' : ''} />
            <span>{bulkSyncing ? 'Syncing Approved...' : 'Sync All Approved'}</span>
          </button>
        </div>
      </div>

      {/* Live Bulk Sync Progress Banner */}
      {bulkProgress && (
        <div className="card border-sawah-cream/40 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-sawah-cream uppercase tracking-wider">
              {bulkSyncing ? 'Bulk Synchronization In Progress' : 'Latest Bulk Sync Report'}
            </span>
            <span className="text-sawah-muted font-mono">
              {bulkProgress.processedItems} / {bulkProgress.totalItems} processed
            </span>
          </div>
          <div className="w-full h-2 bg-sawah-sidebar rounded-full overflow-hidden">
            <div
              className="h-full bg-sawah-cream transition-all duration-300"
              style={{
                width:
                  bulkProgress.totalItems > 0
                    ? `${Math.round((bulkProgress.processedItems / bulkProgress.totalItems) * 100)}%`
                    : '100%',
              }}
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-sawah-muted pt-1">
            <span className="text-sawah-success">Synced: {bulkProgress.succeededCount}</span>
            <span>Skipped (unchanged): {bulkProgress.skippedCount}</span>
            <span>Removed: {bulkProgress.deletedCount}</span>
            <span className="text-sawah-warning">Invalid: {bulkProgress.invalidCount}</span>
            <span className="text-sawah-danger">Failed: {bulkProgress.failedCount}</span>
          </div>
        </div>
      )}

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Published', value: stats.totalPublished, tone: 'text-sawah-cream' },
          { label: 'Approved', value: stats.approved, tone: 'text-sawah-success' },
          { label: 'Waiting Review', value: stats.waiting, tone: 'text-sawah-warning' },
          { label: 'Synchronized', value: stats.synced, tone: 'text-sawah-cream' },
          { label: 'Google Pending', value: stats.pendingOnGoogle, tone: 'text-sawah-warning' },
          { label: 'Google Disapproved', value: stats.disapprovedOnGoogle, tone: 'text-sawah-danger' },
          { label: 'Sync Failures', value: stats.syncFailures, tone: 'text-sawah-danger' },
        ].map((kpi) => (
          <div key={kpi.label} className="card p-4">
            <p className="text-[10px] uppercase tracking-wider text-sawah-muted font-medium">
              {kpi.label}
            </p>
            <p className={`text-2xl font-serif mt-1 tabular-nums ${kpi.tone}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-sawah-border pb-2">
        {[
          { id: 'products' as ActiveTab, label: 'Products & Approvals', icon: Store },
          { id: 'automation' as ActiveTab, label: 'Automation Settings', icon: Settings2 },
          { id: 'history' as ActiveTab, label: 'Sync History', icon: History },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-sawah-cream text-sawah-bg'
                : 'text-sawah-muted hover:text-sawah-cream hover:bg-sawah-card'
            }`}
          >
            <tab.icon size={14} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: PRODUCTS & APPROVALS */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-sawah-muted"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search published products by title or slug..."
                className="input-field pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['waiting', 'Waiting Review'],
                  ['approved', 'Approved'],
                  ['synced', 'Synced'],
                  ['disapproved', 'Disapproved'],
                  ['failed', 'Failed'],
                ] as Array<[StatusFilter, string]>
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  onClick={() => setStatusFilter(val)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer border ${
                    statusFilter === val
                      ? 'bg-sawah-cream text-sawah-bg border-sawah-cream'
                      : 'bg-sawah-sidebar text-sawah-muted border-sawah-border hover:text-sawah-cream'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-sawah-border bg-sawah-sidebar/60 text-[10px] uppercase tracking-wider text-sawah-muted">
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-3">Price</th>
                    <th className="py-3 px-3">Approval</th>
                    <th className="py-3 px-3">Sync State</th>
                    <th className="py-3 px-3">Google Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sawah-border/60 text-sm">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sawah-muted text-xs">
                        No published products match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const c = item.control;
                      const isApproved = Boolean(c?.approved_for_sync && c?.rights_confirmed);
                      const isBusy = busyProductId === item.product.id;
                      const issues = c?.google_item_level_issues || [];
                      const isExpanded = expandedProductId === item.product.id;

                      return (
                        <tr
                          key={item.product.id}
                          className="hover:bg-sawah-sidebar/30 transition-colors align-top"
                        >
                          <td className="py-3.5 px-4">
                            <div className="flex items-start gap-3">
                              {item.primaryImageUrl ? (
                                <img
                                  src={item.primaryImageUrl}
                                  alt={item.product.name}
                                  className="w-12 h-14 object-cover rounded border border-sawah-border bg-sawah-sidebar shrink-0"
                                />
                              ) : (
                                <div className="w-12 h-14 rounded border border-sawah-border bg-sawah-sidebar flex items-center justify-center text-[10px] text-sawah-muted shrink-0">
                                  No Img
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-medium text-sawah-cream truncate max-w-xs">
                                  {item.product.name}
                                </p>
                                <p className="text-[11px] font-mono text-sawah-muted">
                                  {item.product.slug}
                                </p>
                                {item.ipAdvisoryLabels.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-1.5">
                                    {item.ipAdvisoryLabels.map((lbl) => (
                                      <span
                                        key={lbl}
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-sawah-warning/15 text-sawah-warning border border-sawah-warning/30"
                                        title="Advisory label only — administrator must confirm licensing/ownership before approving."
                                      >
                                        <AlertTriangle size={10} />
                                        Review IP: {lbl}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {(issues.length > 0 || c?.last_sync_error || c?.google_expiration_date) && (
                                  <button
                                    onClick={() =>
                                      setExpandedProductId(isExpanded ? null : item.product.id)
                                    }
                                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-sawah-muted hover:text-sawah-cream cursor-pointer"
                                  >
                                    {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                    <span>
                                      {issues.length > 0
                                        ? `${issues.length} Google issue${issues.length > 1 ? 's' : ''}`
                                        : 'Details & timestamps'}
                                    </span>
                                  </button>
                                )}
                                {isExpanded && (
                                  <div className="mt-2 p-2.5 rounded bg-sawah-sidebar border border-sawah-border text-xs space-y-1.5 max-w-md">
                                    {c?.last_sync_error && (
                                      <p className="text-sawah-danger">
                                        <strong>Last sync error:</strong> {c.last_sync_error}
                                      </p>
                                    )}
                                    {c?.google_creation_date && (
                                      <p className="text-sawah-muted">
                                        Google created: {formatDateTime(c.google_creation_date)}
                                      </p>
                                    )}
                                    {c?.google_last_update_date && (
                                      <p className="text-sawah-muted">
                                        Google updated: {formatDateTime(c.google_last_update_date)}
                                      </p>
                                    )}
                                    {c?.google_expiration_date && (
                                      <p className="text-sawah-muted">
                                        Google expiration: {formatDateTime(c.google_expiration_date)}
                                      </p>
                                    )}
                                    {issues.map((issue, idx) => (
                                      <div
                                        key={`${issue.code}-${idx}`}
                                        className="pt-1.5 border-t border-sawah-border/60"
                                      >
                                        <p className="font-semibold text-sawah-warning">
                                          [{issue.severity}] {issue.description || issue.code}
                                        </p>
                                        {issue.detail && (
                                          <p className="text-sawah-muted mt-0.5">{issue.detail}</p>
                                        )}
                                        {issue.documentation && (
                                          <a
                                            href={issue.documentation}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 text-sawah-cream underline mt-0.5"
                                          >
                                            Google Policy Docs <ExternalLink size={10} />
                                          </a>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-3 font-mono text-xs text-sawah-cream whitespace-nowrap">
                            ৳{item.product.base_price}
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            {isApproved ? (
                              <div>
                                <span className="inline-flex items-center gap-1 text-xs text-sawah-success font-medium">
                                  <ShieldCheck size={13} />
                                  Approved
                                </span>
                                <p className="text-[10px] text-sawah-muted mt-0.5">
                                  {formatDateTime(c?.reviewed_at)}
                                </p>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-sawah-muted">
                                <ShieldOff size={13} />
                                Waiting Review
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <SyncStateBadge status={c?.last_sync_status || 'never'} />
                            <p className="text-[10px] text-sawah-muted mt-0.5">
                              {formatDateTime(c?.last_synced_at)}
                            </p>
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <GoogleStatusBadge status={c?.google_status || 'unknown'} />
                            {c?.status_checked_at && (
                              <p className="text-[10px] text-sawah-muted mt-0.5">
                                Checked {formatDateTime(c.status_checked_at)}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                onClick={() => handlePreview(item)}
                                disabled={isBusy || previewLoading}
                                className="px-2.5 py-1.5 rounded bg-sawah-sidebar border border-sawah-border text-xs text-sawah-cream hover:bg-sawah-bg inline-flex items-center gap-1 cursor-pointer"
                                title="Dry-run preview & image check"
                              >
                                <Eye size={12} />
                                Preview
                              </button>

                              {!isApproved ? (
                                <button
                                  onClick={() => handleOpenApproveModal(item)}
                                  disabled={isBusy}
                                  className="px-2.5 py-1.5 rounded bg-sawah-cream text-sawah-bg text-xs font-medium hover:bg-sawah-cream-hover inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <ShieldCheck size={12} />
                                  Approve
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleSyncOne(item)}
                                    disabled={isBusy || bulkSyncing}
                                    className="px-2.5 py-1.5 rounded bg-sawah-cream text-sawah-bg text-xs font-medium hover:bg-sawah-cream-hover inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <UploadCloud size={12} />
                                    {isBusy ? 'Syncing...' : 'Sync One'}
                                  </button>
                                  <button
                                    onClick={() => handleRevokeApproval(item)}
                                    disabled={isBusy}
                                    className="px-2.5 py-1.5 rounded bg-sawah-sidebar border border-sawah-border text-xs text-sawah-warning hover:bg-sawah-bg inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ShieldOff size={12} />
                                    Revoke
                                  </button>
                                </>
                              )}

                              {!isApproved && c?.managed_by_integration && (
                                <button
                                  onClick={() => handleDeleteManaged(item)}
                                  disabled={isBusy}
                                  className="px-2.5 py-1.5 rounded bg-sawah-danger/20 border border-sawah-danger/40 text-xs text-sawah-danger hover:bg-sawah-danger/30 inline-flex items-center gap-1 cursor-pointer"
                                  title="Immediately delete previously managed input from Google Merchant Center"
                                >
                                  <Trash2 size={12} />
                                  Remove
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AUTOMATION SETTINGS */}
      {activeTab === 'automation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-serif text-sawah-cream">
                  Daily Scheduled Synchronization
                </h2>
                <p className="text-xs text-sawah-muted mt-1">
                  Automatically synchronizes approved published products, refreshes items approaching
                  Google&apos;s 30-day expiration, removes disabled/archived managed items, and updates
                  statuses daily at 02:00 Asia/Dhaka.
                </p>
              </div>
              <button
                onClick={handleToggleScheduledSync}
                disabled={savingSettings || !settings}
                className={`px-4 py-2 rounded-md text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer shrink-0 ${
                  settings?.scheduled_sync_enabled
                    ? 'bg-sawah-success text-sawah-bg'
                    : 'bg-sawah-sidebar text-sawah-muted border border-sawah-border'
                }`}
              >
                {settings?.scheduled_sync_enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-sawah-border">
              <div>
                <p className="label">Next Scheduled Run</p>
                <p className="text-sm text-sawah-cream font-mono">
                  {settings?.scheduled_sync_enabled
                    ? formatDhakaTime(getNextDhakaRunIso())
                    : 'Paused (enable to resume)'}
                </p>
              </div>
              <div>
                <p className="label">Last Successful Run</p>
                <p className="text-sm text-sawah-cream font-mono">
                  {formatDateTime(settings?.last_successful_run_at)}
                </p>
              </div>
              <div>
                <p className="label">Cron Expression (UTC)</p>
                <p className="text-sm text-sawah-muted font-mono">
                  {settings?.schedule_cron || '0 20 * * *'} (02:00 Asia/Dhaka)
                </p>
              </div>
              <div>
                <p className="label">Expiration Refresh Window</p>
                <p className="text-sm text-sawah-muted font-mono">
                  Every {settings?.refresh_window_days ?? 25} days
                </p>
              </div>
            </div>
          </div>

          <div className="card space-y-4">
            <h2 className="text-xl font-serif text-sawah-cream">Recent Synchronization Errors</h2>
            {recentErrors.length === 0 ? (
              <p className="text-xs text-sawah-muted">
                No recent synchronization errors recorded.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {recentErrors.map((run) => (
                  <li
                    key={run.id}
                    className="p-3 rounded bg-sawah-sidebar border border-sawah-danger/30 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sawah-cream">{run.trigger_source}</span>
                      <span className="text-sawah-muted">{formatDateTime(run.started_at)}</span>
                    </div>
                    <p className="text-sawah-danger">
                      {run.error_message ||
                        `Completed with ${run.failed_count} failed and ${run.invalid_count} invalid items.`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SYNC HISTORY */}
      {activeTab === 'history' && (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sawah-border bg-sawah-sidebar/60 text-[10px] uppercase tracking-wider text-sawah-muted">
                  <th className="py-3 px-4">Started</th>
                  <th className="py-3 px-3">Trigger</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Processed</th>
                  <th className="py-3 px-3">Synced</th>
                  <th className="py-3 px-3">Skipped</th>
                  <th className="py-3 px-3">Deleted</th>
                  <th className="py-3 px-3">Invalid / Failed</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sawah-border/60">
                {runs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-sawah-muted">
                      No synchronization runs recorded yet.
                    </td>
                  </tr>
                ) : (
                  runs.map((run) => (
                    <tr key={run.id} className="hover:bg-sawah-sidebar/30">
                      <td className="py-3 px-4 font-mono whitespace-nowrap">
                        {formatDateTime(run.started_at)}
                      </td>
                      <td className="py-3 px-3 font-mono">{run.trigger_source}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${
                            run.status === 'completed'
                              ? 'bg-sawah-success/20 text-sawah-success'
                              : run.status === 'running'
                              ? 'bg-sawah-warning/20 text-sawah-warning'
                              : 'bg-sawah-danger/20 text-sawah-danger'
                          }`}
                        >
                          {run.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {run.processed_items} / {run.total_items}
                      </td>
                      <td className="py-3 px-3 font-mono text-sawah-success">
                        {run.succeeded_count}
                      </td>
                      <td className="py-3 px-3 font-mono text-sawah-muted">
                        {run.skipped_count}
                      </td>
                      <td className="py-3 px-3 font-mono text-sawah-muted">
                        {run.deleted_count}
                      </td>
                      <td className="py-3 px-3 font-mono text-sawah-danger">
                        {run.invalid_count} / {run.failed_count}
                      </td>
                      <td className="py-3 px-4 text-sawah-muted max-w-xs truncate">
                        {run.error_message || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RIGHTS & APPROVAL CONFIRMATION MODAL */}
      {approvingItem && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-sawah-card border border-sawah-border rounded-lg max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-serif text-sawah-cream">
                  Approve Product for Google Merchant
                </h3>
                <p className="text-xs text-sawah-muted mt-1">{approvingItem.product.name}</p>
              </div>
              <button
                onClick={() => setApprovingItem(null)}
                className="text-sawah-muted hover:text-sawah-cream cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {approvingItem.ipAdvisoryLabels.length > 0 && (
              <div className="p-3 rounded bg-sawah-warning/15 border border-sawah-warning/40 text-xs text-sawah-warning space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle size={14} />
                  Intellectual Property Advisory Warning
                </p>
                <p>
                  Detected potential third-party IP indicators:{' '}
                  <strong>{approvingItem.ipAdvisoryLabels.join(', ')}</strong>. Only approve if
                  SAWAH holds commercial rights or valid licensing.
                </p>
              </div>
            )}

            <label className="flex items-start gap-3 p-3 rounded bg-sawah-sidebar border border-sawah-border cursor-pointer">
              <input
                type="checkbox"
                checked={rightsChecked}
                onChange={(e) => setRightsChecked(e.target.checked)}
                className="mt-0.5 accent-sawah-cream"
              />
              <span className="text-xs text-sawah-cream leading-relaxed">
                I confirm that the artwork and any included third-party intellectual property,
                characters, trademarks, or logos in this product are owned by SAWAH or properly
                licensed for commercial sale and Google Shopping advertising.
              </span>
            </label>

            <div>
              <label className="label">Review Notes (Optional)</label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="e.g., Original SAWAH artwork, verified framed photo..."
                className="input-field"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setApprovingItem(null)}
                className="btn-secondary text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmApproval}
                disabled={!rightsChecked || busyProductId === approvingItem.product.id}
                className="btn-primary text-xs cursor-pointer"
              >
                Confirm Rights & Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BULK APPROVAL CONFIRMATION MODAL (APPROVE ALL PUBLISHED) */}
      {approveAllModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-sawah-card border border-sawah-border rounded-lg max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-serif text-sawah-cream">
                  Approve All Published Products
                </h3>
                <p className="text-xs text-sawah-muted mt-1">
                  This will approve{' '}
                  <strong className="text-sawah-cream">{stats.waiting}</strong> unapproved
                  published product{stats.waiting === 1 ? '' : 's'} for Google Merchant Center.
                  Draft and archived products are skipped, and no products will be uploaded until
                  you run Sync All Approved.
                </p>
              </div>
              <button
                onClick={() => !bulkApproving && setApproveAllModalOpen(false)}
                className="text-sawah-muted hover:text-sawah-cream cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {pendingWithIpWarningsCount > 0 && (
              <div className="p-3 rounded bg-sawah-warning/15 border border-sawah-warning/40 text-xs text-sawah-warning space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle size={14} />
                  Advisory IP/Trademark Notice ({pendingWithIpWarningsCount} product
                  {pendingWithIpWarningsCount === 1 ? '' : 's'})
                </p>
                <p>
                  {pendingWithIpWarningsCount} of these products matched advisory brand/character
                  keywords. These warnings are advisory only and do not block bulk approval.
                </p>
              </div>
            )}

            <label className="flex items-start gap-3 p-3 rounded bg-sawah-sidebar border border-sawah-border cursor-pointer">
              <input
                type="checkbox"
                checked={bulkRightsChecked}
                onChange={(e) => setBulkRightsChecked(e.target.checked)}
                className="mt-0.5 accent-sawah-cream"
              />
              <span className="text-xs text-sawah-cream leading-relaxed">
                I have reviewed the published catalogue and take responsibility for ensuring SAWAH
                holds the commercial rights or licenses needed for all included artwork, characters,
                trademarks, and logos.
              </span>
            </label>

            <div>
              <label className="label">Review Notes (Optional)</label>
              <textarea
                rows={2}
                value={bulkReviewNotes}
                onChange={(e) => setBulkReviewNotes(e.target.value)}
                placeholder="e.g., Catalogue rights reviewed by admin before Merchant sync..."
                className="input-field"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setApproveAllModalOpen(false)}
                disabled={bulkApproving}
                className="btn-secondary text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmApproveAll}
                disabled={!bulkRightsChecked || bulkApproving || stats.waiting === 0}
                className="btn-primary text-xs cursor-pointer"
              >
                {bulkApproving
                  ? 'Approving...'
                  : `Approve ${stats.waiting} Product${stats.waiting === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {(previewLoading || previewData) && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-sawah-card border border-sawah-border rounded-lg max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-serif text-sawah-cream">
                Merchant API Dry-Run Preview
              </h3>
              <button
                onClick={() => {
                  setPreviewData(null);
                  setPreviewLoading(false);
                }}
                className="text-sawah-muted hover:text-sawah-cream cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {previewLoading ? (
              <div className="py-12 flex flex-col items-center gap-3 text-xs text-sawah-muted">
                <div className="w-8 h-8 border-2 border-sawah-cream border-t-transparent rounded-full animate-spin" />
                <span>Validating fields and checking live Cloudflare Worker image URLs...</span>
              </div>
            ) : (
              previewData && (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center gap-2">
                    {previewData.validation.valid ? (
                      <span className="px-2.5 py-1 rounded bg-sawah-success/20 text-sawah-success font-semibold">
                        Valid Payload
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded bg-sawah-danger/20 text-sawah-danger font-semibold">
                        Validation Errors Found
                      </span>
                    )}
                    {previewData.payloadHash && (
                      <span className="font-mono text-[10px] text-sawah-muted">
                        SHA-256: {previewData.payloadHash.slice(0, 16)}...
                      </span>
                    )}
                  </div>

                  {previewData.validation.errors.length > 0 && (
                    <div className="p-3 rounded bg-sawah-danger/15 border border-sawah-danger/40 space-y-1">
                      <p className="font-semibold text-sawah-danger">Errors (Blocking)</p>
                      {previewData.validation.errors.map((e, idx) => (
                        <p key={idx} className="text-sawah-danger">
                          • [{e.code}] {e.message}
                        </p>
                      ))}
                    </div>
                  )}

                  {previewData.validation.warnings.length > 0 && (
                    <div className="p-3 rounded bg-sawah-warning/15 border border-sawah-warning/40 space-y-1">
                      <p className="font-semibold text-sawah-warning">Warnings (Review Required)</p>
                      {previewData.validation.warnings.map((w, idx) => (
                        <p key={idx} className="text-sawah-warning">
                          • [{w.code}] {w.message}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <p className="label">Live Image Accessibility Checks</p>
                    {previewData.validation.imageChecks.map((chk) => (
                      <div
                        key={chk.imageId}
                        className="flex items-center justify-between gap-2 p-2 rounded bg-sawah-sidebar border border-sawah-border"
                      >
                        <span className="truncate font-mono text-[11px]">{chk.url}</span>
                        <span
                          className={`shrink-0 font-mono ${
                            chk.ok ? 'text-sawah-success' : 'text-sawah-danger'
                          }`}
                        >
                          {chk.ok ? `HTTP ${chk.status} (${chk.contentType})` : chk.error}
                        </span>
                      </div>
                    ))}
                  </div>

                  {previewData.payload && (
                    <div>
                      <p className="label">Merchant API v1 ProductInput Payload</p>
                      <pre className="p-3 rounded bg-sawah-sidebar border border-sawah-border overflow-x-auto text-[11px] font-mono text-sawah-cream">
                        {JSON.stringify(previewData.payload, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
