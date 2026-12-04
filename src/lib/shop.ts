import { supabase } from "./supabase";

export type Variant = { id: number; size: string; stock: number };
export type Product = { id: number; name: string; category: "Tops" | "Bottoms" | "Outerwear"; price: number; oldPrice?: number; image: string; color: string; tag?: string; description: string; variants: Variant[] };
export type MyOrder = { order_no: string; status: string; payment: string; method: string; created_at: string; shipping_fee: number; order_items: { product_name: string; size: string; quantity: number; price: number }[] };

export async function fetchProducts(): Promise<Product[]> {
  await supabase.rpc("expire_orders"); // returns stock from unpaid, expired orders
  const { data, error } = await supabase.from("products").select("*, product_variants(id,size,stock)").eq("status", "Active").order("id").order("id", { referencedTable: "product_variants" });
  if (error) throw error;
  return (data as any[]).map((r) => ({ id: r.id, name: r.name, category: r.category, price: Number(r.price), oldPrice: r.old_price ? Number(r.old_price) : undefined, image: r.image ?? "", color: r.color ?? "", tag: r.tag ?? undefined, description: r.description ?? "", variants: r.product_variants }));
}
export async function fetchMyOrders(): Promise<MyOrder[]> {
  await supabase.rpc("expire_orders");
  const { data, error } = await supabase.from("orders").select("order_no,status,payment,method,created_at,shipping_fee,order_items(product_name,size,quantity,price)").order("created_at", { ascending: false });
  if (error) throw error;
  return data as any;
}
const run = async (p: PromiseLike<{ data?: any; error: any }>) => { const { data, error } = await p; if (error) throw new Error(error.message); return data; };
export const placeOrder = (items: { variant_id: number; qty: number }[], method: string, name: string, phone: string, address: string): Promise<string> =>
  run(supabase.rpc("place_order", { p_items: items, p_method: method, p_name: name, p_phone: phone, p_address: address }));
export const payOrder = (no: string, approve: boolean) => run(supabase.rpc("pay_order", { p_order_no: no, p_approve: approve }));
export const cancelOrder = (no: string) => run(supabase.rpc("cancel_order", { p_order_no: no }));
