import { useRef, useState } from "react";
import { assistantApi } from "../api/client";
import { usePageTitle } from "../components/ui";

interface Msg { role: "user" | "bot"; text: string }

const SUGGESTIONS = [
  "Which machines are at risk?",
  "How many active alerts?",
  "Give me a fleet health overview",
  "How is energy consumption?",
];

export default function Assistant() {
  usePageTitle("AI Assistant");
  const [messages, setMessages] = useState<Msg[]>([
    { role: "bot", text: "Hi! I'm your factory digital-twin assistant. Ask me about machine health, failure risk, alerts, or energy." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function send(q: string) {
    if (!q.trim()) return;
    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setBusy(true);
    try {
      const res = await assistantApi.ask(q);
      setMessages((m) => [...m, { role: "bot", text: res.answer }]);
    } catch {
      setMessages((m) => [...m, { role: "bot", text: "Sorry, I couldn't reach the factory data service." }]);
    } finally {
      setBusy(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }

  return (
    <>
      <p className="muted mb">Natural-language querying over live factory data (FR15).</p>
      <div className="card" style={{ maxWidth: 760 }}>
        <div className="chat mb">
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>{m.text}</div>
          ))}
          {busy && <div className="msg bot muted">Thinking…</div>}
          <div ref={endRef} />
        </div>

        <div className="row" style={{ flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.7rem" }}>
          {SUGGESTIONS.map((s) => (
            <button key={s} className="ghost sm" onClick={() => send(s)} disabled={busy}>{s}</button>
          ))}
        </div>

        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your factory…" />
          <button type="submit" disabled={busy}>Send</button>
        </form>
      </div>
    </>
  );
}
