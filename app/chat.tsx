"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";

export default function Chat({ token, onReply, onSend }: {
  token: string; onReply: (preview: any) => void; onSend: () => void;
}) {
  const [lines, setLines] = useState<{ who: "you" | "genie"; text: string }[]>([]);
  const [state, setState] = useState<{ history: unknown[]; extra?: unknown }>({ history: [] });
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [lines, busy]);
  const say = (who: "you" | "genie", text: string) => setLines((l) => [...l, { who, text }]);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const message = new FormData(form).get("message") as string;
    form.reset();
    say("you", message);
    onSend();
    setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ message, ...state }) });
      const data = await res.json();
      if (!res.ok) return say("genie", data.error);
      setState({ history: data.history, extra: data.extra });
      say("genie", data.reply);
      onReply(data.preview);
    } catch {
      say("genie", "Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass chat">
      <h2>Ask Genie</h2>
      <div className="lines" ref={box} aria-live="polite">
        {!lines.length && <p className="genie">Try: something spicy under 300, no peanuts</p>}
        {lines.map((l, i) => <p key={i} className={l.who}>{l.text}</p>)}
        {busy && <p className="genie">…</p>}
      </div>
      <form className="row" onSubmit={send}>
        <input name="message" aria-label="Message" placeholder="What are you craving?" required maxLength={1000} autoComplete="off" />
        <button className="primary" disabled={busy}>Send</button>
      </form>
    </section>
  );
}
