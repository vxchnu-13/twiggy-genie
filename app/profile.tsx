"use client";
import { useState, type FormEvent } from "react";

const CITIES: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777], Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867], Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567],
};
const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "fish", "shellfish", "sesame", "mustard"];

export function ProfileFields({ user }: { user?: any }) {
  const [picked, setPicked] = useState<string[]>(user?.allergens ?? []);
  const [city, setCity] = useState<string>(user?.city || "Chennai");
  const [at, setAt] = useState<[string, string]>([String(user?.lat ?? CITIES.Chennai[0]), String(user?.lng ?? CITIES.Chennai[1])]);
  return <>
    <label>Diet<select name="diet" defaultValue={user?.diet ?? "veg"}>
      <option value="veg">Vegetarian</option><option value="nonveg">Non-veg</option>
      <option value="jain">Jain</option><option value="eggetarian">Eggetarian</option>
    </select></label>
    <fieldset><legend>Allergens</legend>
      <div className="chips">
        {[...new Set([...ALLERGENS, ...picked])].map((a) => (
          <button type="button" key={a} className="chip" aria-pressed={picked.includes(a)}
            onClick={() => setPicked(picked.includes(a) ? picked.filter((x) => x !== a) : [...picked, a])}>
            {a.replace("_", " ")}
          </button>
        ))}
      </div>
      <input type="hidden" name="allergens" value={picked.join(",")} />
    </fieldset>
    <label>Default budget (₹)<input name="budget" type="number" min="1" step="1" defaultValue={user?.budget ?? 500} required /></label>
    <label>Address<input name="address" defaultValue={user?.address} required /></label>
    <label>City<select name="city" value={city} onChange={(e) => {
      const c = e.target.value;
      setCity(c);
      if (CITIES[c]) setAt([String(CITIES[c][0]), String(CITIES[c][1])]);
    }}>
      {[...new Set([...Object.keys(CITIES), city])].map((c) => <option key={c}>{c}</option>)}
    </select></label>
    <div className="two">
      <label>Latitude<input name="lat" type="number" step="any" required value={at[0]} onChange={(e) => setAt([e.target.value, at[1]])} /></label>
      <label>Longitude<input name="lng" type="number" step="any" required value={at[1]} onChange={(e) => setAt([at[0], e.target.value])} /></label>
    </div>
  </>;
}

export function readForm(e: FormEvent<HTMLFormElement>) {
  const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
  if (f.diet === undefined) return f;
  return { ...f, allergens: f.allergens.split(",").filter(Boolean), budget: Number(f.budget), lat: Number(f.lat), lng: Number(f.lng) };
}

export function Auth({ onToken }: { onToken: (token: string) => void }) {
  const [signup, setSignup] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = readForm(e);
    try {
      const res = await fetch(`/api/auth/${signup ? "signup" : "login"}`, { method: "POST", body: JSON.stringify(body) });
      const data = await res.json();
      if (res.ok) onToken(data.token);
      else setMessage(data.error);
    } catch {
      setMessage("Something went wrong. Please try again.");
    }
  }

  return (
    <form className="glass form" onSubmit={submit}>
      <h2>{signup ? "Create account" : "Log in"}</h2>
      <label>Email<input name="email" type="email" required /></label>
      <label>Password (8+ characters)<input name="password" type="password" minLength={8} required /></label>
      {signup && <ProfileFields />}
      <button className="primary">{signup ? "Sign up" : "Log in"}</button>
      <button type="button" className="link" onClick={() => { setSignup(!signup); setMessage(""); }}>
        {signup ? "I already have an account" : "Create a new account"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
