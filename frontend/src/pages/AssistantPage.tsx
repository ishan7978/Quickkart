import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { askQuickKartAssistant, ChatTurn } from '../services/assistantService';
import { getLatestTrip } from '../services/tripContext';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  /** characters currently revealed (typing effect); equals text.length when finished */
  shown: number;
  note?: string;
}

const SUGGESTIONS = [
  'Bike, auto or cab for a 6 km trip?',
  'Is an EV ride cheaper than petrol?',
  'How are QuickKart fares estimated?',
  'Safety tips for late-night rides'
];

const MIN_THINKING_MS = 900; // always "think" for about a second, like other AI assistants

export const AssistantPage: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: 'assistant',
      text: 'Hi! I\u2019m the QuickKart assistant. Ask me about rides, fares, EV vs petrol, or trip planning.',
      shown: 999
    }
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const trip = getLatestTrip();
  const nextId = useRef(1);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  // Reveal the latest answer progressively (typing effect)
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last || last.role !== 'assistant' || last.shown >= last.text.length) return;
    const t = window.setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === last.id ? { ...m, shown: Math.min(m.text.length, m.shown + 3) } : m
        )
      );
    }, 14);
    return () => window.clearTimeout(t);
  }, [messages]);

  const send = async (raw: string) => {
    const question = raw.trim();
    if (!question || thinking) return;

    const history: ChatTurn[] = messages
      .filter((m) => m.id !== 0)
      .map((m) => ({ role: m.role, content: m.text }));

    setMessages((prev) => [
      ...prev,
      { id: nextId.current++, role: 'user', text: question, shown: question.length }
    ]);
    setInput('');
    setThinking(true);

    const started = Date.now();
    let text: string;
    let note: string | undefined;
    try {
      const reply = await askQuickKartAssistant(question, null, history, getLatestTrip());
      text = reply.answer;
      if (reply.source !== 'llm') {
        note = reply.llmConfigured
          ? 'AI is unavailable right now \u2014 showing a basic reply.'
          : 'AI is not set up on the server yet \u2014 showing a basic reply.';
      }
    } catch {
      text = 'Sorry, I couldn\u2019t reach the QuickKart server. Please check your connection and try again.';
    }

    const wait = Math.max(0, MIN_THINKING_MS - (Date.now() - started));
    window.setTimeout(() => {
      setThinking(false);
      setMessages((prev) => [
        ...prev,
        { id: nextId.current++, role: 'assistant', text, shown: 0, note }
      ]);
    }, wait);
  };

  return (
    <AppShell title="Assistant" subtitle="Ask anything about your rides">
      <div className="qk-stack" style={{ paddingBottom: 150 }} aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} style={{ display: 'flex', flexDirection: 'column' }}>
            <div className={`qk-chat-bubble ${m.role === 'user' ? 'qk-chat-user' : 'qk-chat-assistant'}`}>
              {m.text.slice(0, m.shown)}
            </div>
            {m.note && m.shown >= m.text.length && <p className="qk-caption">{m.note}</p>}
          </div>
        ))}

        {thinking && (
          <div className="qk-chat-bubble qk-chat-assistant" aria-label="Assistant is typing">
            <span className="qk-typing"><i /><i /><i /></span>
          </div>
        )}

        {trip && (
          <p className="qk-caption" style={{ textAlign: 'center' }}>
            Using your trip: {trip.pickup} → {trip.destination} ({trip.distanceKm} km)
          </p>
        )}

        {messages.length === 1 && !thinking && (
          <div className="qk-stack" style={{ gap: 8 }}>
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" className="qk-option" onClick={() => send(s)}>
                <span className="qk-row" style={{ gap: 8 }}><Sparkles size={16} />{s}</span>
              </button>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="qk-chat-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <input
          className="qk-input"
          value={input}
          maxLength={600}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask the assistant…"
          aria-label="Message"
        />
        <button className="qk-btn qk-btn-primary" type="submit" disabled={thinking || !input.trim()} aria-label="Send">
          <Send size={18} />
        </button>
      </form>
    </AppShell>
  );
};
