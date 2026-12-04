import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useCustomerAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { CustomerOrder, OrderStatus, OrderStatusHistoryEntry } from '../types';
import { fetchCustomerOrders, getOrderById, subscribeToCustomerOrder, subscribeToCustomerOrdersList } from '../services/order-service';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { formatPrice, validateBangladeshiPhone } from '../utils/pricing';
import {
  Package,
  MapPin,
  Shield,
  User as UserIcon,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Truck,
  ExternalLink,
  ChevronRight,
  ArrowLeft,
  Plus,
  Trash2,
  Edit2,
  Mail,
  RefreshCw,
  LogOut,
  X,
  XCircle,
  Copy,
  Check,
  Printer,
} from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { printOrderReceipt } from '../utils/order-receipt';

interface AccountPageProps {
  initialOrderId?: string;
}

export const AccountPage: React.FC<AccountPageProps> = ({ initialOrderId }) => {
  const {
    user,
    profile,
    addresses,
    loading: authLoading,
    isEmailVerified,
    openAuthModal,
    signOut,
    resendVerificationEmail,
    updateProfile,
    addAddress,
    updateAddress,
    deleteAddress,
    updatePassword,
  } = useCustomerAuth();

  const { path, navigate } = useRouter();

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'addresses' | 'security'>('overview');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(initialOrderId || null);
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(null);

  // Orders state
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  // Resend verification feedback
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  // Address form modal state
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addrFullName, setAddrFullName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrCityZone, setAddrCityZone] = useState<'dhaka' | 'outside'>('dhaka');
  const [addrPostalCode, setAddrPostalCode] = useState('');
  const [addrSpecialNotes, setAddrSpecialNotes] = useState('');
  const [addrIsDefault, setAddrIsDefault] = useState(false);
  const [addrError, setAddrError] = useState<string | null>(null);

  // Profile update form state
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password update form state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const [addressListError, setAddressListError] = useState<string | null>(null);

  // Copy tracking number feedback
  const [copiedTracking, setCopiedTracking] = useState(false);

  // Initialize or clear selected order when path changes
  useEffect(() => {
    if (path.startsWith('/account/orders/')) {
      const orderId = path.replace('/account/orders/', '').split('/')[0];
      if (orderId) {
        setSelectedOrderId(orderId);
      }
    } else if (path.startsWith('/order-confirmation/')) {
      const orderId = path.replace('/order-confirmation/', '').split('/')[0];
      if (orderId) {
        setSelectedOrderId(orderId);
      }
    } else if (path === '/account') {
      setSelectedOrderId(null);
    }
  }, [path]);

  // Escape & body scroll lock for Address modal
  useEffect(() => {
    if (!isAddressModalOpen) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAddressModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isAddressModalOpen]);

  // Load orders when authenticated
  const loadOrders = useCallback(async (silent = false) => {
    if (!user) return;
    if (!silent) {
      setOrdersLoading(true);
    }
    try {
      const data = await fetchCustomerOrders();
      setOrders(data);
    } catch (err) {
      console.warn('Failed to load customer orders:', err);
    } finally {
      if (!silent) {
        setOrdersLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    loadOrders(false);
    const unsubscribe = subscribeToCustomerOrdersList(user.id, () => {
      loadOrders(true);
    });
    return () => {
      unsubscribe();
    };
  }, [user, loadOrders]);

  // Populate profile edit form
  useEffect(() => {
    if (profile) {
      setProfileName(profile.fullName || '');
      setProfilePhone(profile.phone || '');
    }
  }, [profile]);

  // Handle Resend Cooldown
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    if (resendCooldown > 0) {
      t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    }
    return () => {
      if (t) clearTimeout(t);
    };
  }, [resendCooldown]);

  const detailRequestIdRef = useRef(0);

  // Fetch detailed selected order with status history
  const loadOrderDetail = useCallback(async (orderId: string, silent = false) => {
    const requestId = ++detailRequestIdRef.current;
    if (!silent) {
      setDetailLoading(true);
    }
    try {
      const order = await getOrderById(orderId);
      if (requestId === detailRequestIdRef.current) {
        setSelectedOrder(order);
        if (order) {
          setOrders((prev) =>
            prev.some((o) => o.orderId === order.orderId)
              ? prev.map((o) => (o.orderId === order.orderId ? { ...o, ...order } : o))
              : prev
          );
        }
      }
    } catch (err) {
      console.warn('Failed to load order detail:', err);
    } finally {
      if (requestId === detailRequestIdRef.current) {
        setDetailLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (selectedOrderId) {
      setSelectedOrder((prev) => (prev?.id === selectedOrderId ? prev : null));
      loadOrderDetail(selectedOrderId, false);
    } else {
      detailRequestIdRef.current += 1;
      setSelectedOrder(null);
      setDetailLoading(false);
    }
  }, [selectedOrderId, loadOrderDetail]);

  // Multiplexed Realtime subscription for selected order (subscribing to order_status_history and orders)
  useEffect(() => {
    if (!selectedOrderId) return;
    const unsubscribe = subscribeToCustomerOrder(selectedOrderId, () => {
      loadOrderDetail(selectedOrderId, true);
    });
    return () => {
      unsubscribe();
    };
  }, [selectedOrderId, loadOrderDetail]);

  // Resend email handler
  const handleResendVerification = async () => {
    if (!user?.email || resendCooldown > 0) return;
    setVerificationNotice(null);
    try {
      const { error } = await resendVerificationEmail(user.email);
      if (error) {
        setVerificationNotice(`Error: ${error.message}`);
      } else {
        setVerificationNotice(`Verification email dispatched to ${user.email}. Check your inbox.`);
        setResendCooldown(60);
      }
    } catch (err: any) {
      setVerificationNotice(err?.message || 'Failed to resend confirmation email.');
    }
  };

  // Profile update handler
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccess(null);
    setProfileError(null);

    const phoneCheck = validateBangladeshiPhone(profilePhone);
    if (profilePhone && !phoneCheck.valid) {
      setProfileError('Please enter a valid 11-digit Bangladeshi mobile number.');
      return;
    }

    try {
      await updateProfile({
        fullName: profileName.trim(),
        phone: profilePhone ? phoneCheck.normalized : '',
      });
      setProfileSuccess('Profile information updated successfully.');
    } catch (err: any) {
      setProfileError(err?.message || 'Failed to update profile.');
    }
  };

  // Password update handler
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSuccess(null);
    setPwError(null);

    if (newPassword.length < 6) {
      setPwError('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }

    try {
      const { error } = await updatePassword(newPassword);
      if (error) {
        setPwError(error.message || 'Failed to update password.');
      } else {
        setPwSuccess('Password changed successfully.');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err: any) {
      setPwError(err?.message || 'Error updating password.');
    }
  };

  // Open address editor modal
  const handleOpenAddressModal = (addressToEdit?: any) => {
    if (addressToEdit) {
      setEditingAddressId(addressToEdit.id);
      setAddrFullName(addressToEdit.fullName);
      setAddrPhone(addressToEdit.phoneNumber);
      setAddrLine(addressToEdit.addressLine);
      setAddrCityZone(addressToEdit.cityZone);
      setAddrPostalCode(addressToEdit.postalCode || '');
      setAddrSpecialNotes(addressToEdit.specialNotes || '');
      setAddrIsDefault(addressToEdit.isDefault);
    } else {
      setEditingAddressId(null);
      setAddrFullName(profile?.fullName || '');
      setAddrPhone(profile?.phone || '');
      setAddrLine('');
      setAddrCityZone('dhaka');
      setAddrPostalCode('');
      setAddrSpecialNotes('');
      setAddrIsDefault(addresses.length === 0);
    }
    setAddrError(null);
    setIsAddressModalOpen(true);
  };

  // Save address handler
  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrError(null);

    if (!addrFullName.trim()) {
      setAddrError('Please provide a contact recipient name.');
      return;
    }

    const phoneCheck = validateBangladeshiPhone(addrPhone);
    if (!phoneCheck.valid) {
      setAddrError(phoneCheck.error || 'Please provide a valid 11-digit Bangladeshi mobile number.');
      return;
    }

    if (!addrLine.trim()) {
      setAddrError('Please provide a complete street address.');
      return;
    }

    try {
      if (editingAddressId) {
        await updateAddress(editingAddressId, {
          fullName: addrFullName.trim(),
          phoneNumber: phoneCheck.normalized,
          addressLine: addrLine.trim(),
          cityZone: addrCityZone,
          postalCode: addrPostalCode.trim() || undefined,
          specialNotes: addrSpecialNotes.trim() || undefined,
          isDefault: addrIsDefault,
        });
      } else {
        await addAddress({
          fullName: addrFullName.trim(),
          phoneNumber: phoneCheck.normalized,
          addressLine: addrLine.trim(),
          cityZone: addrCityZone,
          postalCode: addrPostalCode.trim() || undefined,
          specialNotes: addrSpecialNotes.trim() || undefined,
          isDefault: addrIsDefault,
        });
      }
      setIsAddressModalOpen(false);
    } catch (err: any) {
      setAddrError(err?.message || 'Failed to save address.');
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-5 py-24 text-center">
        <div className="w-8 h-8 border-2 border-[#1F211D] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#77766C] mt-3 font-mono">Loading account details...</p>
      </div>
    );
  }

  // If user is not authenticated, present the sign in barrier
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-5 py-20 text-center">
        <SEOHead
          title="Customer Account | SAWAH"
          description="Sign in or create an account to view and track your handcrafted frame orders in Dhaka."
          canonicalPath="/account"
          noindex={true}
        />
        <div className="w-14 h-14 mx-auto rounded-full bg-[#1F211D]/5 flex items-center justify-center text-[#1F211D] mb-4">
          <UserIcon className="w-7 h-7 stroke-[1.5]" />
        </div>
        <p className="index-label text-[#77766C] mb-1">Customer Account</p>
        <h1 className="font-serif text-3xl font-normal text-[#1F211D]">My SAWAH</h1>
        <p className="text-xs text-[#77766C] mt-2 leading-relaxed">
          Sign in or create an account to view your handcrafted frame orders, track live dispatch progress, and manage delivery addresses.
        </p>

        <div className="mt-8 space-y-3">
          <button
            onClick={() => openAuthModal('sign-in', '/account')}
            className="w-full py-3.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <button
            onClick={() => openAuthModal('sign-up', '/account')}
            className="w-full py-3.5 bg-white border border-[#DED8CC] text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-neutral-50 transition-colors cursor-pointer"
          >
            Create an Account
          </button>
        </div>
      </div>
    );
  }

  // 6-Stage Timeline Mapping Helper
  const STAGES: { key: OrderStatus; label: string; desc: string }[] = [
    { key: 'Pending', label: 'Order Placed', desc: 'Order received and queued for handcrafted preparation.' },
    { key: 'Confirmed', label: 'Confirmed', desc: 'Order details and payment specifications confirmed.' },
    { key: 'Processing', label: 'Processing', desc: 'Custom matting cut, frame joined, and artwork enclosed.' },
    { key: 'Shipped', label: 'Shipped', desc: 'Dispatched with carrier partner.' },
    { key: 'Out for Delivery', label: 'Out for Delivery', desc: 'Local delivery courier assigned for final doorstep drop.' },
    { key: 'Delivered', label: 'Delivered', desc: 'Package received safely.' },
  ];

  // Helper to determine stage index (Completed maps to Delivered milestone index 5)
  const getStageIndex = (status: OrderStatus): number => {
    if (status === 'Completed' || status === 'Delivered') return 5;
    if (status === 'Out for Delivery') return 4;
    if (status === 'Shipped') return 3;
    if (status === 'Processing') return 2;
    if (status === 'Confirmed') return 1;
    return 0; // Pending
  };

  const currentStageIndex = selectedOrder ? getStageIndex(selectedOrder.status) : 0;
  const isTerminalCancelled = selectedOrder?.status === 'Cancelled';
  const isTerminalRefunded = selectedOrder?.status === 'Refunded';

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-16">
      <SEOHead
        title="Customer Account & Order Tracking | SAWAH"
        description="View your order history, delivery status, and account settings."
        canonicalPath="/account"
        noindex={true}
      />
      {/* Unverified Email Warning Banner */}
      {!isEmailVerified && (
        <div className="mb-8 p-4 sm:p-5 bg-amber-50 border border-amber-200 text-amber-900 rounded-[2px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-900">
                Email Verification Required
              </p>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Your email <strong className="font-semibold">{user.email}</strong> is not yet verified. Please verify your address to enable storefront checkout.
              </p>
              {verificationNotice && (
                <p className="text-xs font-medium text-amber-950 mt-1">{verificationNotice}</p>
              )}
            </div>
          </div>
          <button
            onClick={handleResendVerification}
            disabled={resendCooldown > 0}
            className="px-4 py-2 bg-amber-900 text-amber-50 text-[11px] font-semibold uppercase tracking-wider rounded-[1px] hover:bg-amber-950 transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
          >
            {resendCooldown > 0 ? `Wait ${resendCooldown}s` : 'Resend Verification Email'}
          </button>
        </div>
      )}

      {/* Account Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-8 border-b border-[#DED8CC]">
        <div>
          <p className="index-label text-[#77766C]">Customer Portal</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D] mt-1">
            Welcome, {profile?.fullName || user.email?.split('@')[0]}
          </h1>
          <p className="text-xs text-[#77766C] mt-1">
            {user.email}
            {(() => {
              const d = user.created_at ? new Date(user.created_at) : null;
              return d && !Number.isNaN(d.getTime())
                ? ` • Member since ${d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
                : '';
            })()}
          </p>
        </div>

        <button
          onClick={() => signOut()}
          className="flex items-center gap-2 px-3.5 py-2 border border-[#DED8CC] text-[#77766C] hover:text-[#1F211D] hover:border-[#1F211D] text-xs font-medium uppercase tracking-wider rounded-[2px] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-6 sm:gap-8 border-b border-[#DED8CC] mt-6 text-xs font-semibold tracking-wider uppercase overflow-x-auto no-scrollbar">
        <button
          onClick={() => {
            setActiveTab('overview');
            setSelectedOrderId(null);
            if (path !== '/account') navigate('/account', { preserveScroll: true });
          }}
          className={`min-h-[44px] py-3 relative cursor-pointer whitespace-nowrap ${
            activeTab === 'overview' && !selectedOrderId
              ? 'text-[#1F211D] border-b-2 border-[#1F211D]'
              : 'text-[#77766C] hover:text-[#1F211D]'
          }`}
        >
          Overview
        </button>

        <button
          onClick={() => {
            setActiveTab('orders');
            setSelectedOrderId(null);
            if (path !== '/account') navigate('/account', { preserveScroll: true });
          }}
          className={`min-h-[44px] py-3 relative cursor-pointer whitespace-nowrap ${
            activeTab === 'orders' || selectedOrderId
              ? 'text-[#1F211D] border-b-2 border-[#1F211D]'
              : 'text-[#77766C] hover:text-[#1F211D]'
          }`}
        >
          My Orders {orders.length > 0 && `(${orders.length})`}
        </button>

        <button
          onClick={() => {
            setActiveTab('addresses');
            setSelectedOrderId(null);
            if (path !== '/account') navigate('/account', { preserveScroll: true });
          }}
          className={`min-h-[44px] py-3 relative cursor-pointer whitespace-nowrap ${
            activeTab === 'addresses' && !selectedOrderId
              ? 'text-[#1F211D] border-b-2 border-[#1F211D]'
              : 'text-[#77766C] hover:text-[#1F211D]'
          }`}
        >
          Saved Addresses {addresses.length > 0 && `(${addresses.length})`}
        </button>

        <button
          onClick={() => {
            setActiveTab('security');
            setSelectedOrderId(null);
            if (path !== '/account') navigate('/account', { preserveScroll: true });
          }}
          className={`min-h-[44px] py-3 relative cursor-pointer whitespace-nowrap ${
            activeTab === 'security' && !selectedOrderId
              ? 'text-[#1F211D] border-b-2 border-[#1F211D]'
              : 'text-[#77766C] hover:text-[#1F211D]'
          }`}
        >
          Security &amp; Profile
        </button>
      </div>

      {/* =================================================================== */}
      {/* ORDER TRACKING DRILL-DOWN VIEW (When an order is selected)           */}
      {/* =================================================================== */}
      {selectedOrderId ? (
        <div className="py-8">
          <button
            onClick={() => {
              setSelectedOrderId(null);
              setActiveTab('orders');
              if (path !== '/account') navigate('/account', { preserveScroll: true });
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#77766C] hover:text-[#1F211D] mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Orders</span>
          </button>

          {detailLoading && !selectedOrder ? (
            <div className="py-16 text-center">
              <div className="w-6 h-6 border-2 border-[#1F211D] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-[#77766C] mt-3 font-mono">Loading order {selectedOrderId}...</p>
            </div>
          ) : !selectedOrder ? (
            <div className="p-8 bg-white border border-[#DED8CC] text-center rounded-[2px]">
              <p className="text-sm text-[#1F211D]">Order {selectedOrderId} not found or access restricted.</p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Order Tracking Header Card */}
              <div className="p-6 bg-white border border-[#DED8CC] rounded-[2px]">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#DED8CC]">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xl font-bold tracking-tight text-[#1F211D]">
                        {selectedOrder.id}
                      </span>
                      {/* Status Badge */}
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded-[1px] ${
                          selectedOrder.status === 'Delivered' || selectedOrder.status === 'Completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : selectedOrder.status === 'Cancelled' || selectedOrder.status === 'Refunded'
                            ? 'bg-rose-100 text-rose-800'
                            : selectedOrder.status === 'Shipped' || selectedOrder.status === 'Out for Delivery'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {selectedOrder.status === 'Completed' ? 'Delivered' : selectedOrder.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#77766C] mt-1">
                      Placed on {new Date(selectedOrder.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center md:flex-col md:items-end gap-3 text-left md:text-right">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#77766C]">Total Amount</p>
                      <p className="text-lg font-semibold text-[#1F211D] font-mono">
                        {formatPrice(selectedOrder.total)}
                      </p>
                      <p className="text-[11px] text-[#77766C]">
                        {selectedOrder.paymentMethod === 'cash_on_delivery' ? 'Cash on Delivery' : 'Bank Transfer'} • {selectedOrder.paymentStatus || 'Unpaid'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => printOrderReceipt(selectedOrder)}
                      className="self-start md:self-end px-3 py-1.5 border border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer rounded-[2px]"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Receipt</span>
                    </button>
                  </div>
                </div>

                {/* Carrier and Tracking Details (if provided by admin) */}
                {(selectedOrder.courier || selectedOrder.trackingNumber) && (
                  <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs bg-[#FAF8F5] p-3 mt-4 border border-[#DED8CC] rounded-[1px]">
                    <div className="flex items-center gap-2.5 text-[#1F211D]">
                      <Truck className="w-4 h-4 text-[#1F211D] shrink-0" />
                      <span>
                        Courier: <strong>{selectedOrder.courier || 'Assigned Courier'}</strong>
                        {selectedOrder.trackingNumber && (
                          <> • Tracking: <span className="font-mono">{selectedOrder.trackingNumber}</span></>
                        )}
                      </span>
                    </div>

                    {selectedOrder.trackingNumber && (
                      <button
                        onClick={async () => {
                          const tracking = selectedOrder.trackingNumber || '';
                          if (!tracking) return;
                          let copied = false;
                          try {
                            await navigator.clipboard.writeText(tracking);
                            copied = true;
                          } catch {
                            try {
                              const el = document.createElement('textarea');
                              el.value = tracking;
                              el.setAttribute('readonly', '');
                              el.style.position = 'fixed';
                              el.style.opacity = '0';
                              document.body.appendChild(el);
                              el.select();
                              copied = document.execCommand('copy');
                              document.body.removeChild(el);
                            } catch {
                              copied = false;
                            }
                          }
                          if (copied) {
                            setCopiedTracking(true);
                            setTimeout(() => setCopiedTracking(false), 2000);
                          }
                        }}
                        className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#77766C] hover:text-[#1F211D] cursor-pointer"
                      >
                        {copiedTracking ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedTracking ? 'Copied' : 'Copy Tracking'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Terminal Exception Banners */}
              {isTerminalCancelled && (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-900 rounded-[2px] flex items-center gap-3">
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider">Order Cancelled</p>
                    <p className="text-xs text-rose-800 mt-0.5">This order was cancelled and will not proceed to crafting or dispatch.</p>
                  </div>
                </div>
              )}

              {isTerminalRefunded && (
                <div className="p-4 bg-purple-50 border border-purple-200 text-purple-900 rounded-[2px] flex items-center gap-3">
                  <RefreshCw className="w-5 h-5 text-purple-600 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider">Order Refunded</p>
                    <p className="text-xs text-purple-800 mt-0.5">The payment for this order was reversed.</p>
                  </div>
                </div>
              )}

              {/* 6-Stage Visual Progress Bar (For non-terminal orders) */}
              {!isTerminalCancelled && !isTerminalRefunded && (
                <div className="p-6 bg-white border border-[#DED8CC] rounded-[2px]">
                  <p className="index-label text-[#77766C] mb-6">Delivery Progress</p>

                  {/* Horizontal Bar for Desktop */}
                  <div className="hidden lg:grid grid-cols-6 gap-2 relative">
                    {STAGES.map((stg, idx) => {
                      const isCompleted = currentStageIndex > idx || (currentStageIndex === 5 && idx === 5);
                      const isCurrent = currentStageIndex === idx && currentStageIndex !== 5;
                      return (
                        <div key={stg.key} className="relative flex flex-col items-center text-center">
                          {/* Step Marker */}
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold font-mono z-10 transition-colors ${
                              isCompleted
                                ? 'bg-[#1F211D] text-[#F4F0E8]'
                                : isCurrent
                                ? 'bg-[#F15B3B] text-white ring-4 ring-[#F15B3B]/15'
                                : 'bg-[#EBE6DC] text-[#77766C]'
                            }`}
                          >
                            {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : idx + 1}
                          </div>

                          <p
                            className={`text-[11px] font-semibold uppercase tracking-wider mt-3 ${
                              isCurrent ? 'text-[#F15B3B]' : isCompleted ? 'text-[#1F211D]' : 'text-[#77766C]'
                            }`}
                          >
                            {stg.label}
                          </p>

                          <p className="text-[10px] text-[#77766C] mt-1 leading-snug px-1">
                            {stg.desc}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Vertical Progress for Mobile */}
                  <div className="lg:hidden space-y-6">
                    {STAGES.map((stg, idx) => {
                      const isCompleted = currentStageIndex > idx || (currentStageIndex === 5 && idx === 5);
                      const isCurrent = currentStageIndex === idx && currentStageIndex !== 5;
                      return (
                        <div key={stg.key} className="flex items-start gap-4">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-semibold shrink-0 mt-0.5 ${
                              isCompleted
                                ? 'bg-[#1F211D] text-[#F4F0E8]'
                                : isCurrent
                                ? 'bg-[#F15B3B] text-white ring-4 ring-[#F15B3B]/15'
                                : 'bg-[#EBE6DC] text-[#77766C]'
                            }`}
                          >
                            {isCompleted ? <Check className="w-3 h-3 stroke-[2.5]" /> : idx + 1}
                          </div>
                          <div>
                            <p
                              className={`text-xs font-semibold uppercase tracking-wider ${
                                isCurrent ? 'text-[#F15B3B]' : isCompleted ? 'text-[#1F211D]' : 'text-[#77766C]'
                              }`}
                            >
                              {stg.label}
                            </p>
                            <p className="text-[11px] text-[#77766C] mt-0.5 leading-snug">
                              {stg.desc}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Status History Audit Trail (Real Database Events) */}
              <div className="p-6 bg-white border border-[#DED8CC] rounded-[2px]">
                <p className="index-label text-[#77766C] mb-4">Historical Status Log</p>
                <div className="divide-y divide-[#DED8CC]/60">
                  {selectedOrder.history && selectedOrder.history.length > 0 ? (
                    selectedOrder.history.map((hist) => (
                      <div key={hist.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-[#1F211D] uppercase tracking-wider text-[11px]">
                            {hist.status === 'Completed' ? 'Delivered' : hist.status}
                          </span>
                          <span className="text-[#77766C]">•</span>
                          <span className="text-[#77766C]">{hist.notes || 'Status event recorded'}</span>
                        </div>
                        <div className="text-[11px] text-[#77766C] font-mono shrink-0">
                          {new Date(hist.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          {hist.actor === 'migration_backfill' && (
                            <span className="ml-2 px-1.5 py-0.2 bg-neutral-100 text-neutral-600 rounded-[1px] text-[10px]">
                              Snapshot
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[#77766C] py-2">
                      Initial status recorded at {new Date(selectedOrder.createdAt).toLocaleDateString()}.
                    </p>
                  )}
                </div>
              </div>

              {/* Order Items & Shipping Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Items List */}
                <div className="md:col-span-2 p-6 bg-white border border-[#DED8CC] rounded-[2px]">
                  <p className="index-label text-[#77766C] mb-4">Enclosed Artworks ({selectedOrder.items.length})</p>
                  <div className="divide-y divide-[#DED8CC]/60">
                    {selectedOrder.items.map((item, idx) => (
                      <div key={idx} className="py-3.5 flex items-center gap-4">
                        <div className="w-14 h-16 bg-[#FAF8F5] border border-[#DED8CC] rounded-[1px] overflow-hidden shrink-0 flex items-center justify-center">
                          {item.imagePath ? (
                            <img src={item.imagePath} alt={item.name} className="w-full h-full object-cover" style={{ imageRendering: 'auto' }} />
                          ) : (
                            <Package className="w-6 h-6 text-[#77766C]" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#1F211D] truncate">{item.name}</p>
                          <p className="text-[11px] text-[#77766C] mt-0.5">
                            {item.sizeName} • {item.frameTone} finish • {item.orientation || 'portrait'}
                          </p>
                          <p className="text-[11px] text-[#1F211D] font-mono mt-0.5">
                            Qty: {item.quantity} × {formatPrice(item.price)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recipient & Address */}
                <div className="p-6 bg-white border border-[#DED8CC] rounded-[2px]">
                  <p className="index-label text-[#77766C] mb-4">Recipient Details</p>
                  <p className="text-xs font-semibold text-[#1F211D]">{selectedOrder.shippingAddress.fullName}</p>
                  <p className="text-xs font-mono text-[#77766C] mt-1">{selectedOrder.shippingAddress.phoneNumber}</p>
                  <p className="text-xs text-[#77766C] mt-2 leading-relaxed">
                    {selectedOrder.shippingAddress.addressLine}
                  </p>
                  <p className="text-xs text-[#77766C] capitalize mt-0.5">
                    Zone: {selectedOrder.shippingAddress.cityZone === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}
                  </p>
                  {selectedOrder.specialNotes && (
                    <div className="mt-4 pt-3 border-t border-[#DED8CC] text-[11px] text-[#77766C]">
                      <strong>Notes:</strong> {selectedOrder.specialNotes}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'overview' ? (
        /* =================================================================== */
        /* TAB 1: OVERVIEW                                                     */
        /* =================================================================== */
        <div className="py-8 space-y-8">
          {/* Quick Counter Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 bg-white border border-[#DED8CC] rounded-[2px]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#77766C]">Total Orders</p>
              <p className="text-2xl font-serif text-[#1F211D] mt-1">{orders.length}</p>
            </div>
            <div className="p-5 bg-white border border-[#DED8CC] rounded-[2px]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#77766C]">Active In Flight</p>
              <p className="text-2xl font-serif text-[#F15B3B] mt-1">
                {orders.filter((o) => !['Delivered', 'Completed', 'Cancelled', 'Refunded'].includes(o.status)).length}
              </p>
            </div>
            <div className="p-5 bg-white border border-[#DED8CC] rounded-[2px]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#77766C]">Delivered</p>
              <p className="text-2xl font-serif text-emerald-800 mt-1">
                {orders.filter((o) => ['Delivered', 'Completed'].includes(o.status)).length}
              </p>
            </div>
          </div>

          {/* Recent Order Banner */}
          {orders.length > 0 ? (
            <div className="p-6 bg-white border border-[#DED8CC] rounded-[2px]">
              <div className="flex items-center justify-between pb-4 border-b border-[#DED8CC]">
                <div>
                  <p className="index-label text-[#77766C]">Most Recent Order</p>
                  <p className="text-base font-semibold text-[#1F211D] font-mono mt-0.5">{orders[0].id}</p>
                </div>
                <button
                  onClick={() => setSelectedOrderId(orders[0].id)}
                  className="px-4 py-2 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold uppercase tracking-wider rounded-[1px] hover:bg-[#1F211D]/90 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Track Order</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[#77766C]">Status: </span>
                  <span className="font-semibold text-[#1F211D] uppercase tracking-wider">
                    {orders[0].status === 'Completed' ? 'Delivered' : orders[0].status}
                  </span>
                  <span className="text-[#77766C] ml-3">• Items: {orders[0].items.length}</span>
                </div>
                <p className="font-mono font-semibold text-[#1F211D]">{formatPrice(orders[0].total)}</p>
              </div>
            </div>
          ) : (
            <div className="p-10 bg-white border border-[#DED8CC] text-center rounded-[2px]">
              <Package className="w-8 h-8 text-[#77766C] mx-auto mb-2 stroke-[1.5]" />
              <p className="text-sm font-semibold text-[#1F211D]">No orders placed yet</p>
              <p className="text-xs text-[#77766C] mt-1 max-w-sm mx-auto">
                Explore our curated gallery or create a bespoke frame to hang your favorite memory.
              </p>
              <button
                onClick={() => navigate('/shop')}
                className="mt-5 px-5 py-2.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                Browse Catalogue
              </button>
            </div>
          )}

          {/* Default Address Preview */}
          <div className="p-6 bg-white border border-[#DED8CC] rounded-[2px]">
            <div className="flex items-center justify-between mb-4">
              <p className="index-label text-[#77766C]">Default Delivery Destination</p>
              <button
                onClick={() => setActiveTab('addresses')}
                className="text-xs text-[#1F211D] font-semibold underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            {addresses.find((a) => a.isDefault) || addresses[0] ? (
              (() => {
                const def = addresses.find((a) => a.isDefault) || addresses[0];
                return (
                  <div className="text-xs leading-relaxed text-[#1F211D]">
                    <p className="font-semibold">{def.fullName}</p>
                    <p className="text-[#77766C] font-mono">{def.phoneNumber}</p>
                    <p className="text-[#77766C] mt-1">{def.addressLine}</p>
                    <p className="text-[#77766C] capitalize">Zone: {def.cityZone === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}</p>
                  </div>
                );
              })()
            ) : (
              <p className="text-xs text-[#77766C]">No saved address on file. Add one under Saved Addresses.</p>
            )}
          </div>
        </div>
      ) : activeTab === 'orders' ? (
        /* =================================================================== */
        /* TAB 2: MY ORDERS LIST                                               */
        /* =================================================================== */
        <div className="py-8">
          {ordersLoading ? (
            <div className="py-16 text-center">
              <div className="w-6 h-6 border-2 border-[#1F211D] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-[#77766C] mt-3 font-mono">Loading orders...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="p-12 bg-white border border-[#DED8CC] text-center rounded-[2px]">
              <Package className="w-10 h-10 text-[#77766C] mx-auto mb-3 stroke-[1.5]" />
              <h3 className="font-serif text-xl font-normal text-[#1F211D]">No Orders Placed Yet</h3>
              <p className="text-xs text-[#77766C] mt-1.5 max-w-sm mx-auto">
                Your completed orders will appear here with live tracking, courier information, and item summaries.
              </p>
              <button
                onClick={() => navigate('/shop')}
                className="mt-6 px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                Explore Frames
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-5 sm:p-6 bg-white border border-[#DED8CC] rounded-[2px] hover:border-[#1F211D] transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DED8CC]/70">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-base font-bold text-[#1F211D]">{ord.id}</span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-[1px] ${
                            ord.status === 'Delivered' || ord.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.status === 'Cancelled' || ord.status === 'Refunded'
                              ? 'bg-rose-100 text-rose-800'
                              : ord.status === 'Shipped' || ord.status === 'Out for Delivery'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ord.status === 'Completed' ? 'Delivered' : ord.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#77766C] mt-1 font-mono">
                        {new Date(ord.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold text-[#1F211D] font-mono">
                        {formatPrice(ord.total)}
                      </span>
                      <button
                        onClick={() => setSelectedOrderId(ord.id)}
                        className="px-3.5 py-1.5 bg-[#1F211D] text-[#F4F0E8] text-[11px] font-semibold uppercase tracking-wider rounded-[1px] hover:bg-[#1F211D]/90 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <span>Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 flex items-center gap-4 text-xs text-[#77766C]">
                    <span>{ord.items.length} {ord.items.length === 1 ? 'item' : 'items'}</span>
                    <span>•</span>
                    <span className="truncate max-w-xs">{ord.items.map((i) => i.name).join(', ')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'addresses' ? (
        /* =================================================================== */
        /* TAB 3: SAVED ADDRESSES                                              */
        /* =================================================================== */
        <div className="py-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-serif text-2xl font-normal text-[#1F211D]">Delivery Addresses</h2>
              <p className="text-xs text-[#77766C] mt-0.5">Manage recipient locations for swift one-click checkout.</p>
            </div>
            <button
              onClick={() => handleOpenAddressModal()}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Address</span>
            </button>
          </div>

          {addressListError && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-[2px]">
              {addressListError}
            </div>
          )}

          {addresses.length === 0 ? (
            <div className="p-10 bg-white border border-[#DED8CC] text-center rounded-[2px]">
              <MapPin className="w-8 h-8 text-[#77766C] mx-auto mb-2 stroke-[1.5]" />
              <p className="text-sm font-semibold text-[#1F211D]">No addresses saved</p>
              <p className="text-xs text-[#77766C] mt-1">Add your shipping details for expedited checkout.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div key={addr.id} className="p-5 bg-white border border-[#DED8CC] rounded-[2px] relative flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#1F211D]">
                        {addr.fullName}
                      </span>
                      {addr.isDefault && (
                        <span className="px-2 py-0.5 bg-[#1F211D] text-[#F4F0E8] text-[10px] font-semibold uppercase tracking-wider rounded-[1px]">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-[#77766C]">{addr.phoneNumber}</p>
                    <p className="text-xs text-[#1F211D] mt-2 leading-relaxed">{addr.addressLine}</p>
                    <p className="text-xs text-[#77766C] mt-0.5">
                      Zone: {addr.cityZone === 'dhaka' ? 'Dhaka Metropolitan (৳70)' : 'Outside Dhaka (৳220)'}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-4 mt-4 border-t border-[#DED8CC]/60 text-xs">
                    <button
                      onClick={() => handleOpenAddressModal(addr)}
                      className="text-[#77766C] hover:text-[#1F211D] font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={async () => {
                        setAddressListError(null);
                        try {
                          await deleteAddress(addr.id);
                        } catch (err: any) {
                          setAddressListError(err?.message || 'Failed to delete address.');
                        }
                      }}
                      className="text-rose-600 hover:text-rose-800 font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* =================================================================== */
        /* TAB 4: SECURITY & PROFILE                                           */
        /* =================================================================== */
        <div className="py-8 max-w-xl space-y-8">
          {/* Profile Name & Phone */}
          <div className="p-6 bg-white border border-[#DED8CC] rounded-[2px]">
            <p className="index-label text-[#77766C] mb-2">Personal Information</p>
            <h3 className="font-serif text-xl font-normal text-[#1F211D] mb-4">Profile Details</h3>

            {profileSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-[2px]">
                {profileSuccess}
              </div>
            )}
            {profileError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-[2px]">
                {profileError}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-3.5 min-h-[44px] py-2.5 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-none focus:border-[#1F211D]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                  Mobile Number (BD)
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 min-h-[44px] py-2.5 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-none focus:border-[#1F211D]"
                />
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                Save Profile
              </button>
            </form>
          </div>

          {/* Password Change */}
          <div className="p-6 bg-white border border-[#DED8CC] rounded-[2px]">
            <p className="index-label text-[#77766C] mb-2">Security</p>
            <h3 className="font-serif text-xl font-normal text-[#1F211D] mb-4">Change Password</h3>

            {pwSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-[2px]">
                {pwSuccess}
              </div>
            )}
            {pwError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-[2px]">
                {pwError}
              </div>
            )}

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 min-h-[44px] py-2.5 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-none focus:border-[#1F211D]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 min-h-[44px] py-2.5 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-none focus:border-[#1F211D]"
                />
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                Update Password
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Address Edit/Add Modal */}
      {isAddressModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="address-modal-title"
          onClick={() => setIsAddressModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F211D]/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FAF8F5] border border-[#DED8CC] p-5 sm:p-6 pb-safe rounded-[2px] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setIsAddressModalOpen(false)}
              aria-label="Close address dialog"
              className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center text-[#77766C] hover:text-[#1F211D] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 id="address-modal-title" className="font-serif text-2xl font-normal text-[#1F211D] mb-1 pr-10">
              {editingAddressId ? 'Edit Address' : 'Add New Address'}
            </h3>
            <p className="text-xs text-[#77766C] mb-4">Complete Bangladeshi shipping details.</p>

            {addrError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-[2px]">
                {addrError}
              </div>
            )}

            <form onSubmit={handleSaveAddress} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                  Recipient Name
                </label>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={addrFullName}
                  onChange={(e) => setAddrFullName(e.target.value)}
                  placeholder="Faraz Kayan"
                  className="w-full px-3 min-h-[44px] py-2 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                  Mobile Number (BD)
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 min-h-[44px] py-2 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                  Street Address
                </label>
                <textarea
                  required
                  rows={2}
                  autoComplete="street-address"
                  value={addrLine}
                  onChange={(e) => setAddrLine(e.target.value)}
                  placeholder="House 12, Road 4, Sector 3, Uttara"
                  className="w-full px-3 py-2 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                    City Zone
                  </label>
                  <select
                    value={addrCityZone}
                    onChange={(e) => setAddrCityZone(e.target.value as any)}
                    className="w-full px-3 min-h-[44px] py-2 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px]"
                  >
                    <option value="dhaka">Dhaka Metropolitan (৳70)</option>
                    <option value="outside">Outside Dhaka (৳220)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1F211D] mb-1">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    value={addrPostalCode}
                    onChange={(e) => setAddrPostalCode(e.target.value)}
                    placeholder="1230"
                    className="w-full px-3 min-h-[44px] py-2 bg-white border border-[#DED8CC] text-base sm:text-xs text-[#1F211D] rounded-[2px]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2 min-h-[40px]">
                <input
                  type="checkbox"
                  id="isDefCheckbox"
                  checked={addrIsDefault}
                  onChange={(e) => setAddrIsDefault(e.target.checked)}
                  className="w-4 h-4 rounded-[1px] accent-[#1F211D]"
                />
                <label htmlFor="isDefCheckbox" className="text-xs text-[#1F211D] cursor-pointer">
                  Set as default shipping address
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#DED8CC]">
                <button
                  type="button"
                  onClick={() => setIsAddressModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-[#DED8CC] text-xs text-[#77766C] hover:text-[#1F211D] rounded-[2px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D]/90 cursor-pointer"
                >
                  Save Address
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
