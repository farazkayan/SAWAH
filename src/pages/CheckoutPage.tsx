import React, { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import { useRouter, Link } from '../context/RouterContext';
import { useCustomerAuth } from '../context/AuthContext';
import {
  formatPrice,
  calculateDeliveryFee,
  validateBangladeshiPhone,
  itemsQualifyForFreeDelivery,
} from '../utils/pricing';
import { CityZone, DeliverySpeed } from '../types';
import { submitOrder } from '../services/order-service';
import { ProductMedia } from '../components/ui/ProductMedia';
import { validateCheckoutFields } from '../utils/mobile-studio';
import {
  buildOrderLegalConsent,
  cartHasCustomPhotoItems,
  validateCheckoutLegalConsent,
} from '../utils/legal-consent';
import { ArrowLeft, AlertCircle, Bookmark, Check, User as UserIcon, AlertTriangle, MapPin, ChevronDown } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';

export const CheckoutPage: React.FC = () => {
  const { items, subtotal, pricing, totalFrames, clearCart } = useCart();
  const { navigate } = useRouter();
  const { user, profile, addresses, isEmailVerified, openAuthModal, resendVerificationEmail } = useCustomerAuth();

  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [cityZone, setCityZone] = useState<CityZone>('dhaka');
  const [postalCode, setPostalCode] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [deliverySpeed] = useState<DeliverySpeed>('standard');
  const [paymentMethod] = useState<'cash_on_delivery'>('cash_on_delivery');

  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [photoRightsConfirmed, setPhotoRightsConfirmed] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [photoRightsError, setPhotoRightsError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  // Verification resend feedback & timer
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verificationFeedback, setVerificationFeedback] = useState<string | null>(null);

  useEffect(() => {
    let t: NodeJS.Timeout;
    if (resendCooldown > 0) {
      t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    }
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Stable idempotency key for the current checkout attempt session
  const [checkoutAttemptId, setCheckoutAttemptId] = useState<string>(() =>
    `sw_checkout_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
  );

  // If cart contents change, regenerate attempt key so updated cart gets a fresh key
  const cartFingerprint = items.map((i) => `${i.id}:${i.quantity}`).join(',');
  useEffect(() => {
    setCheckoutAttemptId(`sw_checkout_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`);
  }, [cartFingerprint]);

  // Auto-populate when authenticated customer profile is available
  useEffect(() => {
    if (addresses.length > 0) {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      if (def) {
        if (!fullName) setFullName(def.fullName);
        if (!phoneNumber) setPhoneNumber(def.phoneNumber);
        if (!addressLine) setAddressLine(def.addressLine);
        setCityZone('dhaka');
        if (def.postalCode && !postalCode) setPostalCode(def.postalCode);
        if (def.specialNotes && !specialNotes) setSpecialNotes(def.specialNotes);
      }
    } else if (profile) {
      if (!fullName && profile.fullName) setFullName(profile.fullName);
      if (!phoneNumber && profile.phone) setPhoneNumber(profile.phone);
      if (profile.defaultAddress && !addressLine) setAddressLine(profile.defaultAddress);
      setCityZone('dhaka');
    }
  }, [profile, addresses]);

  const handleSelectSavedAddress = (addr: any) => {
    setFullName(addr.fullName);
    setPhoneNumber(addr.phoneNumber);
    setAddressLine(addr.addressLine);
    setCityZone('dhaka');
    setPostalCode(addr.postalCode || '');
    setSpecialNotes(addr.specialNotes || '');
    setFullNameError(null);
    setPhoneError(null);
    setAddressError(null);
  };

  const handleResendVerification = async () => {
    if (!user?.email || resendCooldown > 0) return;
    setVerificationFeedback(null);
    try {
      const { error } = await resendVerificationEmail(user.email);
      if (error) {
        setVerificationFeedback(`Error: ${error.message}`);
      } else {
        setVerificationFeedback(`Verification link dispatched to ${user.email}. Check your inbox.`);
        setResendCooldown(60);
      }
    } catch (err: any) {
      setVerificationFeedback(err?.message || 'Failed to dispatch verification email.');
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto px-5 py-24 text-center">
        <h2 className="font-serif text-3xl font-normal text-[#1F211D]">Your bag is empty</h2>
        <p className="text-xs text-[#77766C] mt-2">
          Select a frame before proceeding to checkout.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-block px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors"
        >
          Browse Frames
        </Link>
      </div>
    );
  }

  const deliveryFee = calculateDeliveryFee(subtotal, cityZone, deliverySpeed);
  const finalTotal = subtotal + deliveryFee;
  const qualifiesForFreeDhaka = itemsQualifyForFreeDelivery(subtotal);
  const hasCustomPhotoItems = cartHasCustomPhotoItems(items);

  const handlePhoneBlur = () => {
    if (!phoneNumber) return;
    const check = validateBangladeshiPhone(phoneNumber);
    if (!check.valid) {
      setPhoneError(check.error || 'Invalid phone number');
    } else {
      setPhoneError(null);
      setPhoneNumber(check.normalized);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setFormError(null);

    // 1. Mandatory Authentication Check
    if (!user) {
      openAuthModal('sign-in', '/checkout');
      return;
    }

    // 2. Mandatory Email Verification Check
    if (!isEmailVerified) {
      setFormError('Please verify your email address to enable order placement. Check your inbox for the confirmation link.');
      return;
    }

    const fieldValidation = validateCheckoutFields({ fullName, phoneNumber, addressLine });
    setFullNameError(fieldValidation.fullNameError);
    setPhoneError(fieldValidation.phoneError);
    setAddressError(fieldValidation.addressError);

    if (!fieldValidation.valid) {
      setFormError(
        fieldValidation.fullNameError ||
          fieldValidation.phoneError ||
          fieldValidation.addressError ||
          'Please check the highlighted delivery details.'
      );
      return;
    }

    const phoneCheck = validateBangladeshiPhone(phoneNumber);
    if (!phoneCheck.valid) {
      setPhoneError(phoneCheck.error || 'Please enter a valid Bangladeshi mobile number.');
      setFormError('Please provide a valid contact number.');
      return;
    }

    const consentValidation = validateCheckoutLegalConsent({
      termsAccepted,
      photoRightsConfirmed,
      hasCustomPhotoItems,
    });
    setTermsError(consentValidation.termsError);
    setPhotoRightsError(consentValidation.photoRightsError);
    if (!consentValidation.valid) {
      setFormError(consentValidation.summaryError);
      return;
    }

    const legalConsent = buildOrderLegalConsent({
      termsAccepted,
      photoRightsConfirmed: hasCustomPhotoItems ? photoRightsConfirmed : false,
    });

    setSubmitting(true);

    try {
      const response = await submitOrder({
        items,
        subtotal,
        savings: pricing.savings,
        deliveryFee,
        total: finalTotal,
        shippingAddress: {
          fullName: fullName.trim(),
          phoneNumber: phoneCheck.normalized,
          addressLine: addressLine.trim(),
          cityZone: 'dhaka',
          postalCode: postalCode.trim() || undefined,
          specialNotes: specialNotes.trim() || undefined,
        },
        deliverySpeed,
        paymentMethod,
        idempotencyKey: checkoutAttemptId,
        legalConsent,
      });

      // Strict validation: Require server success and server-issued SW-XXXX orderId
      if (
        response &&
        response.success &&
        response.order &&
        typeof response.order.orderId === 'string' &&
        response.order.orderId.startsWith('SW-')
      ) {
        clearCart();
        navigate(`/order-confirmation/${response.order.orderId}`);
      } else {
        throw new Error('Order verification failed: Backend did not return a confirmed order reference.');
      }
    } catch (err: any) {
      console.error('[Checkout Submission Error]', err);
      const userMessage = err?.message || 'Failed to submit order. Please check your network connection and retry.';
      setFormError(userMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-24 sm:pb-28 pt-6 sm:pt-8 max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
      <SEOHead
        title="Checkout · Secure Delivery in Dhaka | SAWAH"
        description="Complete your order for handcrafted contemporary A4 picture frames."
        canonicalPath="/checkout"
        noindex={true}
      />

      {/* Back link */}
      <div className="mb-4 sm:mb-6">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 min-h-[40px] text-xs text-[#77766C] hover:text-[#1F211D] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to shop</span>
        </Link>
      </div>

      <div className="border-b border-[#DED8CC] pb-5 sm:pb-6 mb-6 sm:mb-10">
        <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-1">
          <span>SAWAH</span>
          <span className="text-[#F15B3B]">/</span>
          <span>CHECKOUT</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] tracking-tight">
          Complete Your Order
        </h1>
        <p className="text-xs text-[#77766C] mt-1.5">
          Handcrafted in Dhaka. Cash on Delivery (COD) available throughout Dhaka.
        </p>
      </div>

      {/* Collapsible Mobile Order Summary Accordion */}
      <div className="lg:hidden mb-6 border border-[#DED8CC] bg-[#FAF8F5] rounded-[2px]">
        <button
          type="button"
          onClick={() => setMobileSummaryOpen(!mobileSummaryOpen)}
          aria-expanded={mobileSummaryOpen}
          className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#1F211D]">
            <span>{mobileSummaryOpen ? 'Hide Order Summary' : 'Order Summary'}</span>
            <span className="text-[#77766C]">({totalFrames} {totalFrames === 1 ? 'frame' : 'frames'})</span>
            <ChevronDown className={`w-3.5 h-3.5 text-[#77766C] transition-transform ${mobileSummaryOpen ? 'rotate-180' : ''}`} />
          </div>
          <span className="font-serif text-xl text-[#1F211D] tabular-nums">
            {formatPrice(finalTotal)}
          </span>
        </button>

        {mobileSummaryOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-[#DED8CC] space-y-3 text-xs">
            <div className="divide-y divide-[#DED8CC]">
              {items.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-[#1F211D] truncate">{item.name}</p>
                    <p className="text-[11px] font-mono text-[#77766C]">
                      {item.frameFinish === 'white' ? 'Studio White' : 'Matte Black'} · Qty {item.quantity}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-[#DED8CC] pt-2.5 space-y-1.5 text-[#77766C]">
              <div className="flex justify-between">
                <span>Frames ({totalFrames} {totalFrames === 1 ? 'piece' : 'pieces'})</span>
                <span className="font-mono text-[#1F211D]">{formatPrice(subtotal)}</span>
              </div>
              {pricing.savings > 0 && (
                <div className="flex justify-between text-[#F15B3B]">
                  <span>Bundle Savings</span>
                  <span className="font-mono font-semibold">−{formatPrice(pricing.savings)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Delivery (Dhaka)</span>
                <span className="font-mono text-[#1F211D]">{formatPrice(deliveryFee)}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-[#DED8CC] text-[#1F211D] font-semibold">
                <span>Total Due (COD)</span>
                <span className="font-mono">{formatPrice(finalTotal)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
        {/* Left: Form */}
        <div className="lg:col-span-7">
          <form onSubmit={handleSubmitOrder} noValidate className="space-y-8">
            {formError && (
              <div
                role="alert"
                className="p-4 bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5 rounded-[2px]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <span className="font-semibold block text-red-900">Checkout could not be completed</span>
                  <p>{formError}</p>
                </div>
              </div>
            )}

            {/* Authentication and Verification Gating Banners */}
            {!user && (
              <div className="p-4 bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-3">
                  <UserIcon className="w-4 h-4 text-[#1F211D] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#1F211D]">Customer Account Required</p>
                    <p className="text-[#77766C] mt-0.5">Please sign in or create an account to place and track your order.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openAuthModal('sign-in', '/checkout')}
                  className="px-4 py-2 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors shrink-0 cursor-pointer text-center"
                >
                  Sign In / Register
                </button>
              </div>
            )}

            {user && !isEmailVerified && (
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-[2px] text-xs text-amber-900 space-y-2">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-950">Email Verification Required</p>
                    <p className="text-amber-800 leading-relaxed">
                      We sent a confirmation link to <span className="font-medium font-mono text-amber-950">{user.email}</span> via Brevo (<span className="font-mono text-[11px]">SAWAH &lt;no-reply@auth.sawah.farazkh.dev&gt;</span>).
                      Please check your inbox and verify your email to unlock order placement.
                    </p>
                  </div>
                </div>
                <div className="pl-6 flex items-center gap-3">
                  <button
                    type="button"
                    disabled={resendCooldown > 0}
                    onClick={handleResendVerification}
                    className="px-3 py-1.5 bg-amber-900 text-white font-medium text-[11px] rounded-[2px] hover:bg-amber-800 transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {resendCooldown > 0 ? `Resend link in ${resendCooldown}s` : 'Resend Verification Email'}
                  </button>
                  {verificationFeedback && (
                    <span className="text-[11px] text-amber-900 font-medium">{verificationFeedback}</span>
                  )}
                </div>
              </div>
            )}

            {/* Recipient */}
            <div className="space-y-4">
              <h2 className="index-label text-[#1F211D] pb-2 border-b border-[#DED8CC] flex items-center gap-2">
                <span className="text-[#F15B3B]">01</span>
                <span>CONTACT INFORMATION</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label htmlFor="fullName" className="block text-[#1F211D] font-medium mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fullNameError) setFullNameError(null);
                    }}
                    placeholder="e.g. Faraz Rahman"
                    className={`w-full bg-white border px-3.5 min-h-[44px] py-2.5 text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-hidden ${
                      fullNameError ? 'border-red-500' : 'border-[#DED8CC] focus:border-[#1F211D]'
                    }`}
                  />
                  {fullNameError && <p className="text-[11px] text-red-600 mt-1">{fullNameError}</p>}
                </div>

                <div>
                  <label htmlFor="phoneNumber" className="block text-[#1F211D] font-medium mb-1.5">
                    Mobile Number (Bangladesh) *
                  </label>
                  <input
                    id="phoneNumber"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => {
                      setPhoneNumber(e.target.value);
                      if (phoneError) setPhoneError(null);
                    }}
                    onBlur={handlePhoneBlur}
                    placeholder="01712-345678"
                    className={`w-full bg-white border px-3.5 min-h-[44px] py-2.5 text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-hidden ${
                      phoneError ? 'border-red-500' : 'border-[#DED8CC] focus:border-[#1F211D]'
                    }`}
                  />
                  {phoneError && <p className="text-[11px] text-red-600 mt-1">{phoneError}</p>}
                </div>
              </div>
            </div>

            {/* Delivery Destination */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#DED8CC]">
                <h2 className="index-label text-[#1F211D] flex items-center gap-2">
                  <span className="text-[#F15B3B]">02</span>
                  <span>DELIVERY DESTINATION</span>
                </h2>
                {user && (
                  <span className="text-[11px] text-[#77766C] truncate max-w-full">
                    Logged in as {user.email}
                  </span>
                )}
              </div>

              {addresses.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-medium text-[#77766C] block">
                    Choose from saved addresses:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {addresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => handleSelectSavedAddress(addr)}
                        className={`p-3 min-h-[48px] text-left border rounded-[2px] transition-colors cursor-pointer ${
                          addressLine === addr.addressLine
                            ? 'border-[#1F211D] bg-[#FAF8F5]'
                            : 'border-[#DED8CC] bg-white hover:border-[#1F211D]'
                        }`}
                      >
                        <div className="font-semibold text-[#1F211D] truncate flex items-center justify-between">
                          <span>{addr.fullName}</span>
                          {addr.isDefault && (
                            <span className="text-[10px] text-[#F15B3B] font-mono uppercase tracking-wider">Default</span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#77766C] truncate mt-0.5">{addr.addressLine}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-4 text-xs">
                <div>
                  <label htmlFor="addressLine" className="block text-[#1F211D] font-medium mb-1.5">
                    Street Address &amp; House / Apartment *
                  </label>
                  <input
                    id="addressLine"
                    type="text"
                    autoComplete="street-address"
                    required
                    value={addressLine}
                    onChange={(e) => {
                      setAddressLine(e.target.value);
                      if (addressError) setAddressError(null);
                    }}
                    placeholder="House 14, Road 7, Banani"
                    className={`w-full bg-white border px-3.5 min-h-[44px] py-2.5 text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-hidden ${
                      addressError ? 'border-red-500' : 'border-[#DED8CC] focus:border-[#1F211D]'
                    }`}
                  />
                  {addressError && <p className="text-[11px] text-red-600 mt-1">{addressError}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#1F211D] font-medium mb-1.5">
                      City Zone
                    </label>
                    <select
                      value={cityZone}
                      onChange={(e) => setCityZone(e.target.value as CityZone)}
                      className="w-full bg-white border border-[#DED8CC] px-3.5 min-h-[44px] py-2.5 text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-hidden focus:border-[#1F211D] cursor-pointer"
                    >
                      <option value="dhaka">Dhaka Metropolitan Area (Dhaka Only)</option>
                    </select>
                    <p className="text-[11px] text-[#77766C] mt-1">
                      SAWAH currently delivers exclusively within Dhaka, Bangladesh.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="postalCode" className="block text-[#1F211D] font-medium mb-1.5">
                      Postal Code (Optional)
                    </label>
                    <input
                      id="postalCode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="e.g. 1213"
                      className="w-full bg-white border border-[#DED8CC] px-3.5 min-h-[44px] py-2.5 text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-hidden focus:border-[#1F211D]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="specialNotes" className="block text-[#1F211D] font-medium mb-1.5">
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    id="specialNotes"
                    type="text"
                    value={specialNotes}
                    onChange={(e) => setSpecialNotes(e.target.value)}
                    placeholder="e.g. Call upon arrival; leave with concierge"
                    className="w-full bg-white border border-[#DED8CC] px-3.5 min-h-[44px] py-2.5 text-base sm:text-xs text-[#1F211D] rounded-[2px] focus:outline-hidden focus:border-[#1F211D]"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Method */}
            <div className="space-y-4">
              <h2 className="index-label text-[#1F211D] pb-2 border-b border-[#DED8CC] flex items-center gap-2">
                <span className="text-[#F15B3B]">03</span>
                <span>DELIVERY METHOD</span>
              </h2>

              <div className="p-4 border border-[#1F211D] bg-[#1F211D] text-white rounded-[2px] text-xs">
                <div className="flex justify-between items-baseline font-semibold">
                  <span>Standard Delivery (Dhaka)</span>
                  <span className="font-mono text-[11px] tabular-nums">{deliveryFee === 0 ? 'Complimentary' : formatPrice(deliveryFee)}</span>
                </div>
                <p className="text-[11px] text-[#DED8CC] mt-1 leading-relaxed">
                  Estimated 3–5 days (calendar days). Delivery charge of ৳70 is charged separately from the frame price.
                </p>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-3">
              <h2 className="index-label text-[#1F211D] pb-2 border-b border-[#DED8CC] flex items-center gap-2">
                <span className="text-[#F15B3B]">04</span>
                <span>PAYMENT METHOD</span>
              </h2>

              <div className="p-4 border border-[#DED8CC] bg-white rounded-[2px] flex items-start gap-3 text-xs">
                <div className="w-4 h-4 rounded-[1px] bg-[#1F211D] text-[#F4F0E8] flex items-center justify-center mt-0.5 shrink-0">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
                <div className="space-y-1">
                  <span className="font-semibold text-[#1F211D] block">Cash on Delivery (COD)</span>
                  <p className="text-[#77766C] leading-relaxed">
                    Pay in cash upon receiving and inspecting your package in Dhaka.
                  </p>
                </div>
              </div>
            </div>

            {/* Legal Agreement & Photo-Rights Confirmation */}
            <div className="space-y-3" data-testid="checkout-legal-section">
              <h2 className="index-label text-[#1F211D] pb-2 border-b border-[#DED8CC] flex items-center gap-2">
                <span className="text-[#F15B3B]">05</span>
                <span>ORDER AGREEMENT</span>
              </h2>

              <div className="p-4 bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] space-y-3.5 text-xs">
                <div>
                  <label className="flex items-start gap-3 cursor-pointer select-none">
                    <input
                      id="checkout-terms-checkbox"
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => {
                        setTermsAccepted(e.target.checked);
                        if (termsError) setTermsError(null);
                      }}
                      data-testid="checkout-terms-checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#1F211D] cursor-pointer rounded-[2px]"
                    />
                    <span className="text-[#1F211D] leading-relaxed">
                      I agree to SAWAH’s{' '}
                      <Link
                        href="/terms-and-conditions"
                        className="underline underline-offset-2 font-medium hover:text-[#F15B3B] transition-colors"
                      >
                        Terms &amp; Conditions
                      </Link>{' '}
                      and acknowledge the{' '}
                      <Link
                        href="/privacy-policy"
                        className="underline underline-offset-2 font-medium hover:text-[#F15B3B] transition-colors"
                      >
                        Privacy Policy
                      </Link>{' '}
                      and{' '}
                      <Link
                        href="/shipping-and-returns"
                        className="underline underline-offset-2 font-medium hover:text-[#F15B3B] transition-colors"
                      >
                        Shipping &amp; Returns Policy
                      </Link>
                      .
                    </span>
                  </label>
                  {termsError && (
                    <p role="alert" className="text-[11px] text-red-600 mt-1.5 pl-7">
                      {termsError}
                    </p>
                  )}
                </div>

                {hasCustomPhotoItems && (
                  <div className="pt-3 border-t border-[#DED8CC]">
                    <label className="flex items-start gap-3 cursor-pointer select-none">
                      <input
                        id="checkout-photo-rights-checkbox"
                        type="checkbox"
                        checked={photoRightsConfirmed}
                        onChange={(e) => {
                          setPhotoRightsConfirmed(e.target.checked);
                          if (photoRightsError) setPhotoRightsError(null);
                        }}
                        data-testid="checkout-photo-rights-checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#1F211D] cursor-pointer rounded-[2px]"
                      />
                      <span className="text-[#1F211D] leading-relaxed">
                        I confirm that I own or have permission to print the uploaded photograph(s),
                        and that they do not infringe third-party rights or violate Bangladesh law.
                        SAWAH uses uploaded photographs solely to print and fulfill this order.
                      </span>
                    </label>
                    {photoRightsError && (
                      <p role="alert" className="text-[11px] text-red-600 mt-1.5 pl-7">
                        {photoRightsError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Concise Pre-Submit Recap on Mobile */}
            <div className="p-3.5 bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[#77766C]">
                <span>Frames ({totalFrames} {totalFrames === 1 ? 'piece' : 'pieces'}) · Dhaka Delivery ({deliveryFee === 0 ? 'Complimentary' : formatPrice(deliveryFee)})</span>
                <span className="font-mono font-semibold text-[#1F211D]">{formatPrice(finalTotal)}</span>
              </div>
              <p className="text-[11px] text-[#77766C]">
                Pay via Cash on Delivery in 3–5 calendar days.
              </p>
            </div>

            {!user ? (
              <button
                type="button"
                onClick={() => openAuthModal('sign-in', '/checkout')}
                className="w-full min-h-[48px] py-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px] transition-all cursor-pointer shadow-xs flex items-center justify-center gap-2 tabular-nums"
              >
                Sign In to Complete Order · {formatPrice(finalTotal)}
              </button>
            ) : !isEmailVerified ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[48px] py-4 bg-[#DED8CC] text-[#77766C] text-xs font-semibold tracking-wider uppercase rounded-[2px] cursor-not-allowed flex items-center justify-center gap-2 select-none tabular-nums"
                >
                  Verify Email to Place Order · {formatPrice(finalTotal)}
                </button>
                <p className="text-[11px] text-center text-amber-800 font-medium">
                  Email verification is required before placing an order. Check your inbox for the confirmation link.
                </p>
              </div>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] py-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px] transition-all disabled:opacity-50 cursor-pointer shadow-xs disabled:cursor-not-allowed flex items-center justify-center gap-2 tabular-nums"
              >
                {submitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-[#F4F0E8] border-t-transparent rounded-full animate-spin" />
                    <span>Verifying &amp; Placing Order...</span>
                  </>
                ) : (
                  `Place Order · ${formatPrice(finalTotal)}`
                )}
              </button>
            )}
          </form>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-7 sticky top-24 space-y-5 rounded-[2px]">
            <h2 className="font-serif text-2xl font-normal text-[#1F211D] pb-2 border-b border-[#DED8CC]">
              Order Summary
            </h2>

            {/* Line items */}
            <div className="divide-y divide-[#DED8CC] max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.id} className="py-3 flex gap-3 text-xs">
                  <div className="w-12 h-14 shrink-0 bg-[#EBE6DC] overflow-hidden border border-[#DED8CC] rounded-[1px] relative">
                    {item.isCustomFrame && item.customThumbnailUrl ? (
                      <img
                        src={item.customThumbnailUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        style={{ imageRendering: 'auto' }}
                      />
                    ) : (
                      <ProductMedia
                        src={item.imagePath}
                        alt={item.name}
                        aspectRatio="4/5"
                        frameTone={item.frameTone}
                        dimensions={item.dimensions}
                        showMatting={false}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start">
                      <h3 className="font-medium text-[#1F211D] truncate">{item.name}</h3>
                      <span className="tabular-nums font-mono text-[#1F211D] ml-2 font-semibold">
                        × {item.quantity}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#77766C] mt-0.5 font-mono">
                      {item.isCustomFrame
                        ? `${item.frameFinish === 'black' ? 'Matte Black' : 'Studio White'} · ${item.orientation === 'portrait' ? 'Portrait' : 'Landscape'}`
                        : `${item.sizeName?.split('·')[0].trim() || 'A4 Frame'} · ${item.frameFinish === 'white' ? 'Studio White' : 'Matte Black'}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Authoritative Calculations */}
            <div className="border-t border-[#DED8CC] pt-3 space-y-2 text-xs text-[#77766C]">
              <div className="flex justify-between">
                <span>Total Physical Frames</span>
                <span className="font-mono text-[#1F211D] font-semibold">
                  {totalFrames} {totalFrames === 1 ? 'piece' : 'pieces'}
                </span>
              </div>

              {pricing.savings > 0 && (
                <div className="flex justify-between text-[#77766C] text-[11px]">
                  <span>Single-frame reference ({totalFrames} × {formatPrice(499)})</span>
                  <span className="font-mono tabular-nums">{formatPrice(pricing.referencePrice)}</span>
                </div>
              )}

              <div className="flex justify-between text-[#1F211D] pt-1 border-t border-[#DED8CC]">
                <span className="font-medium">Frame Bundle Total</span>
                <span className="font-semibold tabular-nums font-mono">
                  {formatPrice(subtotal)}
                </span>
              </div>

              {pricing.savings > 0 && (
                <div className="flex items-center justify-between text-[11px] bg-[#F15B3B]/10 text-[#F15B3B] px-3 py-1.5 border border-[#F15B3B]/20 rounded-[1px]">
                  <span className="font-semibold">Bundle Savings (৳99/extra frame)</span>
                  <span className="font-mono font-bold tabular-nums">
                    −{formatPrice(pricing.savings)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Delivery (Dhaka)</span>
                <span className="font-semibold text-[#1F211D] tabular-nums font-mono">
                  {formatPrice(deliveryFee)}
                </span>
              </div>

              <div className="border-t border-[#DED8CC] pt-3 flex justify-between items-baseline text-base font-semibold text-[#1F211D]">
                <span>Total Due</span>
                <span className="font-serif text-2xl tabular-nums">
                  {formatPrice(finalTotal)}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#77766C] pt-1 leading-relaxed">
              All frames handcrafted with shatterproof acrylic front protection and packed in shock-absorbing protective foam.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
