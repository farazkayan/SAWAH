import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { Order, PaymentStatus } from '../types';
import { updateOrder } from '../lib/orders';
import { getAdminSettings } from '../lib/settings';
import { formatDate } from '../lib/utils';
import { 
  PRODUCT_TYPES as STATIC_PRODUCT_TYPES, 
  FRAME_COLORS as STATIC_FRAME_COLORS, 
  DELIVERY_METHODS, 
  PAYMENT_STATUSES,
  ORDER_STATUSES 
} from '../constants';
import { Package, User, MapPin, Truck, DollarSign, Save, X } from 'lucide-react';
import { toast } from '../lib/toast';
import { motion } from 'motion/react';
import { computeEditedOrderTotals, normalizeOrderPayment } from '../lib/order-analytics';
import { normalizePhone } from '../lib/pricing';

interface EditOrderProps {
  order: Order;
  onClose: () => void;
  onSuccess: () => void;
}

export function EditOrder({ order, onClose, onSuccess }: EditOrderProps) {
  // Online orders list each frame the customer chose. Changing only the summary here would leave their
  // receipt and account page showing something else, so those fields are read-only.
  const isOnlineOrder = order.createdBy === 'customer-account';
  const [loading, setLoading] = useState(false);
  const [productTypes, setProductTypes] = useState<string[]>(STATIC_PRODUCT_TYPES);
  const [frameColors, setFrameColors] = useState<string[]>(STATIC_FRAME_COLORS);

  const [formData, setFormData] = useState({
    customerName: order.customerName,
    phone: order.phone,
    address: order.address,
    district: order.district,
    productType: order.productType,
    frameColor: order.frameColor,
    designSelected: order.designSelected,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    deliveryCharge: order.deliveryCharge,
    deliveryMethod: order.deliveryMethod,
    estimatedDeliveryDate: order.estimatedDeliveryDate,
    specialNotes: order.specialNotes || '',
    paymentStatus: order.paymentStatus,
    amountReceived: order.amountReceived,
    status: order.status,
    courier: order.courier || '',
    trackingNumber: order.trackingNumber || '',
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    setFormData({
      customerName: order.customerName,
      phone: order.phone,
      address: order.address,
      district: order.district,
      productType: order.productType,
      frameColor: order.frameColor,
      designSelected: order.designSelected,
      quantity: order.quantity,
      unitPrice: order.unitPrice,
      deliveryCharge: order.deliveryCharge,
      deliveryMethod: order.deliveryMethod,
      estimatedDeliveryDate: order.estimatedDeliveryDate,
      specialNotes: order.specialNotes || '',
      paymentStatus: order.paymentStatus,
      amountReceived: order.amountReceived,
      status: order.status,
      courier: order.courier || '',
      trackingNumber: order.trackingNumber || '',
    });
  }, [order.id]);

  useEffect(() => {
    async function loadSettings() {
      try {
        const settings = await getAdminSettings();
        if (settings) {
          setProductTypes(settings.productTypes || STATIC_PRODUCT_TYPES);
          setFrameColors(settings.frameColors || STATIC_FRAME_COLORS);
        }
      } catch (err) {
        console.error('Settings load failed:', err);
      }
    }
    loadSettings();
  }, []);

  const computedTotals = computeEditedOrderTotals({
    originalQuantity: order.quantity,
    originalUnitPrice: order.unitPrice,
    originalTotalPrice: order.totalPrice,
    originalBundleSavings: order.bundleSavings,
    quantity: formData.quantity,
    unitPrice: formData.unitPrice,
    deliveryCharge: formData.deliveryCharge,
  });
  const totalPrice = computedTotals.totalPrice;
  const bundleSavings = computedTotals.bundleSavings;
  const grandTotal = computedTotals.grandTotal;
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
      await updateOrder(order.id, {
        ...formData,
        phone: normalizePhone(formData.phone),
        paymentStatus: normalizedPayment.paymentStatus,
        amountReceived: normalizedPayment.amountReceived,
        totalPrice,
        bundleSavings,
        grandTotal,
        balanceDue,
      });
      toast.success('Order Updated', `Changes to ${order.id} saved successfully.`);
      onSuccess();
    } catch (err: any) {
      toast.error('Update Failed', err.message || 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    if (name === 'paymentStatus') {
      const nextStatus = value as PaymentStatus;
      setFormData(prev => {
        const nextGrandTotal = computeEditedOrderTotals({
          originalQuantity: order.quantity,
          originalUnitPrice: order.unitPrice,
          originalTotalPrice: order.totalPrice,
          originalBundleSavings: order.bundleSavings,
          quantity: prev.quantity,
          unitPrice: prev.unitPrice,
          deliveryCharge: prev.deliveryCharge,
        }).grandTotal;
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

    if (['quantity', 'unitPrice', 'deliveryCharge', 'amountReceived'].includes(name)) {
      const parsed = value === '' ? 0 : Number(value);
      const safeNum = Number.isFinite(parsed)
        ? name === 'quantity'
          ? Math.max(1, Math.floor(parsed))
          : Math.max(0, parsed)
        : name === 'quantity'
          ? 1
          : 0;

      setFormData(prev => {
        const next = { ...prev, [name]: safeNum };
        const nextGrandTotal = computeEditedOrderTotals({
          originalQuantity: order.quantity,
          originalUnitPrice: order.unitPrice,
          originalTotalPrice: order.totalPrice,
          originalBundleSavings: order.bundleSavings,
          quantity: next.quantity,
          unitPrice: next.unitPrice,
          deliveryCharge: next.deliveryCharge,
        }).grandTotal;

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

    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/80 backdrop-blur-md" 
        onClick={onClose} 
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-4xl card bg-sawah-bg border-sawah-border shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar"
      >
        <div className="sticky top-0 bg-sawah-bg z-10 border-b border-sawah-border p-6 flex justify-between items-center">
          <h2 className="text-3xl font-serif">Edit Order {order.id}</h2>
          <button 
            type="button"
            onClick={onClose}
            aria-label="Close edit order modal"
            className="p-2 hover:bg-sawah-card rounded-full text-sawah-muted hover:text-sawah-cream transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Customer Information */}
          <section className="space-y-6">
            <div className="flex items-center gap-2 text-sawah-cream border-b border-sawah-border pb-2">
              <User size={18} />
              <h3 className="text-lg font-serif">Customer Info</h3>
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
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Phone Number</label>
                  <input 
                    name="phone"
                    className="input-field" 
                    required 
                    value={formData.phone}
                    onChange={handleInputChange}
                  />
                </div>
                <div>
                  <label className="label">District</label>
                  <input 
                    name="district"
                    className="input-field" 
                    required 
                    value={formData.district}
                    onChange={handleInputChange}
                  />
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
                />
              </div>
            </div>
          </section>

          {/* Product & Order Details */}
          <section className="space-y-6">
            <div className="flex items-center gap-2 text-sawah-cream border-b border-sawah-border pb-2">
              <Package size={18} />
              <h3 className="text-lg font-serif">Order Details</h3>
            </div>
            {isOnlineOrder && (
              <p className="text-xs text-sawah-muted leading-relaxed">
                The customer chose these frames online. To change them, cancel this order and create a new one.
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="label">Product Type</label>
                <select 
                  name="productType"
                  disabled={isOnlineOrder}
                  className="input-field disabled:opacity-60"
                  value={formData.productType}
                  onChange={handleInputChange}
                >
                  {formData.productType && !productTypes.includes(formData.productType) && (
                    <option value={formData.productType}>{formData.productType}</option>
                  )}
                  {productTypes.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Frame Colour</label>
                <select 
                  name="frameColor"
                  disabled={isOnlineOrder}
                  className="input-field disabled:opacity-60"
                  value={formData.frameColor}
                  onChange={handleInputChange}
                >
                  {formData.frameColor && !frameColors.includes(formData.frameColor) && (
                    <option value={formData.frameColor}>{formData.frameColor}</option>
                  )}
                  {frameColors.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Design Code</label>
                <input 
                  name="designSelected"
                  readOnly={isOnlineOrder}
                  className="input-field read-only:opacity-60" 
                  required 
                  value={formData.designSelected}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <label className="label">Quantity</label>
                <input 
                  type="number" 
                  name="quantity"
                  min="1"
                  readOnly={isOnlineOrder}
                  className="input-field read-only:opacity-60" 
                  required 
                  value={formData.quantity}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <label className="label">Unit Price (Tk)</label>
                <input 
                  type="number" 
                  name="unitPrice"
                  min="0"
                  readOnly={isOnlineOrder}
                  className="input-field read-only:opacity-60" 
                  required 
                  value={formData.unitPrice}
                  onChange={handleInputChange}
                />
              </div>
            </div>
          </section>

          {/* Delivery & Payment */}
          <section className="space-y-6 bg-sawah-card/30 p-6 rounded-lg border border-sawah-border">
            <div className="flex items-center gap-2 text-sawah-cream border-b border-sawah-border pb-2">
              <Truck size={18} />
              <h3 className="text-lg font-serif">Logistics & Payment</h3>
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
                  {formData.deliveryMethod && !DELIVERY_METHODS.includes(formData.deliveryMethod) && (
                    <option value={formData.deliveryMethod}>{formData.deliveryMethod}</option>
                  )}
                  {DELIVERY_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Est. Date</label>
                <input 
                  type="date" 
                  name="estimatedDeliveryDate"
                  className="input-field" 
                  value={formData.estimatedDeliveryDate}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <label className="label">Delivery Charge (Tk)</label>
                <input 
                  type="number" 
                  name="deliveryCharge"
                  min="0"
                  className="input-field" 
                  value={formData.deliveryCharge}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <label className="label">Order Status</label>
                <select 
                  name="status"
                  className="input-field"
                  value={formData.status}
                  onChange={handleInputChange}
                >
                  {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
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
                  min="0"
                  className="input-field" 
                  value={formData.amountReceived}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <label className="label">Courier Partner</label>
                <input 
                  type="text" 
                  name="courier"
                  placeholder="e.g. Steadfast, Pathao"
                  className="input-field" 
                  value={formData.courier}
                  onChange={handleInputChange}
                />
              </div>
              <div>
                <label className="label">Tracking Number</label>
                <input 
                  type="text" 
                  name="trackingNumber"
                  placeholder="e.g. SF-982314-DH"
                  className="input-field font-mono" 
                  value={formData.trackingNumber}
                  onChange={handleInputChange}
                />
              </div>
              <div className="col-span-2">
                <label className="label">Special Notes</label>
                <textarea 
                  name="specialNotes"
                  className="input-field h-16 resize-none" 
                  placeholder="Gift wrap, delivery timing, or custom instructions..."
                  value={formData.specialNotes}
                  onChange={handleInputChange}
                />
              </div>
            </div>
          </section>

          {/* Summary & Actions */}
          <section className="space-y-6 flex flex-col justify-between">
            <div className="card bg-sawah-sidebar/50 space-y-3">
              <div className="flex justify-between text-xs text-sawah-muted">
                <span className="uppercase tracking-widest">Frame Subtotal</span>
                <span>৳{totalPrice}</span>
              </div>
              {bundleSavings > 0 && (
                <div className="flex justify-between text-xs text-sawah-success">
                  <span className="uppercase tracking-widest">Bundle Savings Preserved</span>
                  <span>-৳{bundleSavings}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-sawah-muted">
                <span className="uppercase tracking-widest">Delivery</span>
                <span>৳{formData.deliveryCharge}</span>
              </div>
              <div className="flex justify-between text-sm border-t border-sawah-border pt-2">
                <span className="text-sawah-muted uppercase text-[10px] tracking-widest">Grand Total</span>
                <span className="font-bold">৳{grandTotal}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-sawah-muted uppercase text-[10px] tracking-widest">Balance Due</span>
                <span className={`font-bold ${balanceDue > 0 ? 'text-sawah-warning' : 'text-sawah-success'}`}>৳{balanceDue}</span>
              </div>
              <div className="pt-2">
                <label className="label">System Note</label>
                <p className="text-[10px] text-sawah-muted leading-relaxed italic">Updating this order will automatically notify any other active co-owners in real-time. Multi-frame bundle pricing is preserved automatically.</p>
              </div>
            </div>

            <div className="flex gap-4">
              <button 
                type="button"
                onClick={onClose}
                className="btn-secondary flex-1 py-4"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="btn-primary flex-1 py-4 flex items-center justify-center gap-2"
                disabled={loading}
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-sawah-bg border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Save size={18} />
                    Update Order
                  </>
                )}
              </button>
            </div>
          </section>
        </form>
      </motion.div>
    </div>
  );
}
