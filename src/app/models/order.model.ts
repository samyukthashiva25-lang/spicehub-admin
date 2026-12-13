export type OrderStatus = 'PLACED' | 'PENDING' | 'CONFIRMED' | 'DELIVERED' | 'CANCELLED';
export type PaymentMethod = 'COD' | 'CREDIT_LIMIT';

export interface OrderItem {
  productid: string;
  productname: string;
  selectedweight: string;
  priceperunit: number;
  quantity: number;
  imagepath: string;
  subtotal: number;
}

/** Order as returned by GET /api/orders. Legacy orders may lack subtotal/taxAmount. */
export interface Order {
  orderId: string;
  userId: string;
  items: OrderItem[];
  subtotal?: number;
  taxAmount?: number;
  totalAmount: number;
  status: OrderStatus | string;
  paymentMethod: PaymentMethod | string;
  /** ISO-8601 string, or a legacy Java Date.toString() string. */
  timestamp: string;
  shippingAddress?: string;
}

/** Status transitions the backend accepts. DELIVERED and CANCELLED are final. */
export const ORDER_STATUS_TRANSITIONS: Readonly<Record<string, readonly OrderStatus[]>> = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  PENDING: ['CONFIRMED', 'CANCELLED'], // legacy alias of PLACED
  CONFIRMED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function allowedNextStatuses(status: string | null | undefined): readonly OrderStatus[] {
  return ORDER_STATUS_TRANSITIONS[(status ?? '').toUpperCase()] ?? [];
}

/** PENDING is a legacy alias of PLACED. */
export function normalizeOrderStatus(status: string | null | undefined): string {
  const s = (status ?? '').toUpperCase();
  return s === 'PENDING' ? 'PLACED' : s;
}
