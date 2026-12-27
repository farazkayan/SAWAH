import { useState, useRef, useEffect } from 'react';
import { Order, OrderStatus } from '../types';
import { 
  X, 
  User, 
  MapPin, 
  Package, 
  Truck, 
  DollarSign, 
  Printer, 
  Ban,
  CheckCircle2,
  RefreshCcw,
  MessageCircle,
  Box,
  Check,
  Sparkles,
  Download,
  Clock,
  Image as ImageIcon
} from 'lucide-react';
import { updateOrderStatus, updateOrder } from '../lib/orders';
import { getAdminSettings } from '../lib/settings';
import { formatDate } from '../lib/utils';
import { ORDER_STATUSES } from '../constants';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from '../lib/toast';
import { supabase, isSupabaseConfigured, resolvedUrl, resolvedKey } from '../lib/supabase';
import { escapeHtml } from '../lib/order-analytics';

interface OrderDetailProps {
  order: Order;
  isEditing?: boolean;
  onClose: () => void;
  onEdit: (order: Order) => void;
}

/** order_items only stores black or white, so hand-entered orders show the colour typed on the order. */
function finishLabel(item: any, order: Order): string {
  return item.product_id === 'manual-frame' ? order.frameColor : item.frame_finish;
}

/** The customer's chosen framing, in words the person printing can follow. */
function describeCrop(crop: any): string | null {
  if (!crop || typeof crop !== 'object') return null;
  if (crop.fitMode === 'fit') return 'Show the whole photo, no cropping';
  const x = Math.round(Number(crop.x) || 0);
  const y = Math.round(Number(crop.y) || 0);
  const shift = [
    x !== 0 ? `${Math.abs(x * 2)}% ${x > 0 ? 'right' : 'left'}` : '',
    y !== 0 ? `${Math.abs(y * 2)}% ${y > 0 ? 'down' : 'up'}` : '',
  ].filter(Boolean);
  const zoom = (Number(crop.zoom) || 1).toFixed(2).replace(/0$/, '');
  return `Fill the frame, zoom ${zoom}×, ${shift.length > 0 ? `photo moved ${shift.join(' and ')}` : 'centred'}`;
}

export function OrderDetail({ order, isEditing = false, onClose, onEdit }: OrderDetailProps) {
  const [updating, setUpdating] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<OrderStatus>(order.status);
  const [courier, setCourier] = useState(order.courier || '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [savingLogistics, setSavingLogistics] = useState(false);
  const [orderHistory, setOrderHistory] = useState<any[]>([]);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [packagingItems, setPackagingItems] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<boolean[]>([]);
  const [orderItems, setOrderItems] = useState<any[]>([]);
  const [downloadingArtworkId, setDownloadingArtworkId] = useState<string | null>(null);

  useEffect(() => {
    setCurrentStatus(order.status);
    setCourier(order.courier || '');
    setTrackingNumber(order.trackingNumber || '');
  }, [order.id, order.status, order.courier, order.trackingNumber]);

  useEffect(() => {
    const onKeyDownWrapper = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isEditing) onClose();
    };
    window.addEventListener('keydown', onKeyDownWrapper);
    return () => window.removeEventListener('keydown', onKeyDownWrapper);
  }, [onClose, isEditing]);

  useEffect(() => {
    setOrderItems([]);
    setOrderHistory([]);
    setShowCancelConfirm(false);
  }, [order.id]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const settings = await getAdminSettings();
        if (cancelled) return;
        const items = settings.packagingItems || [];
        setPackagingItems(items);
        
        // Handle checklist migration and initialization
        let initialChecklist: boolean[] = [];
        if (Array.isArray(order.packagingChecklist)) {
          initialChecklist = [...order.packagingChecklist];
        } else if (order.packagingChecklist && typeof order.packagingChecklist === 'object') {
          // Old format migration
          const old = order.packagingChecklist as any;
          initialChecklist = [
            !!old.kraftWrapped,
            !!old.juteRope,
            !!old.bubbleWrap,
            !!old.logoSticker,
            !!old.thankYouCard,
            !!old.chocolate
          ];
        } else {
          initialChecklist = new Array(items.length).fill(false);
        }
        
        // Ensure exact length matches current packaging items
        if (initialChecklist.length < items.length) {
          initialChecklist = [...initialChecklist, ...new Array(items.length - initialChecklist.length).fill(false)];
        } else if (initialChecklist.length > items.length) {
          initialChecklist = initialChecklist.slice(0, items.length);
        }
        setChecklist(initialChecklist);

        // Fetch relational order items and order status history from Supabase
        if (isSupabaseConfigured()) {
          const { data } = await supabase
            .from('order_items')
            .select('*')
            .eq('order_id', order.id);
          if (!cancelled) {
            setOrderItems(data && data.length > 0 ? data : []);
          }

          const { data: histData } = await supabase
            .from('order_status_history')
            .select('*')
            .eq('order_id', order.id)
            .order('created_at', { ascending: false });
          if (!cancelled) {
            setOrderHistory(histData || []);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load settings in detail:', err);
        }
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [order.id, order.status, order.updatedAt]);

  const handleDownloadArtwork = async (artworkId: string) => {
    setDownloadingArtworkId(artworkId);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || resolvedKey;

      const res = await fetch(`${resolvedUrl.replace(/\/+$/, '')}/functions/v1/artwork-storage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: resolvedKey,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'create-download-url',
          assetId: artworkId,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.downloadUrl) {
          const anchor = document.createElement('a');
          anchor.href = data.downloadUrl;
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);
          toast.success('Artwork Ready', 'High-res artwork link generated (expires in 15m).');
          return;
        }
      }
      toast.error('Artwork download link could not be generated.');
    } catch (err) {
      toast.error('Failed to retrieve artwork download.');
    } finally {
      setDownloadingArtworkId(null);
    }
  };

  const handleStatusUpdate = async (newStatus: OrderStatus) => {
    setUpdating(true);
    try {
      await updateOrderStatus(order.id, newStatus, {
        courier: courier.trim(),
        trackingNumber: trackingNumber.trim(),
      });
      setCurrentStatus(newStatus);
      
      // Refresh status history
      if (isSupabaseConfigured()) {
        const { data: histData } = await supabase
          .from('order_status_history')
          .select('*')
          .eq('order_id', order.id)
          .order('created_at', { ascending: false });
        if (histData) setOrderHistory(histData);
      }
      
      toast.success('Status Updated', `Order ${order.id} is now ${newStatus}.`);
    } catch (err) {
      toast.error('Update Failed');
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveLogistics = async () => {
    setSavingLogistics(true);
    try {
      await updateOrder(order.id, {
        courier: courier.trim(),
        trackingNumber: trackingNumber.trim(),
      });
      toast.success('Logistics Updated', 'Courier and tracking number saved.');
    } catch (err: any) {
      toast.error('Update Failed', err?.message || 'Could not save logistics.');
    } finally {
      setSavingLogistics(false);
    }
  };

  const handleChecklistToggle = async (index: number) => {
    const previous = [...checklist];
    const updated = [...checklist];
    updated[index] = !updated[index];
    setChecklist(updated);
    try {
      await updateOrder(order.id, { packagingChecklist: updated });
    } catch (err: any) {
      setChecklist(previous);
      toast.error('Checklist Not Saved', err?.message || 'Could not update packaging checklist.');
    }
  };

  const checklistCount = checklist.slice(0, packagingItems.length).filter(Boolean).length;
  const isFullyPacked = packagingItems.length > 0 && checklistCount === packagingItems.length;

  const handleWhatsAppShare = () => {
    const cleanPhone = order.phone.replace(/\D/g, '');
    const phoneWithCountry = cleanPhone.startsWith('88')
      ? cleanPhone
      : /^1[3-9]\d{8}$/.test(cleanPhone)
        ? `880${cleanPhone}`
        : `88${cleanPhone}`;
    
    // Every line of the order, not only the first one
    const frameLines =
      orderItems.length > 0
        ? orderItems.map((item) => `🖼 ${item.product_name || 'A4 Frame'} (${finishLabel(item, order)}) × ${item.quantity}`).join('\n') +
          (order.createdBy !== 'customer-account' && order.designSelected ? `\n🎨 Design: ${order.designSelected}` : '')
        : `🖼 Product: ${order.productType} (${order.frameColor} Frame)\n🎨 Design: ${order.designSelected}`;

    const message = `Assalamu Alaikum ${order.customerName},\n\nYour *Sawah* order is confirmed! 🌿\n\n📦 Order: *${order.id}*\n${frameLines}\n📍 Delivery: ${order.deliveryMethod}\n🗓 Est. Date: ${formatDate(order.estimatedDeliveryDate)}\n\n💰 Grand Total: ৳${order.grandTotal}\n${order.balanceDue > 0 ? `⚠️ Balance Due: ৳${order.balanceDue}` : '✅ Fully Paid'}\n\nThank you for choosing Sawah. Your order is being packed with care. 🌿`;
    
    const url = `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(message)}`;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handlePrint = async () => {
    let businessName = 'SAWAH';
    let instagramHandle = 'sawah.bd';
    
    try {
      const settings = await getAdminSettings();
      businessName = settings.businessName || 'SAWAH';
      instagramHandle = settings.instagramHandle || 'sawah.bd';
    } catch (e) {
      console.warn('Using default settings for print');
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Receipt - ${escapeHtml(order.id)}</title>
          <style>
            body { 
              font-family: system-ui, -apple-system, sans-serif; 
              padding: 40px; 
              color: #2E3328;
              line-height: 1.5;
            }
            .receipt-container { 
              max-width: 450px; 
              margin: 0 auto; 
              border: 1px solid #eee;
              padding: 40px;
            }
            .header { text-align: center; margin-bottom: 30px; }
            .header h1 { 
              font-family: Georgia, serif; 
              font-size: 32px; 
              margin: 0; 
              letter-spacing: 4px;
              text-transform: uppercase;
            }
            .header p { margin: 5px 0; font-size: 12px; color: #666; }
            .order-meta { display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 14px; border-top: 1px solid #eee; border-bottom: 1px solid #eee; padding: 10px 0; }
            .section { margin-bottom: 20px; }
            .section h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 5px; }
            .section p { margin: 0; font-size: 14px; }
            .table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            .table th { text-align: left; font-size: 11px; text-transform: uppercase; color: #888; padding-bottom: 10px; }
            .table td { padding: 10px 0; border-top: 1px solid #eee; font-size: 14px; }
            .totals { margin-top: 20px; border-top: 2px solid #2E3328; padding-top: 10px; }
            .total-row { display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 5px; }
            .total-row.grand { font-size: 18px; font-weight: bold; margin-top: 10px; border-top: 1px solid #eee; padding-top: 10px; }
            .footer { text-align: center; margin-top: 40px; font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="receipt-container">
            <div class="header">
              <h1>${escapeHtml(businessName)}</h1>
              <p>Aesthetic Lifestyle & Décor</p>
              <p>${escapeHtml(instagramHandle)} (Instagram)</p>
            </div>
            
            <div class="order-meta">
              <span>Receipt #<b>${escapeHtml(order.id)}</b></span>
              <span>${escapeHtml(formatDate(order.createdAt))}</span>
            </div>

            <div class="section">
              <h3>Customer</h3>
              <p><b>${escapeHtml(order.customerName)}</b></p>
              <p>${escapeHtml(order.phone)}</p>
              <p>${escapeHtml(order.address)}${order.district ? `, ${escapeHtml(order.district)}` : ''}</p>
            </div>

            <table class="table">
              <thead>
                <tr>
                  <th>Product Details</th>
                  <th style="text-align: right;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${
                  orderItems.length > 0
                    ? orderItems
                        .map((item) => {
                          const lineTotal = item.total_price ?? item.unit_price * item.quantity;
                          return `
                <tr>
                  <td>
                    <b>${escapeHtml(item.product_name)}</b><br>
                    <span style="font-size: 12px; color: #666;">Finish: ${escapeHtml(finishLabel(item, order))} | Orientation: ${escapeHtml(item.orientation)} | Qty: ${escapeHtml(item.quantity)}</span>
                  </td>
                  <td style="text-align: right;">৳${escapeHtml(lineTotal)}</td>
                </tr>`;
                        })
                        .join('')
                    : `
                <tr>
                  <td>
                    <b>${escapeHtml(order.productType)}</b><br>
                    <span style="font-size: 12px; color: #666;">Frame: ${escapeHtml(order.frameColor)} | Design: ${escapeHtml(order.designSelected)} | Qty: ${escapeHtml(order.quantity)}</span>
                  </td>
                  <td style="text-align: right;">৳${escapeHtml(order.totalPrice)}</td>
                </tr>`
                }
              </tbody>
            </table>

            <div class="totals">
              <div class="total-row">
                <span>Subtotal</span>
                <span>৳${escapeHtml(order.totalPrice)}</span>
              </div>
              <div class="total-row">
                <span>Delivery (${escapeHtml(order.deliveryMethod)})</span>
                <span>৳${escapeHtml(order.deliveryCharge)}</span>
              </div>
              <div class="total-row grand">
                <span>TOTAL</span>
                <span>৳${escapeHtml(order.grandTotal)}</span>
              </div>
              <div class="total-row" style="margin-top: 10px; font-size: 12px;">
                <span>Paid</span>
                <span>৳${escapeHtml(order.amountReceived)}</span>
              </div>
              <div class="total-row" style="font-size: 12px; font-weight: bold;">
                <span>Balance Due</span>
                <span>৳${escapeHtml(order.balanceDue)}</span>
              </div>
            </div>

            <div class="footer">
              <p>Barak Allahu feekum for choosing Sawah. Packed with sincerity, delivered with care. 🌿</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.srcdoc = htmlContent;

    const cleanup = () => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        toast.error('Print Unavailable', 'Could not open system print dialog.');
      } finally {
        setTimeout(cleanup, 1000);
      }
    };

    document.body.appendChild(iframe);
  };

  const handleCancelOrder = async () => {
    await handleStatusUpdate('Cancelled');
    setShowCancelConfirm(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm" 
        onClick={onClose} 
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-2xl card bg-sawah-sidebar max-h-[90vh] overflow-y-auto no-scrollbar"
      >
        <div className="sticky top-0 bg-sawah-sidebar z-10 border-b border-sawah-border p-6 flex justify-between items-center">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-3xl font-serif">Order</h2>
              <span className="font-mono bg-sawah-card px-2 py-0.5 rounded text-sm text-sawah-cream border border-sawah-border">{order.id}</span>
            </div>
            <p className="text-xs text-sawah-muted mt-1 uppercase tracking-widest">Added by {order.createdBy}</p>
          </div>
          <button 
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="p-2 hover:bg-sawah-card rounded-full text-sawah-muted hover:text-sawah-cream transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-8 space-y-8">
          {/* Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-sawah-card rounded-lg border border-sawah-border">
            <div className="flex items-center gap-3">
              <div className="label mb-0">Current Status:</div>
              <span className={`
                px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider
                ${['Completed', 'Delivered'].includes(currentStatus) ? 'bg-sawah-success/20 text-sawah-success' : ''}
                ${currentStatus === 'Pending' ? 'bg-sawah-warning/20 text-sawah-warning' : ''}
                ${currentStatus === 'Confirmed' ? 'bg-blue-500/20 text-blue-400' : ''}
                ${currentStatus === 'Processing' ? 'bg-indigo-500/20 text-indigo-400' : ''}
                ${['Cancelled', 'Refunded'].includes(currentStatus) ? 'bg-sawah-danger/20 text-sawah-danger' : ''}
                ${currentStatus === 'Shipped' ? 'bg-purple-500/20 text-purple-400' : ''}
                ${currentStatus === 'Out for Delivery' ? 'bg-amber-500/20 text-amber-300' : ''}
              `}>
                {currentStatus}
              </span>
            </div>
            
            <div className="flex gap-2">
              <select 
                className="input-field py-1 text-xs w-auto"
                value={currentStatus}
                onChange={(e) => handleStatusUpdate(e.target.value as OrderStatus)}
                disabled={updating}
              >
                {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* Courier & Tracking Assignment */}
          <div className="p-4 bg-sawah-card rounded-lg border border-sawah-border space-y-3">
            <div className="flex items-center justify-between border-b border-sawah-border/50 pb-2">
              <div className="flex items-center gap-2 text-sawah-muted">
                <Truck size={16} />
                <h4 className="text-xs font-bold uppercase tracking-widest text-sawah-cream">Courier &amp; Tracking</h4>
              </div>
              <button
                type="button"
                onClick={handleSaveLogistics}
                disabled={savingLogistics}
                className="bg-sawah-cream text-sawah-bg hover:bg-sawah-accentHover px-3 py-1 rounded text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
              >
                {savingLogistics ? 'Saving...' : 'Save Logistics'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="label mb-1 text-sawah-muted text-[10px]">Courier Partner</label>
                <input
                  type="text"
                  placeholder="e.g. Steadfast, Pathao, RedX"
                  value={courier}
                  onChange={(e) => setCourier(e.target.value)}
                  className="input-field py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="label mb-1 text-sawah-muted text-[10px]">Tracking Number / Waybill</label>
                <input
                  type="text"
                  placeholder="e.g. SF-982314-DH"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="input-field py-1.5 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Customer */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sawah-muted border-b border-sawah-border pb-2">
                <User size={16} />
                <h4 className="text-xs font-bold uppercase tracking-widest">Customer</h4>
              </div>
              <div className="space-y-1">
                <p className="text-xl font-bold">{order.customerName}</p>
                <p className="text-sawah-cream/80">{order.phone}</p>
                <div className="flex gap-2 mt-2">
                  <MapPin size={14} className="text-sawah-muted mt-1 flex-shrink-0" />
                  <p className="text-sm text-sawah-muted leading-relaxed">
                    {order.address}{order.district ? `, ${order.district}` : ''}
                  </p>
                </div>
              </div>
            </div>

            {/* Delivery Info */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sawah-muted border-b border-sawah-border pb-2">
                <Truck size={16} />
                <h4 className="text-xs font-bold uppercase tracking-widest">Delivery</h4>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-sawah-muted">Method</span>
                  <span className="font-medium">{order.deliveryMethod}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-sawah-muted">Est. Date</span>
                  <span className="font-medium">{formatDate(order.estimatedDeliveryDate)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-sawah-muted">Charge</span>
                  <span className="font-medium font-mono text-xs">৳{order.deliveryCharge}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Packaging Checklist */}
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-sawah-border pb-2">
              <div className="flex items-center gap-2 text-sawah-muted">
                <Box size={16} />
                <h4 className="text-xs font-bold uppercase tracking-widest text-[#25D366]">📦 Packaging Checklist</h4>
              </div>
              <div className="text-[10px] uppercase font-bold tracking-widest text-sawah-muted">
                {checklistCount} of {packagingItems.length} packed
              </div>
            </div>

            <div className="card bg-sawah-sidebar/50 border-sawah-border/50">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  { packagingItems.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleChecklistToggle(idx)}
                      className={`flex items-center justify-between p-3 rounded-md border transition-all ${
                        checklist[idx] 
                          ? 'bg-sawah-success/10 border-sawah-success text-sawah-success' 
                          : 'bg-sawah-bg border-sawah-border text-sawah-muted opacity-60'
                      }`}
                    >
                      <span className="text-xs font-medium">{item}</span>
                      {checklist[idx] && <Check size={14} />}
                    </button>
                  ))}
              </div>

              <div className="mt-4 h-1.5 bg-sawah-bg rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${packagingItems.length > 0 ? (checklistCount / packagingItems.length) * 100 : 0}%` }}
                  className="h-full bg-sawah-success transition-all duration-500"
                />
              </div>

              <AnimatePresence>
                {isFullyPacked && (
                  <motion.div 
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 text-center text-sawah-success text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2"
                  >
                    <Sparkles size={12} />
                    Ready to ship! 🌿
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>

          {/* Product Grid */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sawah-muted border-b border-sawah-border pb-2">
              <Package size={16} />
              <h4 className="text-xs font-bold uppercase tracking-widest">
                Product Details {orderItems.length > 0 && `(${orderItems.length} items)`}
              </h4>
            </div>

            {orderItems.length > 0 ? (
              <div className="space-y-3">
                {orderItems.map((item, idx) => (
                  <div key={item.id || idx} className="bg-sawah-bg/50 p-4 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-sawah-border/50">
                    <div className="flex items-center gap-3">
                      {item.custom_thumbnail_url ? (
                        <img 
                          src={item.custom_thumbnail_url} 
                          alt="Custom Artwork" 
                          className="w-12 h-16 object-cover rounded border border-sawah-border shrink-0 bg-sawah-sidebar"
                          style={{ imageRendering: 'auto' }}
                        />
                      ) : (
                        <div className="w-12 h-16 bg-sawah-card rounded border border-sawah-border flex items-center justify-center text-sawah-muted shrink-0">
                          <ImageIcon size={20} />
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-sm text-sawah-cream">{item.product_name}</p>
                        <p className="text-xs text-sawah-muted mt-0.5">
                          Finish: <span className="text-sawah-cream font-medium capitalize">{finishLabel(item, order)}</span> · Orientation: <span className="text-sawah-cream font-medium capitalize">{item.orientation}</span>
                        </p>
                        <p className="text-xs text-sawah-muted mt-0.5">
                          Quantity: <span className="font-bold text-sawah-cream">× {item.quantity}</span> · ৳{item.unit_price} each
                        </p>
                        {item.is_custom_frame && describeCrop(item.custom_crop) && (
                          <p className="text-xs text-sawah-muted mt-0.5">
                            Crop: <span className="text-sawah-cream font-medium">{describeCrop(item.custom_crop)}</span>
                          </p>
                        )}
                        {item.is_custom_frame && !item.custom_artwork_id && (
                          <p className="text-xs text-sawah-warning mt-1 font-medium">
                            No print photo was saved. Ask the customer to send it on WhatsApp.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      {item.custom_artwork_id && (
                        <button
                          type="button"
                          onClick={() => handleDownloadArtwork(item.custom_artwork_id)}
                          disabled={downloadingArtworkId === item.custom_artwork_id}
                          className="bg-sawah-card hover:bg-sawah-cream hover:text-sawah-bg border border-sawah-border px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Download size={13} />
                          {downloadingArtworkId === item.custom_artwork_id ? 'Preparing...' : 'High-Res Artwork'}
                        </button>
                      )}
                      <span className="font-mono text-sm font-bold text-sawah-cream">
                        ৳{item.total_price ?? item.unit_price * item.quantity}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-sawah-bg/50 p-6 rounded-lg space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Type</label>
                    <p className="font-bold">{order.productType}</p>
                  </div>
                  <div>
                    <label className="label">Frame Colour</label>
                    <p className="font-bold">{order.frameColor}</p>
                  </div>
                  <div>
                    <label className="label">Quantity</label>
                    <p className="font-bold">× {order.quantity}</p>
                  </div>
                  <div>
                    <label className="label">Design Selected</label>
                    <p className="font-bold text-sawah-warning font-mono">{order.designSelected}</p>
                  </div>
                </div>
              </div>
            )}

            {order.specialNotes && (
              <div className="bg-sawah-bg/50 p-4 rounded-lg border border-sawah-border/50">
                <label className="label">Special Instructions</label>
                <p className="text-sm italic text-sawah-muted leading-relaxed">
                  "{order.specialNotes}"
                </p>
              </div>
            )}
          </div>

          {/* Payment */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sawah-muted border-b border-sawah-border pb-2">
              <DollarSign size={16} />
              <h4 className="text-xs font-bold uppercase tracking-widest">Payment</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-sawah-muted">Status</span>
                  <span className={`font-bold ${order.paymentStatus === 'Paid' ? 'text-sawah-success' : 'text-sawah-warning'}`}>
                    {order.paymentStatus}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-sawah-muted">Total Price</span>
                  <span className="font-bold">৳{order.totalPrice}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-sawah-muted">Received</span>
                  <span className="text-sawah-success">৳{order.amountReceived}</span>
                </div>
                <div className="h-px bg-sawah-border my-2" />
                <div className="flex justify-between text-xl font-serif">
                  <span>Grand Total</span>
                  <span className="font-bold">৳{order.grandTotal}</span>
                </div>
              </div>
              
              <div className="p-4 bg-sawah-card border border-sawah-border rounded-lg text-center">
                <label className="label mb-2">Balance Remaining</label>
                <div className={`text-2xl font-bold ${order.balanceDue > 0 ? 'text-sawah-warning' : 'text-sawah-success'}`}>
                  ৳{order.balanceDue}
                </div>
              </div>
            </div>
          </div>

          {/* Status History Audit Trail */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sawah-muted border-b border-sawah-border pb-2">
              <Clock size={16} />
              <h4 className="text-xs font-bold uppercase tracking-widest text-sawah-cream">
                Status History ({orderHistory.length})
              </h4>
            </div>

            {orderHistory.length === 0 ? (
              <p className="text-xs text-sawah-muted italic">No status history records available yet.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto no-scrollbar">
                {orderHistory.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 bg-sawah-bg/60 border border-sawah-border/50 rounded flex items-start justify-between text-xs gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sawah-cream">{h.status}</span>
                        <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-sawah-card text-sawah-muted border border-sawah-border/40">
                          {h.actor}
                        </span>
                      </div>
                      {h.notes && (
                        <p className="text-[11px] text-sawah-muted mt-1 leading-snug">{h.notes}</p>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-sawah-muted shrink-0">
                      {new Date(h.created_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="sticky bottom-0 bg-sawah-sidebar border-t border-sawah-border p-6 space-y-4">
          <div className="flex flex-wrap gap-4 justify-between items-center">
            <div className="flex gap-4">
              <button 
                onClick={handlePrint}
                className="btn-primary flex items-center gap-2 px-6"
              >
                <Printer size={18} />
                Receipt
              </button>
              <button 
                onClick={handleWhatsAppShare}
                className="bg-[#25D366] text-white px-6 py-2 rounded-md hover:bg-[#128C7E] transition-colors flex items-center gap-2 text-sm font-bold tracking-tight"
              >
                <MessageCircle size={18} />
                WhatsApp
              </button>
              <button 
                className="btn-secondary flex items-center gap-2 px-6"
                onClick={() => onEdit(order)}
              >
                <RefreshCcw size={18} />
                Edit Data
              </button>
            </div>
            
            {!['Cancelled', 'Refunded'].includes(currentStatus) && (
              <AnimatePresence mode="wait">
                {!showCancelConfirm ? (
                  <motion.button 
                    key="cancel-btn"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowCancelConfirm(true)}
                    className="text-sawah-danger hover:bg-sawah-danger/10 px-4 py-2 rounded-md transition-colors flex items-center gap-2 text-sm font-medium"
                  >
                    <Ban size={18} />
                    Cancel Order
                  </motion.button>
                ) : (
                  <motion.div 
                    key="cancel-confirm"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex items-center gap-3 bg-sawah-danger/10 p-3 rounded-lg border border-sawah-danger/30"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-widest text-sawah-danger">Cancel this order?</span>
                    <button 
                      onClick={handleCancelOrder}
                      disabled={updating}
                      className="bg-sawah-danger text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded disabled:opacity-50"
                    >
                      Yes, Cancel
                    </button>
                    <button 
                      onClick={() => setShowCancelConfirm(false)}
                      className="text-sawah-muted text-[10px] font-bold uppercase tracking-widest px-3 py-1.5"
                    >
                      Keep
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
