"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Bot, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";

type Message = { role: "assistant" | "user"; text: string };

export default function GrokChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: "Hi! I can help you find a charger across Pakistan. Ask me about cities, zones, plugs, or prices." }
  ]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setMessages((current) => [...current, { role: "user", text }]);
    setBusy(true);
    try {
      const result = await api.chat(text);
      setMessages((current) => [...current, { role: "assistant", text: result.reply }]);
    } catch (reason) {
      setMessages((current) => [...current, { role: "assistant", text: reason instanceof Error ? reason.message : "The assistant could not respond. Please try again." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-24 right-4 z-40 md:bottom-5 md:right-5">
      {open && (
        <section className="panel mb-3 flex h-[min(520px,68vh)] w-[min(370px,calc(100vw-2rem))] flex-col overflow-hidden shadow-2xl shadow-black/40">
          <div className="flex items-center justify-between border-b border-line bg-panel px-4 py-3.5">
            <div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime text-[#0A0B0A]"><Bot size={19} /></div><div><p className="text-sm font-bold">EV charging assistant</p><p className="flex items-center gap-1 text-[11px] text-lime"><span className="h-1.5 w-1.5 rounded-full bg-lime" />Live charger recommendations</p></div></div>
            <button onClick={() => setOpen(false)} aria-label="Close assistant" className="text-[#829087] hover:text-white"><X size={18} /></button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-5 ${message.role === "user" ? "ml-auto rounded-br-sm bg-lime text-[#0A0B0A]" : "rounded-bl-sm bg-[var(--ev-surface)] text-[var(--ev-text)]"}`}>{message.text}</div>)}
            {busy && <div className="flex items-center gap-2 text-xs text-[#8F9B93]"><Sparkles size={14} className="text-lime" />Checking available chargers...</div>}
            <div ref={bottomRef} />
          </div>
          <form onSubmit={send} className="flex items-center gap-2 border-t border-line p-3">
            <input className="field py-2.5" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about a charger..." aria-label="Message the charging assistant" />
            <button aria-label="Send message" disabled={!input.trim() || busy} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lime text-[#0A0B0A] hover:bg-mint disabled:opacity-40"><Send size={17} /></button>
          </form>
        </section>
      )}
      <button onClick={() => setOpen((value) => !value)} className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-lime text-[#0A0B0A] shadow-lg shadow-lime/20 transition hover:scale-105 hover:bg-mint" aria-label={open ? "Close assistant" : "Open charging assistant"}>
        {open ? <X size={23} /> : <MessageCircle size={23} />}
      </button>
    </div>
  );
}
