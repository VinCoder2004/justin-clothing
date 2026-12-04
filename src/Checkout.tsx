import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "./lib/supabase";
import { cancelOrder, fetchMyOrders, payOrder, placeOrder } from "./lib/shop";
import type { MyOrder } from "./lib/shop";

export type Line = { variantId: number; quantity: number; name: string; size: string; price: number };
const money = (n: number) => `₱${n.toLocaleString("en-PH")}`;
const METHODS = ["GCash", "Maya", "Card", "Cash on Delivery"];
const canCancel = (o: MyOrder) => o.payment !== "Paid" && (o.status === "Pending" || o.status === "Packing");

export function Panels({ mode, signedIn, lines, onClose, onPlaced, notify }: { mode: "checkout" | "orders"; signedIn: boolean; lines: Line[]; onClose: () => void; onPlaced: () => void; notify: (m: string) => void }) {
  const [view, setView] = useState<"form" | "pay" | "orders">(mode === "orders" ? "orders" : "form");
  const [signUp, setSignUp] = useState(false);
  const [f, setF] = useState({ email: "", password: "", name: "", phone: "", address: "", method: "GCash" });
  const [payNo, setPayNo] = useState(""); const [payAmt, setPayAmt] = useState(0); const [card, setCard] = useState("4242 4242 4242 4242");
  const [orders, setOrders] = useState<MyOrder[]>([]); const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));
  const sub = lines.reduce((n, l) => n + l.price * l.quantity, 0), fee = sub >= 2500 || !sub ? 0 : 150;
  const guard = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { notify((e as Error).message); } setBusy(false); };

  useEffect(() => {
    if (!signedIn || view !== "orders") return;
    const load = () => fetchMyOrders().then(setOrders).catch((e) => notify(e.message)); load();
    const ch = supabase.channel("my-orders").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [signedIn, view]);

  const auth = (e: FormEvent) => { e.preventDefault(); guard(async () => {
    const r = signUp ? await supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name } } }) : await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
    if (r.error) throw r.error; if (signUp && !r.data.session) notify("Check your email to confirm your account, then sign in.");
  }); };
  const submit = (e: FormEvent) => { e.preventDefault(); guard(async () => {
    const no = await placeOrder(lines.map((l) => ({ variant_id: l.variantId, qty: l.quantity })), f.method, f.name, f.phone, f.address);
    onPlaced();
    if (f.method === "Cash on Delivery") { notify(`Order ${no} placed — pay on delivery.`); setView("orders"); } else { setPayNo(no); setPayAmt(sub + fee); setView("pay"); }
  }); };
  const pay = (approve: boolean) => guard(async () => { await payOrder(payNo, approve); notify(approve ? "Payment approved. We're packing your order!" : "Payment declined. You can retry from My orders."); setView("orders"); });

  return <div className="modal-layer"><button className="overlay" onClick={onClose} aria-label="Close" /><div className="panel" role="dialog" aria-modal="true">
    <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
    {!signedIn ? <form onSubmit={auth}><span className="eyebrow">{signUp ? "CREATE ACCOUNT" : "WELCOME BACK"}</span><h2>{signUp ? "Join Daily Moods" : "Sign in to continue"}</h2>
      {signUp && <input placeholder="Full name" value={f.name} onChange={(e) => set("name", e.target.value)} required />}
      <input type="email" placeholder="Email address" value={f.email} onChange={(e) => set("email", e.target.value)} required />
      <input type="password" placeholder="Password (min 8 characters)" minLength={8} value={f.password} onChange={(e) => set("password", e.target.value)} required />
      <button className="button primary full" disabled={busy}>{signUp ? "Create account" : "Sign in"}</button>
      <button type="button" className="text-button" onClick={() => setSignUp(!signUp)}>{signUp ? "Have an account? Sign in" : "New here? Create an account"}</button></form>
    : view === "form" ? <form onSubmit={submit}><span className="eyebrow">CHECKOUT</span><h2>Delivery & payment</h2>
      {!lines.length && <p className="muted">Your bag is empty.</p>}
      <input placeholder="Full name" value={f.name} onChange={(e) => set("name", e.target.value)} required />
      <input placeholder="Mobile number" value={f.phone} onChange={(e) => set("phone", e.target.value)} required />
      <input placeholder="Delivery address" value={f.address} onChange={(e) => set("address", e.target.value)} required />
      <div className="methods">{METHODS.map((m) => <label key={m} className={f.method === m ? "active" : ""}><input type="radio" name="m" checked={f.method === m} onChange={() => set("method", m)} />{m}</label>)}</div>
      <div className="sum">{lines.map((l) => <p key={l.variantId}><span>{l.quantity} × {l.name} ({l.size})</span><span>{money(l.price * l.quantity)}</span></p>)}
        <p><span>Shipping</span><span>{fee ? money(fee) : "Free"}</span></p><p className="total"><span>Total</span><span>{money(sub + fee)}</span></p></div>
      <button className="button primary full" disabled={busy || !lines.length}>{f.method === "Cash on Delivery" ? "Place order" : "Continue to payment"}</button></form>
    : view === "pay" ? <div><span className="eyebrow">{f.method.toUpperCase()} · DEMO GATEWAY</span><h2>Pay {money(payAmt)}</h2>
      <p className="muted">Order {payNo}. Simulated payment — no real money moves. Complete within 15 minutes or the order is released.</p>
      {f.method === "Card" && <input value={card} onChange={(e) => setCard(e.target.value)} aria-label="Test card number" />}
      <button className="button primary full" disabled={busy} onClick={() => pay(true)}>Approve payment</button>
      <button className="button full ghost" disabled={busy} onClick={() => pay(false)}>Decline</button></div>
    : <div><span className="eyebrow">MY ACCOUNT</span><h2>My orders</h2>
      {!orders.length && <p className="muted">No orders yet.</p>}
      {orders.map((o) => <div className="order" key={o.order_no}><p><strong>{o.order_no}</strong><em className={`st ${o.status}`}>{o.status}</em></p>
        <small>{new Date(o.created_at).toLocaleString("en-PH")} · {o.method} · {o.payment}</small>
        {o.order_items.map((i, k) => <p key={k}><span>{i.quantity} × {i.product_name} ({i.size})</span><span>{money(i.price * i.quantity)}</span></p>)}
        <p className="total"><span>Total</span><span>{money(o.order_items.reduce((n, i) => n + i.price * i.quantity, 0) + Number(o.shipping_fee))}</span></p>
        <div className="row">{o.status === "Pending" && o.payment === "Pending" && <button className="button primary" onClick={() => { setPayNo(o.order_no); setPayAmt(o.order_items.reduce((n, i) => n + i.price * i.quantity, 0) + Number(o.shipping_fee)); set("method", o.method); setView("pay"); }}>Pay now</button>}
          {canCancel(o) && <button className="button ghost" disabled={busy} onClick={() => guard(async () => { await cancelOrder(o.order_no); notify("Order cancelled."); })}>Cancel order</button>}</div></div>)}
      <button className="text-button" onClick={() => supabase.auth.signOut().then(onClose)}>Sign out</button></div>}
  </div></div>;
}
