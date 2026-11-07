import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { CartItem } from '../types';
import {
  calculateFramePricing,
  FramePricingResult,
  calculateCartFrameCount,
} from '../utils/pricing';

interface CartContextType {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'id'> & { id?: string }) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  subtotal: number;
  savings: number;
  pricing: FramePricingResult;
  itemCount: number;
  totalFrames: number;
  exceedsMaxQuantity: boolean;
  requiresQuote: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
}

const CART_STORAGE_KEY = 'sawah_cart_items';

const isUuid = (val: unknown): val is string =>
  typeof val === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val.trim());

function normalizeStoredCart(items: any[]): CartItem[] {
  if (!Array.isArray(items)) return [];
  const mergedMap = new Map<string, CartItem>();

  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const cleanId = raw.isCustomFrame
      ? (raw.id || `custom-${raw.variantId}-${raw.customArtworkId || 'art'}`)
      : (raw.id && !raw.id.includes('-White') && !raw.id.includes('-Full') && !raw.id.includes('-Clean')
          ? raw.id
          : `${raw.productId}-${raw.variantId}`);

    const { selectedMat, ...cleanItem } = raw;
    cleanItem.id = cleanId;

    // Sanitize non-UUID customArtworkId so stale local identifiers don't persist
    if (cleanItem.customArtworkId && !isUuid(cleanItem.customArtworkId)) {
      cleanItem.customArtworkId = undefined;
    }

    if (mergedMap.has(cleanId)) {
      const existing = mergedMap.get(cleanId)!;
      existing.quantity = Math.max(1, (existing.quantity || 1) + (cleanItem.quantity || 1));
    } else {
      mergedMap.set(cleanId, cleanItem as CartItem);
    }
  }

  return Array.from(mergedMap.values());
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY);
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      return normalizeStoredCart(parsed);
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage unavailable or disabled
    }
  }, [items]);

  const addItem = (newItem: Omit<CartItem, 'id'> & { id?: string }) => {
    const sanitizedItem = {
      ...newItem,
      customArtworkId: isUuid(newItem.customArtworkId) ? newItem.customArtworkId.trim() : undefined,
    };

    setItems((prev) => {
      const id =
        newItem.id ||
        (newItem.isCustomFrame
          ? `custom-${newItem.variantId}-${sanitizedItem.customArtworkId || Date.now()}`
          : `${newItem.productId}-${newItem.variantId}`);
      const existingIndex = prev.findIndex((i) => i.id === id);

      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + newItem.quantity,
        };
        return updated;
      }

      return [...prev, { ...sanitizedItem, id }];
    });

    setIsCartOpen(true);
  };

  const removeItem = (itemId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(itemId);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, quantity } : i))
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const openCart = () => setIsCartOpen(true);
  const closeCart = () => setIsCartOpen(false);
  const toggleCart = () => setIsCartOpen((prev) => !prev);

  // Authoritative bundle pricing resolution from single pricing truth
  const pricing = useMemo(() => calculateFramePricing(items), [items]);
  const subtotal = pricing.subtotal;
  const savings = pricing.savings;
  const totalFrames = pricing.totalFrames;
  const itemCount = totalFrames;
  const exceedsMaxQuantity = pricing.exceedsMaxQuantity;
  const requiresQuote = pricing.requiresQuote;

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        subtotal,
        savings,
        pricing,
        itemCount,
        totalFrames,
        exceedsMaxQuantity,
        requiresQuote,
        isCartOpen,
        openCart,
        closeCart,
        toggleCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextType {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
