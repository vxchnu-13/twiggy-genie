"use client";
import { useCallback, useEffect, useState } from "react";
import Cart from "./cart";
import Chat from "./chat";
import { Auth, ProfileFields, readForm } from "./profile";
import { art, Dot, type Api } from "./ui";

type View = "food" | "menu" | "genie" | "orders" | "profile";
const CUISINES = ["All", "South Indian", "North Indian", "Biryani", "Chinese", "Street Food", "Healthy", "Seafood", "Desserts"];
const NAV: [View, string][] = [["food", "Order food"], ["genie", "Ask Genie"], ["orders", "My orders"], ["profile", "Profile"]];

// The API has no "list orders" call, so this browser remembers the order ids it placed.
function saved(key: string): { id: number; at: string }[] {
  try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; }
}

export default function Home() {
  const [token, setToken] = useState("");
  useEffect(() => { try { setToken(sessionStorage.getItem("token") || ""); } catch {} }, []);
  const keep = (t: string) => {
    setToken(t);
    try { t ? sessionStorage.setItem("token", t) : sessionStorage.removeItem("token"); } catch {}
  };
  if (!token) return <><Bar /><main className="narrow"><Auth onToken={keep} /></main></>;
  return <App key={token} token={token} logout={() => keep("")} />;
}

function Bar({ view, go, count }: { view?: View; go?: (v: View) => void; count?: number }) {
  return (
    <header className="bar">
      <span className="logo">Twiggy Genie</span>
      {go && <nav aria-label="Main">
        {NAV.map(([v, name]) => (
          <button key={v} aria-current={view === v ? "page" : undefined} onClick={() => go(v)}>
            {name}{v === "food" && count ? <b className="badge">{count}</b> : null}
          </button>
        ))}
      </nav>}
    </header>
  );
}

function App({ token, logout }: { token: string; logout: () => void }) {
  const [view, setView] = useState<View>("food");
  const [user, setUser] = useState<any>(null);
  const [cart, setCart] = useState<any>(null);
  const [preview, setPreview] = useState<any>(null);
  const [menu, setMenu] = useState<any>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const api: Api = useCallback(async (url, body = {}, method = "POST") => {
    try {
      const res = await fetch(url, { method, headers: { Authorization: `Bearer ${token}` }, body: method === "GET" ? undefined : JSON.stringify(body) });
      const data = await res.json();
      if (res.status === 401) logout();
      if (!res.ok) { setNote(data.error); return null; }
      return data;
    } catch {
      setNote("Network error. Please try again.");
      return null;
    }
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(async () => {
    const data = await api("/api/commerce/view_cart");
    if (data) setCart(data);
  }, [api]);

  useEffect(() => {
    api("/api/profile", {}, "GET").then((u) => u && setUser(u));
    refresh();
  }, [api, refresh]);

  const go = (v: View) => { setNote(""); setView(v); window.scrollTo(0, 0); };
  const key = `orders:${user?.email}`;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setNote("");
    try { await work(); } finally { setBusy(false); }
  }

  const setQty = (dish_id: string, quantity: number) => run(async () => {
    const data = await api("/api/commerce/add_to_cart", { dish_id, quantity });
    if (data) { setCart(data); setPreview(null); }
  });
  const add = (dish: any) => {
    const qty = cart?.items.find((i: any) => i.dish_id === dish.id)?.qty ?? 0;
    setQty(dish.id, qty + 1);
  };
  const review = () => run(async () => {
    const data = await api("/api/commerce/preview_order");
    if (data) { setPreview(data); await refresh(); }
  });
  const place = () => run(async () => {
    const large = preview.needs_large_order_confirmation;
    if (large && !window.confirm(`This order is ₹${preview.total}, above ₹2000. Place it?`)) return;
    const data = await api("/api/commerce/place_order", { confirmation_id: preview.confirmation_id, confirm_large: large });
    setPreview(null);
    if (data) {
      try { localStorage.setItem(key, JSON.stringify([{ id: data.order_id, at: new Date().toISOString() }, ...saved(key)])); } catch {}
      setNote(`Order #${data.order_id} placed. Total ₹${data.total}.`);
    }
    await refresh();
  });

  async function openMenu(id: string, rating: number) {
    setMenu(null);
    go("menu");
    const data = await api("/api/commerce/get_menu", { restaurant_id: id });
    if (data) setMenu({ ...data, rating });
  }

  const count = cart?.items.reduce((n: number, i: any) => n + i.qty, 0);
  const cartBox = <Cart cart={cart} preview={preview} busy={busy} setQty={setQty} review={review} place={place} />;

  return <>
    <Bar view={view} go={go} count={count} />
    <main>
      {note && <p className="glass note" role="status">{note}<button aria-label="Dismiss" onClick={() => setNote("")}>×</button></p>}

      <div className={count ? "split" : undefined} hidden={view !== "food"}>
        <div><Food api={api} add={add} busy={busy} openMenu={openMenu} go={go} /></div>
        {count ? cartBox : null}
      </div>

      {view === "menu" && (
        <div className="split">
          <section>
            <button className="link" onClick={() => go("food")}>← All food</button>
            <h2>{menu?.name ?? "Loading menu…"}</h2>
            {menu && !menu.open && <p className="muted">This restaurant is closed now.</p>}
            <div className="grid">
              {menu?.dishes.map((d: any) => (
                <article className="glass food" key={d.id}>
                  <div className="photo" aria-hidden="true">{art(d.name)}</div>
                  <h3><Dot type={d.veg_type} />{d.name}</h3>
                  <p className="muted">★ {menu.rating} · Spice {d.spice_level}/5</p>
                  <div className="line"><b>₹{d.price}</b><button className="primary" disabled={busy || !menu.open} onClick={() => add(d)}>Add</button></div>
                </article>
              ))}
            </div>
          </section>
          {cartBox}
        </div>
      )}

      <div className="split" hidden={view !== "genie"}>
        <Chat token={token} onSend={() => setPreview(null)} onReply={(p) => { setPreview(p); refresh(); }} />
        {cartBox}
      </div>

      {view === "orders" && <Orders api={api} list={saved(key)} />}

      {view === "profile" && (user ? (
        <form className="glass form" onSubmit={async (e) => {
          e.preventDefault();
          const body: any = readForm(e);
          if (await api("/api/profile", body, "PUT")) {
            setUser({ ...user, ...body });
            setPreview(null);
            setNote("Profile saved.");
          }
        }}>
          <h2>Profile</h2>
          <p className="muted">{user.email}</p>
          <ProfileFields user={user} />
          <button className="primary">Save</button>
          <button type="button" className="link" onClick={logout}>Log out</button>
        </form>
      ) : <p>Loading…</p>)}
    </main>
  </>;
}

function Food({ api, add, busy, openMenu, go }: {
  api: Api; add: (d: any) => void; busy: boolean; openMenu: (id: string, rating: number) => void; go: (v: View) => void;
}) {
  const [cuisine, setCuisine] = useState("All");
  const [list, setList] = useState<any[] | null>(null);
  const [types, setTypes] = useState<Record<string, string>>({});

  useEffect(() => {
    let stale = false;
    setList(null);
    api("/api/commerce/search_restaurants", cuisine === "All" ? {} : { cuisine }).then(async (found) => {
      if (stale) return;
      setList(found ?? []);
      // Search results have no veg type, so read it from each menu for the dots.
      const menus = await Promise.all((found ?? []).map((r: any) => api("/api/commerce/get_menu", { restaurant_id: r.id })));
      if (stale) return;
      setTypes((old) => Object.fromEntries([...Object.entries(old), ...menus.flatMap((m: any) => m?.dishes.map((d: any) => [d.id, d.veg_type]) ?? [])]));
    });
    return () => { stale = true; };
  }, [api, cuisine]);

  return <>
    <section className="hero">
      <div>
        <h1>Hungry? Just tell Genie.</h1>
        <p>Say what you crave, your budget and what to avoid.</p>
        <button onClick={() => document.getElementById("food")?.scrollIntoView({ behavior: "smooth" })}>Order now</button>
        <button className="ghost" onClick={() => go("genie")}>Ask Genie</button>
      </div>
      <div className="plate" aria-hidden="true">🍛<span /></div>
    </section>
    <div className="chips" id="food">
      {CUISINES.map((c) => <button key={c} className="chip" aria-pressed={c === cuisine} onClick={() => setCuisine(c)}>{c}</button>)}
    </div>
    {!list && <p>Loading food…</p>}
    {list && !list.length && <p>Nothing matches right now. Restaurants may be closed, or try another category.</p>}
    <div className="grid">
      {list?.flatMap((r) => r.dishes.map((d: any) => (
        <article className="glass food" key={d.id}>
          <div className="photo" aria-hidden="true">{art(d.name)}</div>
          <h3><Dot type={types[d.id]} />{d.name}</h3>
          <button className="link" onClick={() => openMenu(r.id, r.rating)}>{r.name}</button>
          <p className="muted">★ {r.rating} · {d.eta_minutes} min</p>
          <div className="line"><b>₹{d.price}</b><button className="primary" disabled={busy} onClick={() => add(d)}>Add</button></div>
        </article>
      )))}
    </div>
  </>;
}

function Orders({ api, list }: { api: Api; list: { id: number; at: string }[] }) {
  const [orders, setOrders] = useState<any[] | null>(null);

  async function load() {
    const found = await Promise.all(list.slice(0, 20).map(async (o) => {
      const data = await api("/api/commerce/track_order", { order_id: o.id });
      return data && { ...data, at: o.at };
    }));
    setOrders(found.filter(Boolean));
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <section>
    <h2>My orders</h2>
    <button className="link" onClick={load}>Refresh status</button>
    {!orders && <p>Loading…</p>}
    {orders && !orders.length && <p>No orders placed from this browser yet.</p>}
    <div className="grid">
      {orders?.map((o) => (
        <article className="glass order" key={o.order_id}>
          <div className="line"><h3>Order #{o.order_id}</h3><span className="status">{o.status.replaceAll("_", " ")}</span></div>
          <p className="muted">{new Date(o.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
          <ul>{o.items.map((i: any) => <li key={i.dish_id}>{i.qty} × {i.name}</li>)}</ul>
          <div className="line">
            <b>₹{o.total}</b>
            {(o.status === "PLACED" || o.status === "ACCEPTED") && (
              <button className="outline" onClick={async () => { await api("/api/commerce/cancel_order", { order_id: o.order_id }); load(); }}>Cancel</button>
            )}
          </div>
        </article>
      ))}
    </div>
  </section>;
}
