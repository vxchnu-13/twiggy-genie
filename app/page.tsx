"use client";
import { useCallback, useEffect, useState } from "react";
import Cart from "./cart";
import Chat from "./chat";
import { Auth, ProfileFields, readForm } from "./profile";
import { Dot, Photo, type Api } from "./ui";

type View = "food" | "menu" | "genie" | "orders" | "profile";
const SORTS = { rating: "Top rated", price: "Price: low to high", time: "Fastest delivery" };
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
                  <Photo name={d.name} />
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
  const [query, setQuery] = useState("");
  const [max, setMax] = useState(700);
  const [veg, setVeg] = useState(false);
  const [sort, setSort] = useState<keyof typeof SORTS>("rating");
  const [list, setList] = useState<any[] | null>(null);
  const [types, setTypes] = useState<Record<string, string>>({});

  useEffect(() => {
    let stale = false;
    setList(null);
    // Wait a moment so dragging the price slider sends one request, not dozens.
    const timer = setTimeout(async () => {
      const found = (await api("/api/commerce/search_restaurants", {
        ...(cuisine !== "All" && { cuisine }), ...(query && { query }), ...(max < 700 && { max_price: max }), ...(veg && { veg_only: true }),
      })) ?? [];
      if (stale) return;
      setList(found);
      // Search results have no veg type, so read it from each menu for the dots.
      const menus = await Promise.all(found.map((r: any) => api("/api/commerce/get_menu", { restaurant_id: r.id })));
      if (stale) return;
      setTypes((old) => Object.fromEntries([...Object.entries(old), ...menus.flatMap((m: any) => m?.dishes.map((d: any) => [d.id, d.veg_type]) ?? [])]));
    }, 300);
    return () => { stale = true; clearTimeout(timer); };
  }, [api, cuisine, query, max, veg]);

  const dishes = (list ?? []).flatMap((r) => r.dishes.map((d: any) => ({ ...d, restaurant: r })));
  dishes.sort((a, b) => sort === "price" ? a.price - b.price : sort === "time" ? a.eta_minutes - b.eta_minutes : b.restaurant.rating - a.restaurant.rating);
  const clear = () => { setCuisine("All"); setQuery(""); setMax(700); setVeg(false); };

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
    <form className="glass search" id="food" role="search" onSubmit={(e) => {
      e.preventDefault();
      setQuery(String(new FormData(e.currentTarget).get("q")).trim());
    }}>
      <input name="q" key={query} defaultValue={query} aria-label="Search dishes or restaurants" placeholder="Search biryani, dosa, restaurant…" />
      <button className="primary">Search</button>
    </form>
    <div className="shop">
      <aside className="glass filters" aria-label="Filters">
        <div className="line"><h3>Filters</h3><button className="link" onClick={clear}>Clear all</button></div>
        <fieldset><legend>Category</legend>
          {CUISINES.map((c) => <label key={c} className="check"><input type="radio" name="cuisine" checked={c === cuisine} onChange={() => setCuisine(c)} />{c}</label>)}
        </fieldset>
        <label>Price up to ₹{max}{max === 700 && "+"}<input type="range" min="100" max="700" step="50" value={max} onChange={(e) => setMax(Number(e.target.value))} /></label>
        <label className="check"><input type="checkbox" checked={veg} onChange={(e) => setVeg(e.target.checked)} />Veg only</label>
      </aside>
      <section>
        <div className="line toolbar">
          <b>{list ? `${dishes.length} dishes` : "Loading food…"}</b>
          <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}>
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {list && !dishes.length && <p>Nothing matches right now. Restaurants may be closed, or try other filters.</p>}
        <div className="grid">
          {dishes.map((d) => (
            <article className="glass food" key={d.id}>
              <Photo name={d.name} />
              <h3><Dot type={types[d.id]} />{d.name}</h3>
              <button className="link" onClick={() => openMenu(d.restaurant.id, d.restaurant.rating)}>{d.restaurant.name}</button>
              <p className="muted">★ {d.restaurant.rating} · {d.eta_minutes} min</p>
              <div className="line"><b>₹{d.price}</b><button className="primary plus" aria-label={`Add ${d.name}`} disabled={busy} onClick={() => add(d)}>+</button></div>
            </article>
          ))}
        </div>
      </section>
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
