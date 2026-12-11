export type FrameTone = 'black' | 'white' | 'neutral' | 'teak' | 'walnut' | 'ash' | 'ebonized' | 'aluminum';

export type FrameFinish = 'black' | 'white';
export type FrameOrientation = 'portrait' | 'landscape';
export type Orientation = FrameOrientation;

export interface ProductVariant {
  id: string;
  sizeName: string;
  dimensions: string;
  price: number;
  inStock: boolean;
}

export interface ProductSpecs {
  timberOrigin: string;
  glazing: string;
  hangingSystem: string;
  matting?: string;
  weightEstimate: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  collectionId: string;
  tagline: string;
  description: string;
  basePrice: number;
  imagePath: string;
  detailImages: string[];
  materials: string[];
  frameTone: FrameTone;
  finish: FrameFinish;
  availableColors?: FrameFinish[];
  orientation: FrameOrientation;
  profileDepth?: string;
  profileWidth?: string;
  glazingDefault: string;
  availableVariants: ProductVariant[];
  featured: boolean;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock';
  specs: ProductSpecs;
  dimensions: string;
}

export interface Collection {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  imagePath: string;
  productCount?: number;
  productIds?: string[];
  curatorialNote?: string;
  leadStory?: string;
  featured?: boolean;
  isPurchasable?: boolean;
}

export type CatalogItemKind = 'individual' | 'collection';

export interface CatalogListing {
  id: string;
  slug: string;
  kind: CatalogItemKind;
  title: string;
  subtitle: string;
  description: string;
  price: number;
  imagePath: string;
  detailUrl: string;
  badgeLabel: 'INDIVIDUAL' | 'COLLECTION';
  finish?: FrameFinish | 'mixed';
  availableColors?: FrameFinish[];
  orientation?: FrameOrientation | 'mixed';
  dimensions?: string;
  frameCount?: number;
  includedProductIds?: string[];
  includedProducts?: Product[];
  savingsAmount?: number;
}

export interface CatalogFilterState {
  itemKind: 'all' | 'individual' | 'collection';
  finish?: string;
  orientation?: string;
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'name';
  searchQuery: string;
}

export interface CartItem {
  id: string; // unique item key (productId + variantId)
  productId: string;
  variantId: string;
  name: string;
  sizeName: string;
  dimensions: string;
  price: number;
  quantity: number;
  imagePath: string;
  frameTone: FrameTone;
  selectedMat?: string; // Optional legacy attribute; strictly ignored in new orders
  // Collection metadata
  isCollection?: boolean;
  collectionId?: string;
  frameCount?: number;
  includedProductNames?: string[];
  // Custom Framing metadata
  // Custom Framing metadata
  isCustomFrame?: boolean;
  frameFinish?: 'black' | 'white';
  orientation?: 'portrait' | 'landscape';
  customArtworkId?: string;
  customThumbnailUrl?: string;
  customCrop?: {
    x: number; // percentage offset -50 to 50
    y: number;
    zoom: number; // 1 to 2.5
    fitMode: 'fill' | 'fit';
  };
  originalImageDimensions?: {
    width: number;
    height: number;
  };
}

export type CityZone = 'dhaka' | 'outside';
export type DeliverySpeed = 'standard' | 'express';

export interface ShippingDetails {
  fullName: string;
  phoneNumber: string;
  addressLine: string;
  cityZone: CityZone;
  postalCode?: string;
  specialNotes?: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled'
  | 'Refunded';

export interface OrderStatusHistoryEntry {
  id: string;
  orderId: string;
  status: OrderStatus;
  notes?: string;
  trackingNumber?: string;
  courier?: string;
  actor: string;
  actorId?: string;
  createdAt: string;
}

export interface CustomerOrder {
  id: string;
  orderId: string;
  orderNumber?: number;
  createdAt: string;
  updatedAt?: string;
  items: CartItem[];
  subtotal: number;
  savings?: number;
  deliveryFee: number;
  total: number;
  totalFrames?: number;
  bundleTierLabel?: string;
  shippingAddress: ShippingDetails;
  deliverySpeed: DeliverySpeed;
  deliveryMethod?: string;
  district?: string;
  paymentMethod: 'cash_on_delivery' | 'bank_transfer';
  paymentStatus?: 'Unpaid' | 'Partially Paid' | 'Paid';
  amountReceived?: number;
  balanceDue?: number;
  status: OrderStatus;
  trackingNumber?: string;
  courier?: string;
  specialNotes?: string;
  history?: OrderStatusHistoryEntry[];
  termsAccepted?: boolean;
  termsVersion?: string;
  privacyVersion?: string;
  termsAcceptedAt?: string;
  photoRightsConfirmed?: boolean;
}

export interface FilterState {
  collectionId: string;
  tone?: string;
  finish?: string;
  orientation?: string;
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'name';
  searchQuery: string;
}
