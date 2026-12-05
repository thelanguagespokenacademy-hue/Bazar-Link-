export type TimestampLike =
  | { toDate?: () => Date; seconds?: number }
  | Date
  | string
  | number
  | null
  | undefined;

export interface OrderItem {
  productId: string;
  title: string;
  image: string;
  categoryName: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  selectedSize?: string;
  selectedColor?: string;
  tryOnOnDelivery?: boolean;
}
