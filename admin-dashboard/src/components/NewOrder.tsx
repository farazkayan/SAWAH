import { useState, useEffect, useRef, FormEvent, ChangeEvent } from 'react';
import { useAuth } from '../lib/AuthContext';
import { createOrder, getOrdersByPhone } from '../lib/orders';
import { getAdminSettings } from '../lib/settings';
import { formatDate } from '../lib/utils';
import { 
  PRODUCT_TYPES as STATIC_PRODUCT_TYPES, 
  FRAME_COLORS as STATIC_FRAME_COLORS, 
  DELIVERY_METHODS, 
  PAYMENT_STATUSES 
} from '../constants';
import { Package, User, MapPin, Truck, DollarSign, Save, Search, Sparkles } from 'lucide-react';
import { toast } from '../lib/toast';
import { Order, PaymentStatus } from '../types';
import { normalizeOrderPayment } from '../lib/order-analytics';
import { computeOrderSubtotal, normalizePhone, suggestDeliveryCharge } from '../lib/pricing';

interface NewOrderProps {
  onSuccess: () => void;
}

export function NewOrder({ onSuccess }: NewOrderProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [productTypes, setProductTypes] = useState<string[]>(STATIC_PRODUCT_TYPES);
  const [frameColors, setFrameColors] = useState<string[]>(STATIC_FRAME_COLORS);
  const [packagingItems, setPackagingItems] = useState<string[]>([]);
  const [lookupResults, setLookupResults] = useState<Order[]>([]);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // The delivery charge follows the storefront rule until someone types their own
  const standardDeliveryRef = useRef(70);
  const deliveryEditedRef = useRef(false);

  // Form State
  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    address: '',
    district: '',
    productType: STATIC_PRODUCT_TYPES[0],
    frameColor: STATIC_FRAME_COLORS[0],
    designSelected: '',
    quantity: 1,
    unitPrice: 499,
    deliveryCharge: 70,
    deliveryMethod: DELIVERY_METHODS[0],
    estimatedDeliveryDate: '',
    specialNotes: '',
    paymentStatus: PAYMENT_STATUSES[0] as PaymentStatus,
    amountReceived: 0,
  });

  useEffect(() => {
    async function loadSettings() {
      try {
        const settings = await getAdminSettings();
        if (settings) {
          setProductTypes(settings.productTypes || STATIC_PRODUCT_TYPES);
          setFrameColors(settings.frameColors || STATIC_FRAME_COLORS);
          setPackagingItems(settings.packagingItems || []);
          standardDeliveryRef.current = settings.defaultDeliveryCharge ?? 70;
          setFormData(prev => ({
            ...prev,
            unitPrice: settings.defaultUnitPrice ?? 499,
            deliveryCharge: settings.defaultDeliveryCharge ?? 70,
            productType: settings.productTypes?.[0] || STATIC_PRODUCT_TYPES[0],
            frameColor: settings.frameColors?.[0] || STATIC_FRAME_COLORS[0],
          }));
        }
      } catch (err) {
        console.error('Settings load failed:', err);
        // Defaults already set
      }
    }
    loadSettings();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const normalizedPhone = formData.phone.replace(/\D/g, '');
    // For Bangladeshi numbers, standard is 11 digits (01XXXXXXXXX)
    // or 13/14 digits with country code (+8801XXXXXXXXX)
    if (normalizedPhone.length >= 11) {
      const targetPhone = normalizedPhone.slice(-11);
      setIsLookingUp(true);
      getOrdersByPhone(targetPhone)
        .then((orders) => {
          if (!cancelled) setLookupResults(orders);
        })
        .catch((err) => {
          if (!cancelled) console.error('Lookup failed:', err);
        })
        .finally(() => {
          if (!cancelled) setIsLookingUp(false);
        });
    } else {
      setLookupResults([]);
      setIsLookingUp(false);
    }

    return () => {
      cancelled = true;
    };
  }, [formData.phone]);

  const autofillFromOrder = (order: Order) => {
    setFormData(prev => ({
      ...prev,
      customerName: order.customerName,
      address: order.address,
      district: order.district,
    }));
    setLookupResults([]);
    toast.info('Auto-filled', `Customer details loaded from previous order ${order.id}.`);
  };

  // Derived Values
  const { gross, bundleSavings, totalPrice } = computeOrderSubtotal(formData.quantity, formData.unitPrice);
  const grandTotal = totalPrice + formData.deliveryCharge;
  const normalizedPayment = normalizeOrderPayment(
    grandTotal,
    formData.paymentStatus,
    formData.amountReceived
  );
  const balanceDue = normalizedPayment.balanceDue;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const packagingChecklist = new Array(packagingItems.length).fill(false);
      const newOrder = await createOrder({
        ...formData,
        phone: normalizePhone(formData.phone),
        bundleSavings,
        paymentStatus: normalizedPayment.paymentStatus,
        amountReceived: normalizedPayment.amountReceived,
        totalPrice,
        grandTotal,
        balanceDue,
        status: 'Pending',
        packagingChecklist,
        createdBy: user?.email || 'admin',
      });
      setSuccess(true);
      toast.success('Order Created', `${newOrder?.id || 'Success!'} has been saved to Sawah records 🌿`);
      redirectTimerRef.current = setTimeout(() => {
        onSuccess();
      }, 2000);
    } catch (err: any) {
      console.error('Order Creation Error:', err);
      let msg = 'Unknown error';
      
      try {
        const errObj = JSON.parse(err.message);
        if (typeof errObj?.error === 'string') {
          if (errObj.error.includes('permission')) {
            msg = 'Access denied. You may need to refresh or re-login to update your admin permissions.';
          } else {
            msg = errObj.error;
          }
        } else {
          msg = err?.message || 'Something went wrong while saving the order.';
        }
      } catch {
        if (err?.message?.includes('Authentication required')) {
          msg = 'You must be logged in to create an order. Please refresh the page.';
        } else if (err?.message?.includes('permission')) {
           msg = 'Permission denied. If the issue persists, contact the system owner.';
        } else {
          msg = err?.message || 'Something went wrong while saving the order.';
        }
      }
      
      toast.error('Order Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    if (name === 'paymentStatus') {
      const nextStatus = value as PaymentStatus;
      setFormData(prev => {
        const nextGrandTotal = computeOrderSubtotal(prev.quantity, prev.unitPrice).totalPrice + prev.deliveryCharge;
        const synced = normalizeOrderPayment(nextGrandTotal, nextStatus, prev.amountReceived);
        return {
          ...prev,
          paymentStatus: nextStatus,
          amountReceived:
            nextStatus === 'Paid'
              ? nextGrandTotal
              : nextStatus === 'Unpaid'
                ? 0
                : synced.amountReceived,
        };
      });
      return;
    }

    if (name === 'quantity' || name === 'unitPrice' || name === 'deliveryCharge' || name === 'amountReceived') {
      const parsed = value === '' ? 0 : Number(value);
      const safeNum = Number.isFinite(parsed)
        ? name === 'quantity'
          ? Math.max(1, Math.floor(parsed))
          : Math.max(0, parsed)
        : name === 'quantity'
          ? 1
          : 0;

      if (name === 'deliveryCharge') deliveryEditedRef.current = true;

      setFormData(prev => {
        const next = { ...prev, [name]: safeNum };
        const nextSubtotal = computeOrderSubtotal(next.quantity, next.unitPrice).totalPrice;
        if (!deliveryEditedRef.current) {
          next.deliveryCharge = suggestDeliveryCharge(nextSubtotal, next.district, standardDeliveryRef.current);
        }
        const nextGrandTotal = nextSubtotal + next.deliveryCharge;

        if (name === 'amountReceived') {
          let nextStatus: PaymentStatus = 'Unpaid';
          if (safeNum >= nextGrandTotal && nextGrandTotal > 0) {
            nextStatus = 'Paid';
          } else if (safeNum > 0) {
            nextStatus = 'Partially Paid';
          }
          return { ...next, paymentStatus: nextStatus };
        }

        if (prev.paymentStatus === 'Paid') {
          return { ...next, amountReceived: nextGrandTotal };
        }

        return next;
      });
      return;
    }

    setFormData(prev => {
      const next = { ...prev, [name]: value };
      if (name === 'district' && !deliveryEditedRef.current) {
        const subtotal = computeOrderSubtotal(next.quantity, next.unitPrice).totalPrice;
        next.deliveryCharge = suggestDeliveryCharge(subtotal, value, standardDeliveryRef.current);
        if (next.paymentStatus === 'Paid') next.amountReceived = subtotal + next.deliveryCharge;
      }
      return next;
    });
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center space-y-6">
        <div className="w-20 h-20 bg-sawah-success/20 rounded-full flex items-center justify-center text-sawah-success border-2 border-sawah-success animate-bounce">
          <Save size={40} />
        </div>
        <div className="space-y-2">
          <h2 className="text-4xl font-serif">Order Created!</h2>
          <p className="text-sawah-muted">The order has been successfully saved to Sawah records.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      <header>
        <h1 className="text-4xl font-serif mb-2">Create New Order</h1>
        <p className="text-sawah-muted">Fill in the customer and product details below.</p>
      </header>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Customer Information */}
        <section className="card space-y-6">
          <div className="flex items-center gap-2 text-sawah-cream border-b border-sawah-border pb-4 mb-4">
            <User size={20} />
            <h3 className="text-xl font-serif">Customer Info</h3>
          </div>
          <div className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input 
                name="customerName"
                className="input-field" 
                required 
                value={formData.customerName}
                onChange={handleInputChange}
                placeholder="e.g. Fatima Rahman"
              />
            </div>
            <div>
              <label className="label">Phone Number</label>
              <div className="relative">
                <input 
                  name="phone"
                  className="input-field pr-10" 
                  required 
                  value={formData.phone}
                  onChange={handleInputChange}
                  placeholder="01XXXXXXXXX"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-sawah-muted">
                  {isLookingUp ? (
                    <div className="w-4 h-4 border-2 border-sawah-cream border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Search size={16} />
                  )}
                </div>

                {lookupResults.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-2 z-20 bg-sawah-sidebar border border-sawah-border rounded-lg shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2">
                    <div className="p-3 border-b border-sawah-border bg-sawah-bg/50 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-tighter text-sawah-muted">Previous Customer Found</span>
                      <Sparkles size={12} className="text-sawah-warning" />
                    </div>
                    <div className="max-h-48 overflow-y-auto no-scrollbar">
                      {lookupResults.map(order => (
                        <button
                          key={order.id}
                          type="button"
                          onClick={() => autofillFromOrder(order)}
                          className="w-full text-left p-3 hover:bg-sawah-card transition-colors border-b border-sawah-border last:border-0 group"
                        >
                          <div className="font-bold text-sm text-sawah-cream group-hover:text-sawah-warning transition-colors">{order.customerName}</div>
                          <div className="text-[10px] text-sawah-muted truncate">{order.address}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="label">Full Address</label>
              <textarea 
                name="address"
                className="input-field h-20 resize-none" 
                required 
                value={formData.address}
                onChange={handleInputChange}
                placeholder="House, Road, Area..."
              />
            </div>
            <div>
              <label className="label">District / City</label>
              <input 
                name="district"
                className="input-field" 
                required 
                value={formData.district}
                onChange={handleInputChange}
                placeholder="e.g. Dhaka"
              />
            </div>
          </div>
        </section>

        {/* Product Information */}
        <section className="card space-y-6">
          <div className="flex items-center gap-2 text-sawah-cream border-b border-sawah-border pb-4 mb-4">
            <Package size={20} />
            <h3 className="text-xl font-serif">Order Info</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Product Type</label>
              <select 
                name="productType"
                className="input-field"
                value={formData.productType}
                onChange={handleInputChange}
              >
                {productTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Frame Colour</label>
              <select 
                name="frameColor"
                className="input-field"
                value={formData.frameColor}
                onChange={handleInputChange}
              >
                {frameColors.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Design Code / Name</label>
              <input 
                name="designSelected"
                className="input-field" 
                required 
                value={formData.designSelected}
                onChange={handleInputChange}
                placeholder="e.g. IG-03"
              />
            </div>
            <div>
              <label className="label">Quantity</label>
              <input 
                type="number" 
                name="quantity"
                min="1"
                step="1"
                className="input-field" 
                required 
                value={formData.quantity}
                onChange={handleInputChange}
                onBlur={(e) => {
                  if (Number(e.target.value) < 1) {
                    setFormData(prev => ({ ...prev, quantity: 1 }));
                  }
                }}
              />
            </div>
            <div>
              <label className="label">Unit Price (Tk)</label>
              <input 
                type="number" 
                name="unitPrice"
                min="0"
                step="any"
                className="input-field" 
                required 
                value={formData.unitPrice}
                onChange={handleInputChange}
                onBlur={(e) => {
                  if (Number(e.target.value) < 0) {
                    setFormData(prev => ({ ...prev, unitPrice: 0 }));
                  }
                }}
              />
            </div>
          </div>
        </section>

        {/* Delivery Information */}
        <section className="card space-y-6">
          <div className="flex items-center gap-2 text-sawah-cream border-b border-sawah-border pb-4 mb-4">
            <Truck size={20} />
            <h3 className="text-xl font-serif">Delivery Info</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Delivery Method</label>
              <select 
                name="deliveryMethod"
                className="input-field"
                value={formData.deliveryMethod}
                onChange={handleInputChange}
              >
                {DELIVERY_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Est. Delivery Date</label>
              <input 
                type="date" 
                name="estimatedDeliveryDate"
                className="input-field" 
                required 
                value={formData.estimatedDeliveryDate}
                onChange={handleInputChange}
              />
            </div>
            <div className="col-span-2">
              <label className="label">Delivery Charge (Tk)</label>
              <input 
                type="number" 
                name="deliveryCharge"
                min="0"
                className="input-field" 
                required 
                value={formData.deliveryCharge}
                onChange={handleInputChange}
              />
            </div>
            <div className="col-span-2">
              <label className="label">Special Notes</label>
              <textarea 
                name="specialNotes"
                className="input-field h-16 resize-none" 
                value={formData.specialNotes}
                onChange={handleInputChange}
                placeholder="Gift wrap? Custom size?"
              />
            </div>
          </div>
        </section>

        {/* Payment Summary */}
        <section className="card space-y-6 bg-sawah-sidebar">
          <div className="flex items-center gap-2 text-sawah-cream border-b border-sawah-border pb-4 mb-4">
            <DollarSign size={20} />
            <h3 className="text-xl font-serif">Payment & Totals</h3>
          </div>
          
          <div className="space-y-4">
            <div className="flex justify-between items-center text-sm">
              <span className="text-sawah-muted tracking-wide uppercase text-[10px]">Subtotal (Qty × {formData.unitPrice})</span>
              <span className="font-bold tracking-wider">৳{gross}</span>
            </div>
            {bundleSavings > 0 && (
              <div className="flex justify-between items-center text-sm text-sawah-success">
                <span className="tracking-wide uppercase text-[10px]">Bundle price (৳400 per extra frame)</span>
                <span className="font-bold tracking-wider">−৳{bundleSavings}</span>
              </div>
            )}
            <div className="flex justify-between items-center text-sm">
              <span className="text-sawah-muted tracking-wide uppercase text-[10px]">Delivery Charge</span>
              <span className="font-bold tracking-wider">৳{formData.deliveryCharge}</span>
            </div>
            <div className="h-px bg-sawah-border" />
            <div className="flex justify-between items-center text-lg">
              <span className="font-serif">Grand Total</span>
              <span className="font-bold text-sawah-cream pr-1 tracking-widest">৳{grandTotal}</span>
            </div>
            
            <div className="grid grid-cols-2 gap-4 pt-4">
              <div>
                <label className="label">Payment Status</label>
                <select 
                  name="paymentStatus"
                  className="input-field"
                  value={formData.paymentStatus}
                  onChange={handleInputChange}
                >
                  {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Amount Received (Tk)</label>
                <input 
                  type="number" 
                  name="amountReceived"
                  className="input-field" 
                  value={formData.amountReceived}
                  onChange={handleInputChange}
                />
              </div>
            </div>

            <div className="p-3 bg-sawah-bg rounded-md flex justify-between items-center">
              <span className="text-[10px] text-sawah-muted uppercase font-bold tracking-widest">Balance Due</span>
              <span className={`text-sm font-bold ${balanceDue > 0 ? 'text-sawah-warning' : 'text-sawah-success'}`}>
                ৳{balanceDue}
              </span>
            </div>
          </div>

          <div className="pt-4 space-y-3">
            <button 
              type="submit" 
              className="btn-primary w-full py-4 text-lg font-serif flex items-center justify-center gap-2"
              disabled={loading}
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-sawah-bg border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Save size={20} /> 
                  Save Order
                </>
              )}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
