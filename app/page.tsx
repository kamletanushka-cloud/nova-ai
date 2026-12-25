"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";

type Message = { role: "user" | "model"; text: string };
type Chat = { id: string; title: string; mode: string; messages: Message[] };

const MODES = [
  { id: "nova", label: "✨ Nova" },
  { id: "movie", label: "🎬 Movie" },
  { id: "beauty", label: "💄 Beauty" },
  { id: "code", label: "💻 Code" },
];

const SUGGESTIONS = [
  "Recommend a movie for tonight 🎬",
  "Give me a simple makeup look 💄",
  "Explain AI like I'm five 🤖",
  "Write a caption for my reel ✨",
];

const GREETING: Message = {
  role: "model",
  text: "Hi, I'm Nova ✨ Ask me anything — movies, makeup, tech, or life.",
};

function makeChat(mode: string): Chat {
  return {
    id: Date.now().toString(),
    title: "New chat",
    mode,
    messages: [GREETING],
  };
}

export default function Home() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const [model, setModel] = useState("gemini-3.5-flash-lite");
  const [temperature, setTemperature] = useState(0.7);
  const [image, setImage] = useState<{
    data: string;
    mimeType: string;
    preview: string;
  } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const active = chats.find((c) => c.id === activeId) ?? chats[0];
  const messages = active?.messages ?? [GREETING];
  const mode = active?.mode ?? "nova";
  const approxTokens = Math.round(
    messages.reduce((sum, m) => sum + m.text.length, 0) / 4
  );

  useEffect(() => {
    const saved = localStorage.getItem("nova-chats");
    if (saved) {
      try {
        const parsed: Chat[] = JSON.parse(saved);
        if (parsed.length) {
          setChats(parsed);
          setActiveId(parsed[0].id);
          return;
        }
      } catch {}
    }
    const first = makeChat("nova");
    setChats([first]);
    setActiveId(first.id);
  }, []);

  useEffect(() => {
    if (chats.length) localStorage.setItem("nova-chats", JSON.stringify(chats));
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chats]);

  function updateChat(id: string, patch: Partial<Chat>) {
    setChats((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function newChat() {
    const chat = makeChat(mode);
    setChats((prev) => [chat, ...prev]);
    setActiveId(chat.id);
    setSidebarOpen(false);
  }

  function deleteChat(id: string) {
    setChats((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (!next.length) {
        const fresh = makeChat("nova");
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) setActiveId(next[0].id);
      return next;
    });
  }

  async function streamReply(chatId: string, history: Message[], chatMode: string) {
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          mode: chatMode,
          model,
          temperature,
          image,
        }),
        signal: controller.signal,
      });
      if (!res.body) throw new Error("No stream");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let reply = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        updateChat(chatId, {
          messages: [...history, { role: "model", text: reply }],
        });
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        updateChat(chatId, {
          messages: [
            ...history,
            { role: "model", text: "Connection hiccup — tap Regenerate to retry." },
          ],
        });
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading || !active) return;

    const history: Message[] = [...messages, { role: "user", text: trimmed }];
    const title =
      active.title === "New chat"
        ? trimmed.slice(0, 32) + (trimmed.length > 32 ? "…" : "")
        : active.title;

    updateChat(active.id, {
      title,
      messages: [...history, { role: "model", text: "" }],
    });
    setInput("");
    await streamReply(active.id, history, mode);
    setImage(null);
  }

  async function regenerate() {
    if (loading || !active) return;
    const history = [...messages];
    if (history[history.length - 1]?.role === "model") history.pop();
    if (!history.length || history[history.length - 1].role !== "user") return;
    updateChat(active.id, {
      messages: [...history, { role: "model", text: "" }],
    });
    await streamReply(active.id, history, mode);
  }

  function stop() {
    abortRef.current?.abort();
    setLoading(false);
  }

  function copyText(text: string, index: number) {
    navigator.clipboard.writeText(text);
    setCopied(index);
    setTimeout(() => setCopied(null), 1500);
  }

  function speak(text: string) {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*#`_>]/g, ""));
    utterance.lang = "en-IN";
    speechSynthesis.speak(utterance);
  }

  function exportChat() {
    if (!active) return;
    const text = messages
      .map((m) => `${m.role === "user" ? "You" : "Nova"}: ${m.text}`)
      .join("\n\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${active.title.replace(/[^\w ]/g, "") || "nova-chat"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setImage({
        data: result.split(",")[1],
        mimeType: file.type,
        preview: result,
      });
    };
    reader.readAsDataURL(file);
  }

  function voiceInput() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recognition) {
      alert("Voice input works best in Chrome.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "en-IN";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (e: any) => setInput(e.results[0][0].transcript);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  }

  return (
    <main className="nova-bg flex min-h-screen text-[#f5efe6]">
      <aside
        className={`fixed inset-y-0 left-0 z-20 flex w-72 flex-col border-r border-white/10 bg-[#0a1024]/95 p-4 backdrop-blur transition-transform md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold">
            Nova <span className="text-[#e8833a]">✨</span>
          </h2>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-full border border-white/15 px-2 py-1 text-xs md:hidden"
          >
            ✕
          </button>
        </div>
        <button
          onClick={newChat}
          className="mb-4 rounded-full bg-gradient-to-r from-[#e8833a] to-[#b78b61] px-4 py-2.5 font-semibold text-white transition hover:opacity-90"
        >
          + New chat
        </button>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {chats.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                c.id === activeId ? "bg-white/10" : "hover:bg-white/5"
              }`}
            >
              <button
                onClick={() => {
                  setActiveId(c.id);
                  setSidebarOpen(false);
                }}
                className="flex-1 truncate text-left"
              >
                {c.title}
              </button>
              <button
                onClick={() => deleteChat(c.id)}
                className="hidden text-[#8a97ad] hover:text-red-300 group-hover:block"
                title="Delete chat"
              >
                🗑
              </button>
            </div>
          ))}
        </div>
        <p className="pt-3 text-xs text-[#8a97ad]">
          Built by Tanushka Kamle · Next.js + Gemini
        </p>
      </aside>

      <section className="mx-auto flex min-h-screen w-full max-w-3xl flex-1 flex-col px-4">
        <header className="py-5 text-center">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-sm md:hidden"
            >
              ☰ Chats
            </button>
            <span className="hidden md:block" />
            <button
              onClick={exportChat}
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-sm transition hover:border-[#5eb1ef]"
            >
              ⬇ Export
            </button>
          </div>
          <h1 className="mt-2 font-serif text-4xl font-bold tracking-wide">
            Nova <span className="text-[#e8833a]">✨</span>
          </h1>
          <p className="mt-1 text-sm text-[#b9c4d6]">
            Your cosmic AI companion · built by Tanushka Kamle
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => active && updateChat(active.id, { mode: m.id })}
                className={`rounded-full px-4 py-1.5 text-sm transition ${
                  mode === m.id
                    ? "bg-gradient-to-r from-[#e8833a] to-[#b78b61] text-white"
                    : "border border-white/15 bg-white/5 hover:bg-white/10"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-sm text-[#b9c4d6]">
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="rounded-full border border-white/15 bg-[#0a1024] px-3 py-1.5 outline-none"
            >
              <option value="gemini-3.5-flash-lite">⚡ Flash Lite (fast)</option>
              <option value="gemini-3.5-flash">🚀 Flash (balanced)</option>
              <option value="gemini-3.5-pro">🧠 Pro (smartest)</option>
            </select>
            <label className="flex items-center gap-2">
              🎨 Creativity {temperature.toFixed(1)}
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={temperature}
                onChange={(e) => setTemperature(parseFloat(e.target.value))}
                className="w-28 accent-[#e8833a]"
              />
            </label>
            <span>≈ {approxTokens} tokens</span>
          </div>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto pb-4">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div className="max-w-[80%]">
                <div
                  className={`rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                    m.role === "user"
                      ? "whitespace-pre-wrap bg-gradient-to-r from-[#e8833a] to-[#b78b61] text-white"
                      : "nova-md border border-white/10 bg-white/5"
                  }`}
                >
                  {m.role === "model" ? (
                    m.text ? (
                      <ReactMarkdown>{m.text}</ReactMarkdown>
                    ) : (
                      <span className="text-[#b9c4d6]">
                        Nova is thinking<span className="animate-pulse">…</span>
                      </span>
                    )
                  ) : (
                    m.text
                  )}
                </div>
                {m.role === "model" && m.text && (
                  <div className="mt-1 flex gap-3 pl-2 text-xs text-[#8a97ad]">
                    <button onClick={() => copyText(m.text, i)} className="hover:text-white">
                      {copied === i ? "✓ Copied" : "⧉ Copy"}
                    </button>
                    <button onClick={() => speak(m.text)} className="hover:text-white">
                      🔊 Listen
                    </button>
                    {i === messages.length - 1 && !loading && (
                      <button onClick={regenerate} className="hover:text-white">
                        ↻ Regenerate
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {messages.length === 1 && (
          <div className="flex flex-wrap justify-center gap-2 pb-4">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm transition hover:border-[#e8833a] hover:bg-white/10"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {image && (
          <div className="flex items-center gap-3 pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.preview}
              alt="Upload preview"
              className="h-16 w-16 rounded-xl object-cover"
            />
            <span className="text-sm text-[#b9c4d6]">
              Image attached — ask Nova about it
            </span>
            <button
              onClick={() => setImage(null)}
              className="text-sm text-red-300 hover:text-red-200"
            >
              Remove
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-end gap-2 pb-6"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Upload image"
            className={`rounded-full border px-4 py-3 transition ${
              image
                ? "border-[#e8833a] bg-[#e8833a]/20"
                : "border-white/15 bg-white/5 hover:border-[#5eb1ef]"
            }`}
          >
            🖼
          </button>
          <button
            type="button"
            onClick={voiceInput}
            title="Voice input"
            className={`rounded-full border px-4 py-3 transition ${
              listening
                ? "animate-pulse border-red-400 bg-red-400/20"
                : "border-white/15 bg-white/5 hover:border-[#5eb1ef]"
            }`}
          >
            🎙
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder="Ask Nova anything… (Enter to send, Shift+Enter for new line)"
            className="max-h-32 flex-1 resize-none rounded-3xl border border-white/15 bg-white/5 px-5 py-3 outline-none placeholder:text-[#8a97ad] focus:border-[#5eb1ef]"
          />
          {loading ? (
            <button
              type="button"
              onClick={stop}
              className="rounded-full border border-red-400/50 bg-red-400/10 px-6 py-3 font-semibold text-red-200 transition hover:bg-red-400/20"
            >
              ■ Stop
            </button>
          ) : (
            <button
              type="submit"
              className="rounded-full bg-gradient-to-r from-[#e8833a] to-[#b78b61] px-6 py-3 font-semibold text-white transition hover:opacity-90"
            >
              Send
            </button>
          )}
        </form>
      </section>
    </main>
  );
}