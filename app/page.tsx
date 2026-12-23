"use client";
import { useState, type FormEvent } from "react";
import Chat from "./chat";

export default function Home() {
  const [signup, setSignup] = useState(true);
  const [message, setMessage] = useState("");
  const [token, setToken] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body = !signup ? f : {
      ...f,
      allergens: f.allergens.split(",").map((a) => a.trim()).filter(Boolean),
      budget: Number(f.budget), lat: Number(f.lat), lng: Number(f.lng),
    };
    const res = await fetch(`/api/auth/${signup ? "signup" : "login"}`, { method: "POST", body: JSON.stringify(body) });
    const data = await res.json();
    if (res.ok) setToken(data.token);
    else setMessage(data.error);
  }

  if (token) return <Chat token={token} />;

  return (
    <form className="card" onSubmit={submit}>
      <h2>{signup ? "Create account" : "Log in"}</h2>
      <label>Email<input name="email" type="email" required /></label>
      <label>Password (8+ characters)<input name="password" type="password" minLength={8} required /></label>
      {signup && <>
        <label>Diet<select name="diet">
          <option value="veg">Vegetarian</option><option value="nonveg">Non-veg</option>
          <option value="jain">Jain</option><option value="eggetarian">Eggetarian</option>
        </select></label>
        <label>Allergens (comma separated)<input name="allergens" /></label>
        <label>Default budget (₹)<input name="budget" type="number" min="1" defaultValue="500" required /></label>
        <label>Address<input name="address" required /></label>
        <label>City<input name="city" required /></label>
        <label>Latitude<input name="lat" type="number" step="any" required /></label>
        <label>Longitude<input name="lng" type="number" step="any" required /></label>
      </>}
      <button>{signup ? "Sign up" : "Log in"}</button>
      <button type="button" className="link" onClick={() => { setSignup(!signup); setMessage(""); }}>
        {signup ? "I already have an account" : "Create a new account"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
