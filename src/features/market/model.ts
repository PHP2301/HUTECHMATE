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
  seller: string | null;
  author: string;
  price: number;
  stock: number;
  state: string;
  qty: number;
  liked: boolean;
  available: boolean;
};
export type Order = {
  sandbox_invoice?: string;
  payment_code?: string | null;
  payment_target?: string;
  expires_at?: string | null;
  paid_at?: string | null;
  payment_issue?: string | null;
  payment?: { bank: string; account: string; holder: string; memo: string; qr: string };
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
  seller: string | null;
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
  sepayEnabled?: boolean;
  sandboxEnabled?: boolean;
  serverTime?: number;
  activity?: { id: number; happened: string; label: string; subject: string; display_name: string }[];
  categories: { id: string; name: string; active: boolean }[];
  products: Product[];
  orders: Order[];
  feedback: Feedback[];
  stats: Stats[];
  unavailable: string[];
};
export type SandboxReceipt = {
  invoice: string;
  amount: number;
  units: number;
  created_at: string;
  status: "pending" | "expired" | "paid";
};
export type Transfer = {
  reviewed_at: string | null;
  review_ref: string | null;
  seller_name: string | null;
  seller: string | null;
  state: string | null;
  settlement_ref: string | null;
  settled_at: string | null;
  transaction_id: string;
  reference: string | null;
  amount: number;
  expected: number | null;
  purchase: string | null;
  title: string | null;
  code: string | null;
  outcome: string;
  transferred_at: string;
};
export const paymentLabels: Record<string, string> = {
  paid: "Đã thanh toán", underpaid: "Chuyển thiếu", overpaid: "Chuyển thừa",
  expired: "Quá hạn", cancelled: "Đơn đã hủy", unknown: "Sai hoặc thiếu mã đơn",
  wrong_target: "Sai nơi nhận", already_paid: "Đơn đã trả tiền", time_mismatch: "Sai thời gian",
  review: "Cần đối soát",
};
// Keep the stored title intact: checkout compares it with the original quote.
export function catalogTitle(title: string) {
  return title.replace(/^\[Mẫu\]\s*/, "");
}
export function productTitle(p: Product) {
  return p.is_demo ? catalogTitle(p.title) : p.title;
}
export function productAuthor(p: Product) {
  return p.is_demo && !p.seller ? "UniMate" : p.author;
}
export function orderLabel(label: string) {
  return label.replace(/ · Ví thử, không thu tiền$/, "");
}
export const sepayConfirmed = "SePay · Xác nhận thành công";
export function paymentText(o: Order, locale: "vi" | "en" = "vi") {
  if (o.method === "sandbox") return "SePay";
  if (locale === "en") {
    if (o.method === "demo") return o.seller ? "No charge" : "UniMate wallet";
    if (o.method !== "sepay") return "Cash";
    if (o.paid_at) return "Paid via SePay";
    if (o.payment_issue) return "SePay · " + paymentLabels[o.payment_issue];
    return o.state === "cancelled" ? "SePay · Cancelled" : "SePay · Awaiting payment";
  }
  if (o.method === "demo") return o.seller ? "Không thu tiền" : "Ví UniMate";
  if (o.method !== "sepay") return "Tiền mặt";
  if (o.paid_at) return "Đã thanh toán SePay";
  if (o.payment_issue) return "SePay · " + paymentLabels[o.payment_issue];
  return o.state === "cancelled" ? "SePay · Đã hủy" : "SePay · Chờ chuyển khoản";
}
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
