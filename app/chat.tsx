"use client";
import { useState, type FormEvent } from "react";

export default function Chat({ token }: { token: string }) {
  const [lines, setLines] = useState<{ who: "you" | "genie"; text: string }[]>([]);
  const [state, setState] = useState<{ history: unknown[]; extra?: unknown }>({ history: [] });
  const [preview, setPreview] = useState<any>(null);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const say = (who: "you" | "genie", text: string) => setLines((l) => [...l, { who, text }]);

  async function post(url: string, body: object) {
    setBusy(true);
    try {
      const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) say("genie", data.error);
      return res.ok ? data : null;
    } catch {
      say("genie", "Network error. Please try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const message = new FormData(form).get("message") as string;
    form.reset();
    say("you", message);
    setPreview(null);
    const data = await post("/api/chat", { message, ...state });
    if (!data) return;
    setState({ history: data.history, extra: data.extra });
    setPreview(data.preview);
    say("genie", data.reply);
  }

  async function confirm() {
    const large = preview.needs_large_order_confirmation;
    if (large && !window.confirm(`This order is ₹${preview.total}, above ₹2000. Place it?`)) return;
    const data = await post("/api/commerce/place_order", { confirmation_id: preview.confirmation_id, confirm_large: large });
    setPreview(null);
    if (!data) return;
    setOrderId(data.order_id);
    say("genie", `Order #${data.order_id} placed. Total ₹${data.total}.`);
  }

   async function order(action: "track_order" | "cancel_order") {
    const data = await post(`/api/commerce/${action}`, { order_id: orderId });
    if (!data) return;
    say("genie", `Order #${data.order_id}: ${data.status}`);
    if (data.status === "CANCELLED") setOrderId(null);
  }

  return (
    <section className="card">
      <h2>Ask Genie</h2>
      <div className="lines" aria-live="polite">
        {!lines.length && <p>Try: something spicy under 300, no peanuts</p>}
        {lines.map((l, i) => <p key={i} className={l.who}>{l.text}</p>)}
        {busy && <p className="genie">…</p>}
      </div>
      {preview && (
        <div className="bill">
          <strong>{preview.restaurant}</strong>
          {preview.items.map((i: any) => <span key={i.dish_id}>{i.qty} × {i.name} — ₹{i.price * i.qty}</span>)}
          <strong>Total ₹{preview.total} · about {preview.eta_minutes} min</strong>
          {preview.over_budget && <span>Above your usual budget.</span>}
          <button onClick={confirm} disabled={busy}>Confirm order</button>
        </div>
      )}
      {orderId && (
        <div className="row">
          <button onClick={() => order("track_order")} disabled={busy}>Track #{orderId}</button>
          <button className="link" onClick={() => order("cancel_order")} disabled={busy}>Cancel order</button>
        </div>
      )}
      <form className="row" onSubmit={send}>
        <input name="message" aria-label="Message" required maxLength={1000} autoComplete="off" />
        <button disabled={busy}>Send</button>
      </form>
    </section>
  );
}
