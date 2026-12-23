export default function Cart({ cart, preview, busy, setQty, review, place }: {
  cart: any; preview: any; busy: boolean;
  setQty: (id: string, qty: number) => void; review: () => void; place: () => void;
}) {
  const items: any[] = cart?.items ?? [];
  return (
    <aside className="glass cart" aria-label="Your cart">
      <h2>Your cart</h2>
      {!items.length && <p className="muted">Your cart is empty.</p>}
      {items.length > 0 && <>
        <strong>{cart.restaurant}</strong>
        {items.map((i) => (
          <div className="line" key={i.dish_id}>
            <span>{i.name}<small>₹{i.price * i.qty}</small></span>
            <div className="qty">
              <button aria-label={`One less ${i.name}`} disabled={busy} onClick={() => setQty(i.dish_id, i.qty - 1)}>−</button>
              <b>{i.qty}</b>
              <button aria-label={`One more ${i.name}`} disabled={busy || i.qty >= 50} onClick={() => setQty(i.dish_id, i.qty + 1)}>+</button>
            </div>
          </div>
        ))}
        <div className="line total"><span>Total</span><span>₹{cart.total}</span></div>
        <p className="muted">{preview ? `Delivery in about ${preview.eta_minutes} min` : "Review to see delivery time"}</p>
        {preview?.over_budget && <p className="muted">Above your usual budget.</p>}
        {preview
          ? <button className="primary" disabled={busy} onClick={place}>Place order</button>
          : <button className="primary" disabled={busy} onClick={review}>Review order</button>}
      </>}
    </aside>
  );
}
