export type Product = {
  photo_count: number;
  photo_version: string;
  illustration: number | null;
  source_url: string | null;
  is_demo: boolean;
  id: string;
  title: string;
  category: string;
  description: string;
  seller: string;
  author: string;
  price: number;
  stock: number;
  state: string;
  qty: number;
  liked: boolean;
  available: boolean;
};
export type Order = {
  completed_at: string | null;
  timeline?: { at: string; label: string }[];
  id: string;
  title: string;
  product: string;
  qty: number;
  price: number;
  meeting: string;
  method: string;
  state: string;
  buyer: string;
  seller: string;
  buyerName: string;
  sellerName: string;
  created_at: string;
};
export type Feedback = {
  id: string;
  author: string;
  authorName: string;
  body: string;
  parent: string | null;
  stars: number;
  seller_stars: number;
  purchase: string;
  product: string;
  seller: string;
  flags: string;
  hidden: boolean;
  post: string;
};
export type Stats = { day: string; kind: string; amount: number; revenue: number };
export type Board = {
  activity?: { id: number; happened: string; label: string; subject: string; display_name: string }[];
  categories: { id: string; name: string; active: boolean }[];
  products: Product[];
  orders: Order[];
  feedback: Feedback[];
  stats: Stats[];
  unavailable: string[];
};
export type Run = (op: string, args: Record<string, unknown>, done?: () => void) => void;
export const money = (n: number) => n.toLocaleString("vi-VN") + " ₫";
export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "d");
export const status: Record<string, string> = {
  live: "Đang bán",
  hidden: "Đã ẩn",
  archived: "Ngừng bán",
  pending: "Chờ xác nhận",
  accepted: "Đã xác nhận",
  done: "Đã nhận hàng",
  cancelled: "Đã hủy",
};
