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

export type PaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid';

export interface Order {
  id: string; // SW-XXXX
  orderNumber: number; // numeric ID for sorting/incrementing
  customerName: string;
  phone: string;
  address: string;
  district: string;
  productType: string;
  frameColor: string;
  designSelected: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  bundleSavings?: number;
  deliveryCharge: number;
  grandTotal: number;
  specialNotes?: string;
  deliveryMethod: string;
  estimatedDeliveryDate: string;
  paymentStatus: PaymentStatus;
  amountReceived: number;
  balanceDue: number;
  status: OrderStatus;
  packagingChecklist?: boolean[]; // indexed array matching settings.packagingItems
  courier?: string;
  trackingNumber?: string;
  createdBy: string; // admin email
  createdAt: number; // timestamp
  updatedAt: number; // timestamp
}

export interface AdminSettings {
  defaultUnitPrice: number;
  defaultDeliveryCharge: number;
  businessName: string;
  instagramHandle: string;
  productTypes: string[];
  frameColors: string[];
  monthlyCosts?: Record<string, number>; // key: YYYY-MM, value: amount
  ownerPercentages?: {
    faraz: number;
    arifeen: number;
  };
  productCosts?: Record<string, number>; // key: product name, value: cost in Tk
  packagingItems?: string[]; // array of label strings, max 6
}

export interface FinanceEntry {
  id: string;
  amount: number;
  description: string;
  investor?: string; // e.g. 'Faraz' or 'Arifeen'
  date: number; // timestamp
  createdBy: string;
}

export interface DistributionRecord {
  id: string;
  date: number;
  farazAmount: number;
  arifeenAmount: number;
  netProfit: number;
  period: string; // YYYY-MM
  createdBy: string;
}

export interface AppState {
  user: { email: string; uid: string } | null;
  loading: boolean;
}
