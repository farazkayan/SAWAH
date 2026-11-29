import React, { useEffect, useState } from 'react';
import { useCart } from '../../context/CartContext';
import { useRouter } from '../../context/RouterContext';
import { formatPrice, amountNeededForFreeDelivery, FREE_DELIVERY_THRESHOLD } from '../../utils/pricing';
import { clampFrameQuantity, normalizeFrameQuantity } from '../../utils/catalog';
import { FramePreview } from '../ui/ProductMedia';
import { X, Minus, Plus, Trash2, ArrowRight } from 'lucide-react';

const CartQuantityControl: React.FC<{
  itemId: string;
  itemName: string;
  quantity: number;
  onUpdate: (id: string, qty: number) => void;
}> = ({ itemId, itemName, quantity, onUpdate }) => {
  const [draftQty, setDraftQty] = useState<string>(String(quantity));

  useEffect(() => {
    setDraftQty(String(quantity));
  }, [quantity]);

  const commitDraft = (raw: string) => {
    const normalized = normalizeFrameQuantity(raw, 999);
    if (normalized !== null) {
      onUpdate(itemId, normalized);
      setDraftQty(String(normalized));
    } else {
      setDraftQty(String(quantity));
    }
  };

  return (
    <div className="flex items-center border border-[#DED8CC] bg-white rounded-[2px] h-10">
      <button
        type="button"
        onClick={() => onUpdate(itemId, clampFrameQuantity(quantity - 1, 1, 999))}
        disabled={quantity <= 1}
        aria-label="Decrease quantity"
        className="w-10 h-full flex items-center justify-center text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-30 cursor-pointer"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min="1"
        max="999"
        value={draftQty}
        onChange={(e) => {
          const raw = e.target.value;
          setDraftQty(raw);
          const normalized = normalizeFrameQuantity(raw, 999);
          if (normalized !== null) {
            onUpdate(itemId, normalized);
          }
        }}
        onBlur={() => commitDraft(draftQty)}
        aria-label={`${itemName} quantity`}
        className="w-10 text-center text-base sm:text-xs font-mono font-semibold text-[#1F211D] tabular-nums focus:outline-hidden py-0.5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={() => onUpdate(itemId, clampFrameQuantity(quantity + 1, 1, 999))}
        disabled={quantity >= 999}
        aria-label="Increase quantity"
        className="w-10 h-full flex items-center justify-center text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-30 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export const CartDrawer: React.FC = () => {
  const {
    items,
    removeItem,
    updateQuantity,
    subtotal,
    pricing,
    totalFrames,
    isCartOpen,
    closeCart,
  } = useCart();
  const { navigate } = useRouter();

  // Close on ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCartOpen) {
        closeCart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCartOpen, closeCart]);

  // Lock scroll when open
  useEffect(() => {
    if (isCartOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCartOpen]);

  if (!isCartOpen) return null;

  const remainingForFreeDelivery = amountNeededForFreeDelivery(subtotal);
  const qualifiesForFree = remainingForFreeDelivery === 0 && subtotal > 0;

  const handleCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-heading"
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity"
      onClick={closeCart}
    >
      <div
        className="w-full max-w-md bg-[#F4F0E8] h-dvh shadow-2xl flex flex-col border-l border-[#DED8CC]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-5 border-b border-[#DED8CC]">
          <div>
            <span className="block text-[10px] font-mono tracking-[0.16em] uppercase text-[#77766C] mb-0.5">
              THE FRAME INDEX <span className="text-[#F15B3B]">/</span> BAG
            </span>
            <div className="flex items-baseline gap-2">
              <h2 id="cart-drawer-heading" className="text-xl font-serif font-normal text-[#1F211D]">
                Shopping Bag
              </h2>
              <span className="text-xs text-[#77766C] font-mono tabular-nums">
                ({totalFrames} {totalFrames === 1 ? 'frame' : 'frames'})
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close bag"
            className="w-10 h-10 flex items-center justify-center -mr-1.5 text-[#77766C] hover:text-[#1F211D] hover:bg-[#FAF8F5] rounded-[2px] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Delivery Progress Bar */}
        {subtotal > 0 && (
          <div className="px-4 sm:px-6 py-2.5 bg-[#FAF8F5] border-b border-[#DED8CC] text-xs text-[#1F211D] space-y-1.5">
            {qualifiesForFree ? (
              <span className="font-medium text-[#1F211D] block">
                Complimentary delivery across Dhaka unlocked.
              </span>
            ) : (
              <span className="text-[#77766C] block tabular-nums">
                Add <strong className="text-[#1F211D]">{formatPrice(remainingForFreeDelivery)}</strong> more for free Dhaka delivery.
              </span>
            )}
            <div className="w-full h-[2px] bg-[#DED8CC] overflow-hidden">
              <div
                className="h-full bg-[#F15B3B] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100))}%` }}
              />
            </div>
          </div>
        )}

        {/* Items List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-2 divide-y divide-[#DED8CC]">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <h3 className="text-xl font-serif font-normal text-[#1F211D]">Your bag is empty</h3>
              <p className="text-xs text-[#77766C] mt-1.5 max-w-[220px] leading-relaxed">
                Choose a frame from our collection or upload your photo.
              </p>
              <button
                onClick={() => {
                  closeCart();
                  navigate('/shop');
                }}
                className="mt-6 px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                Browse Frames
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="py-4 flex gap-4">
                {/* Media Thumbnail */}
                <div className="w-16 h-20 shrink-0 bg-[#EFE9DF] p-1.5 overflow-hidden border border-[#DED8CC] rounded-[1px] relative flex items-center justify-center">
                  {item.isCustomFrame && item.customThumbnailUrl ? (
                    <img
                      src={item.customThumbnailUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      style={{ imageRendering: 'auto' }}
                    />
                  ) : (
                    <FramePreview
                      src={item.imagePath}
                      alt={item.name}
                      aspectRatio="gallery-fill"
                      finish={item.frameTone === 'white' ? 'white' : 'black'}
                      dimensions={item.dimensions}
                      showGlassSheen={false}
                    />
                  )}
                </div>

                {/* Details & Controls */}
                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-serif font-normal text-[#1F211D] truncate">
                        {item.name}
                      </h4>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="w-10 h-10 -mr-2 -mt-2 flex items-center justify-center text-[#77766C] hover:text-[#F15B3B] cursor-pointer transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-[11px] text-[#77766C] mt-0.5 font-mono truncate">
                      {item.isCustomFrame
                        ? `${item.frameFinish === 'black' ? 'Matte Black' : 'Studio White'} · ${item.orientation === 'portrait' ? 'Portrait' : 'Landscape'}`
                        : item.isCollection
                        ? `Curated Collection · Set of ${item.frameCount || 2} Frames`
                        : `${item.dimensions || item.sizeName}`}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <CartQuantityControl
                      itemId={item.id}
                      itemName={item.name}
                      quantity={item.quantity}
                      onUpdate={updateQuantity}
                    />

                    <span className="text-[11px] text-[#77766C] font-mono">
                      {item.isCollection
                        ? `${item.quantity} ${item.quantity === 1 ? 'set' : 'sets'} (${item.quantity * (item.frameCount || 2)} frames)`
                        : `${item.quantity} ${item.quantity === 1 ? 'frame' : 'frames'}`}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-4 sm:px-6 pt-4 pb-6 pb-safe border-t border-[#DED8CC] bg-[#FAF8F5] space-y-3.5 sm:space-y-4">
            <div className="space-y-2 text-xs">
              <div className="flex items-baseline justify-between text-[#77766C]">
                <span>Total Physical Frames</span>
                <span className="font-mono text-[#1F211D] font-medium">
                  {totalFrames} {totalFrames === 1 ? 'piece' : 'pieces'}
                </span>
              </div>

              {pricing.savings > 0 && (
                <div className="flex items-baseline justify-between text-[#77766C] text-[11px]">
                  <span>Single-frame reference ({totalFrames} × {formatPrice(499)})</span>
                  <span className="font-mono tabular-nums">{formatPrice(pricing.referencePrice)}</span>
                </div>
              )}

              <div className="flex items-baseline justify-between text-[#1F211D] font-medium pt-1 border-t border-[#DED8CC]">
                <span>Frame Bundle Total</span>
                <span className="text-xl font-serif font-normal text-[#1F211D] tabular-nums">
                  {formatPrice(subtotal)}
                </span>
              </div>

              {pricing.savings > 0 && (
                <div className="flex items-center justify-between text-[11px] bg-[#F15B3B]/10 text-[#F15B3B] px-3 py-1.5 border border-[#F15B3B]/20 rounded-[1px]">
                  <span className="font-semibold">Bundle Savings (৳99 per extra frame)</span>
                  <span className="font-mono font-bold tabular-nums">−{formatPrice(pricing.savings)}</span>
                </div>
              )}
            </div>

            <p className="text-[11px] text-[#77766C] leading-relaxed">
              Bundle rule: ৳499 first frame · ৳400 every additional frame. Delivery added at checkout.
            </p>

            <button
              type="button"
              onClick={handleCheckout}
              className="w-full min-h-[48px] py-3.5 px-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs tabular-nums"
            >
              <span>Proceed to Checkout · {formatPrice(subtotal)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={closeCart}
              className="w-full min-h-[40px] text-center text-xs text-[#77766C] hover:text-[#1F211D] underline underline-offset-2 cursor-pointer"
            >
              Continue shopping
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
