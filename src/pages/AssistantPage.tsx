import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Send,
  Plus,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  Square,
  Paperclip,
  X,
  AlertTriangle,
  MessageSquare,
  Sparkles,
  FileText,
  Image as ImageIcon,
  PanelLeft,
  ExternalLink,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { PublicLayout } from '../components/PublicLayout';
import { Badge } from '../components/ui';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { generateId } from '../lib/utils';

interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  base64Data: string;
  sizeKb: number;
}

interface AssistantMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: Array<{ name: string; mimeType: string; sizeKb: number }>;
  sources?: Array<{ title: string; url: string }>;
  isEmergency?: boolean;
  isError?: boolean;
  timestamp: string;
}

interface Conversation {
  id: string;
  title: string;
  messages: AssistantMsg[];
  updatedAt: string;
}

const SUGGESTED_PROMPTS = [
  'Explain a health condition',
  'Find the right medical specialist',
  'Explain my medical report',
  'Help me learn Java',
  'Solve a programming problem',
  'Explain a difficult topic',
];

const EMERGENCY_RE =
  /chest pain|shortness of breath|can'?t breathe|trouble breathing|stroke|slurred speech|face drooping|severe bleeding|unconscious|passed out|overdose|suicid|self[- ]harm|heart attack|anaphylax/i;

function conversationsKey(userId?: string | null): string {
  return `healthbridge_ai_chats_v2_${userId ?? 'guest'}`;
}

// Lightweight safe Markdown renderer supporting fenced code blocks, headings, bold, inline code, bullets, and tables
const MarkdownBlock: React.FC<{ content: string }> = ({ content }) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const segments = content.split(/(```[\s\S]*?```)/g);

  const renderInline = (text: string) =>
    text.split(/(\*\*.*?\*\*|`[^`]+`)/g).map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="font-bold">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={i} className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[12px] font-mono text-navy-900">
            {part.slice(1, -1)}
          </code>
        );
      }
      return <span key={i}>{part}</span>;
    });

  return (
    <div className="space-y-2.5 text-sm leading-relaxed">
      {segments.map((seg, idx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3).trim();
          const firstBreak = inner.indexOf('\n');
          const lang = firstBreak > -1 ? inner.slice(0, firstBreak).trim() : 'code';
          const code = firstBreak > -1 ? inner.slice(firstBreak + 1) : inner;
          return (
            <div key={idx} className="overflow-hidden rounded-xl border border-slate-700 bg-navy-950 text-slate-100">
              <div className="flex items-center justify-between bg-navy-900 px-3.5 py-1.5 text-[11px] font-mono text-teal-300">
                <span>{lang || 'code'}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(code);
                    setCopiedIdx(idx);
                    setTimeout(() => setCopiedIdx(null), 1600);
                  }}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                >
                  {copiedIdx === idx ? <Check className="h-3.5 w-3.5 text-teal-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedIdx === idx ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="overflow-x-auto p-3.5 text-xs font-mono leading-relaxed">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.split('\n');
        return (
          <div key={idx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const t = line.trim();
              if (!t) return <div key={lIdx} className="h-1" />;
              if (t.startsWith('### ')) {
                return <h4 key={lIdx} className="text-sm font-extrabold text-navy-900 pt-1">{renderInline(t.slice(4))}</h4>;
              }
              if (t.startsWith('## ')) {
                return <h3 key={lIdx} className="text-base font-extrabold text-navy-900 pt-1">{renderInline(t.slice(3))}</h3>;
              }
              if (t.startsWith('- ') || t.startsWith('* ')) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                    <span>{renderInline(t.slice(2))}</span>
                  </div>
                );
              }
              if (/^\d+\.\s/.test(t)) {
                return <p key={lIdx} className="pl-1">{renderInline(t)}</p>;
              }
              return <p key={lIdx}>{renderInline(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};

export const AssistantPage: React.FC = () => {
  const { currentUser, notify } = useHealthBridge();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [generating, setGenerating] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const stopRef = useRef(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Load user-specific conversations
  useEffect(() => {
    try {
      const raw = localStorage.getItem(conversationsKey(currentUser?.id));
      const parsed: Conversation[] = raw ? JSON.parse(raw) : [];
      setConversations(parsed);
      setActiveId(parsed[0]?.id ?? null);
    } catch {
      setConversations([]);
      setActiveId(null);
    }
  }, [currentUser?.id]);

  // Persist user-specific conversations
  useEffect(() => {
    try {
      localStorage.setItem(conversationsKey(currentUser?.id), JSON.stringify(conversations));
    } catch {
      // ignore storage quota errors
    }
  }, [conversations, currentUser?.id]);

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;

  const startNewChat = () => {
    setActiveId(null);
    setInput('');
    setAttachments([]);
  };

  const deleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
  };

  const clearCurrentChat = () => {
    if (!activeId) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === activeId ? { ...c, messages: [], updatedAt: new Date().toISOString() } : c))
    );
    notify('Conversation cleared.', 'info');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3);
    files.forEach((file) => {
      if (file.size > 4 * 1024 * 1024) {
        notify(`"${file.name}" exceeds 4 MB limit.`, 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const base64Data = result.includes(',') ? result.split(',')[1] : '';
        if (!base64Data) return;
        setAttachments((prev) => [
          ...prev.slice(-2),
          {
            id: generateId('att'),
            name: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data,
            sizeKb: Math.max(1, Math.round(file.size / 1024)),
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const streamTextIntoMessage = async (convId: string, msgId: string, fullText: string) => {
    const words = fullText.split(/(\s+)/);
    let current = '';
    for (let i = 0; i < words.length; i += 2) {
      if (stopRef.current) break;
      current += (words[i] ?? '') + (words[i + 1] ?? '');
      const snapshot = current;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: c.messages.map((m) => (m.id === msgId ? { ...m, content: snapshot } : m)),
              }
            : c
        )
      );
      await new Promise((r) => setTimeout(r, 18));
    }
  };

  const sendMessage = async (overrideText?: string, regenerateFromConv?: Conversation) => {
    const text = (overrideText ?? input).trim();
    if (!text && attachments.length === 0) return;
    if (generating) return;

    stopRef.current = false;
    setGenerating(true);

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    let targetConvId = regenerateFromConv?.id ?? activeId;
    let historyForApi: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    if (regenerateFromConv) {
      historyForApi = regenerateFromConv.messages
        .slice(0, -1)
        .filter((m) => !m.isError)
        .map((m) => ({ role: m.role, content: m.content }));
    } else {
      const userMsg: AssistantMsg = {
        id: generateId('u'),
        role: 'user',
        content: text || 'Please analyze the attached file.',
        attachments: attachments.map((a) => ({ name: a.name, mimeType: a.mimeType, sizeKb: a.sizeKb })),
        timestamp: nowTime,
      };

      if (!targetConvId) {
        targetConvId = generateId('conv');
        const newConv: Conversation = {
          id: targetConvId,
          title: (text || attachments[0]?.name || 'New Chat').slice(0, 42),
          messages: [userMsg],
          updatedAt: new Date().toISOString(),
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveId(targetConvId);
      } else {
        const existing = conversations.find((c) => c.id === targetConvId);
        historyForApi = (existing?.messages ?? [])
          .filter((m) => !m.isError)
          .map((m) => ({ role: m.role, content: m.content }));
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? { ...c, messages: [...c.messages, userMsg], updatedAt: new Date().toISOString() }
              : c
          )
        );
      }
    }

    const currentAttachments = [...attachments];
    setInput('');
    setAttachments([]);

    const placeholderId = generateId('a');
    const isEmergency = EMERGENCY_RE.test(text);

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetConvId
          ? {
              ...c,
              messages: [
                ...c.messages,
                { id: placeholderId, role: 'assistant', content: '', isEmergency, timestamp: nowTime },
              ],
            }
          : c
      )
    );

    let replyText = '';
    let sources: Array<{ title: string; url: string }> = [];
    let isErr = false;

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.functions.invoke('ai-assistant', {
          body: {
            message: text,
            history: historyForApi,
            attachments: currentAttachments.map((a) => ({
              name: a.name,
              mimeType: a.mimeType,
              base64Data: a.base64Data,
            })),
          },
        });
        if (error || !data?.reply) {
          throw new Error(error?.message || data?.error || 'Edge function error');
        }
        replyText = data.reply;
        if (Array.isArray(data.sources)) {
          sources = data.sources;
        }
      } catch (err) {
        isErr = true;
        replyText =
          `Unable to reach the live Gemini AI Edge Function (\`ai-assistant\`).\n\n` +
          `Please verify:\n` +
          `- \`supabase secrets set GEMINI_API_KEY=your_key\` is configured\n` +
          `- \`supabase functions deploy ai-assistant\` has been deployed\n` +
          `- \`VITE_SUPABASE_URL\` and \`VITE_SUPABASE_ANON_KEY\` are set in \`.env\` / Vercel Environment Variables`;
        console.error('ai-assistant invoke failed:', err);
      }
    } else {
      isErr = true;
      replyText =
        (isEmergency
          ? '### Emergency Safety Guidance\nIf you are experiencing a medical emergency (such as chest pain, severe shortness of breath, stroke symptoms, or severe bleeding), **call 108 / 112 / 911 immediately** or go to the nearest 24/7 Emergency Department.\n\n'
          : '') +
        `### Missing Configuration for Live Gemini + Google Search\n` +
        `**HealthBridge AI** connects to \`supabase/functions/ai-assistant/index.ts\` using Google Gemini + Google Search grounding.\n\n` +
        `Missing configuration:\n` +
        `1. \`VITE_SUPABASE_URL\` and \`VITE_SUPABASE_ANON_KEY\` in \`.env\` (or Vercel Environment Variables).\n` +
        `2. \`GEMINI_API_KEY\` set in Supabase Edge Function secrets: \`supabase secrets set GEMINI_API_KEY=your_key\`\n` +
        `3. Edge function deployed: \`supabase functions deploy ai-assistant\``;
    }

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetConvId
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === placeholderId ? { ...m, isError: isErr, sources } : m
              ),
            }
          : c
      )
    );

    if (targetConvId) {
      await streamTextIntoMessage(targetConvId, placeholderId, replyText);
    }

    setGenerating(false);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const regenerateLast = () => {
    if (!activeConv || generating) return;
    const lastUser = [...activeConv.messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    const trimmed = activeConv.messages.slice(0, activeConv.messages.length - 1);
    const nextConv: Conversation = { ...activeConv, messages: trimmed };
    setConversations((prev) => prev.map((c) => (c.id === activeConv.id ? nextConv : c)));
    sendMessage(lastUser.content, nextConv);
  };

  const shell = (
    <div className="hb-card overflow-hidden flex h-[calc(100vh-140px)] min-h-[600px]">
      {/* Conversation History Sidebar */}
      {sidebarOpen && (
        <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50/70">
          <div className="p-3 border-b border-slate-200/80">
            <button type="button" onClick={startNewChat} className="hb-btn-primary w-full py-2 text-xs">
              <Plus className="h-4 w-4" /> New Chat
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {conversations.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-slate-400">
                Your conversation history will appear here.
              </p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex items-center gap-2 rounded-xl px-3 py-2 text-xs cursor-pointer transition ${
                    conv.id === activeId
                      ? 'bg-teal-50 text-teal-900 font-semibold border border-teal-200/70'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                  onClick={() => setActiveId(conv.id)}
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                  <span className="truncate flex-1">{conv.title}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteConversation(conv.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 transition"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="p-3 border-t border-slate-200/80 text-[11px] text-slate-500">
            <Link to="/hospitals" className="block font-semibold text-[#1259C3] hover:underline mb-1">
              Find Real Hospitals →
            </Link>
            <Link to="/book-op" className="block font-semibold text-[#1259C3] hover:underline">
              Book Appointment →
            </Link>
          </div>
        </aside>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-white">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="hidden md:inline-flex rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Toggle history sidebar"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 to-teal-600 text-white shrink-0">
              <Bot className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-navy-900 truncate">HealthBridge AI</p>
              <p className="text-[11px] text-slate-500 truncate">
                Your Intelligent Healthcare &amp; Everyday Assistant
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={isSupabaseConfigured ? 'green' : 'amber'}>
              {isSupabaseConfigured ? 'Gemini + Google Search' : 'Missing .env Supabase Config'}
            </Badge>
            {activeConv && activeConv.messages.length > 0 && (
              <button
                type="button"
                onClick={clearCurrentChat}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Messages / Welcome */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          {!activeConv || activeConv.messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-8 text-center">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-teal-600 text-white shadow-elevated">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
                Hello! I&apos;m HealthBridge AI.
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                How can I help you today? Ask about health, medical reports, Java, math, writing, or navigating HealthBridge.
              </p>

              <div className="mt-8 grid gap-2.5 sm:grid-cols-2 text-left">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs font-semibold text-navy-900 transition hover:border-teal-400 hover:bg-teal-50/70"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {activeConv.messages.map((msg, idx) => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3.5 ${
                      msg.role === 'user'
                        ? 'bg-navy-900 text-white rounded-br-md'
                        : msg.isEmergency
                        ? 'bg-rose-50 border border-rose-200 text-navy-900 rounded-bl-md'
                        : 'bg-slate-50 border border-slate-200/80 text-navy-900 rounded-bl-md'
                    }`}
                  >
                    {msg.isEmergency && msg.role === 'assistant' && (
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-700">
                        <AlertTriangle className="h-4 w-4" /> Urgent Safety Notice
                      </div>
                    )}

                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {msg.attachments.map((att, aIdx) => (
                          <span
                            key={aIdx}
                            className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px]"
                          >
                            {att.mimeType.startsWith('image/') ? (
                              <ImageIcon className="h-3 w-3" />
                            ) : (
                              <FileText className="h-3 w-3" />
                            )}
                            {att.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {msg.content ? (
                      <MarkdownBlock content={msg.content} />
                    ) : (
                      <div className="flex items-center gap-1.5 py-1 text-xs text-slate-500">
                        <span className="h-2 w-2 rounded-full bg-teal-500 animate-bounce" />
                        <span className="h-2 w-2 rounded-full bg-teal-500 animate-bounce [animation-delay:120ms]" />
                        <span className="h-2 w-2 rounded-full bg-teal-500 animate-bounce [animation-delay:240ms]" />
                      </div>
                    )}

                    {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/80">
                        <p className="text-[11px] font-bold text-[#17324D] mb-1.5">
                          Google Search Sources:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src, sIdx) => (
                            <a
                              key={sIdx}
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1259C3] hover:bg-[#EAF3FF]"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span className="max-w-[200px] truncate">{src.title}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {msg.role === 'assistant' && msg.content && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center gap-3 text-[11px] text-slate-500">
                        <span>{msg.timestamp}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(msg.content);
                            setCopiedMsgId(msg.id);
                            setTimeout(() => setCopiedMsgId(null), 1500);
                          }}
                          className="inline-flex items-center gap-1 hover:text-navy-900 font-semibold"
                        >
                          {copiedMsgId === msg.id ? <Check className="h-3 w-3 text-teal-600" /> : <Copy className="h-3 w-3" />}
                          {copiedMsgId === msg.id ? 'Copied' : 'Copy'}
                        </button>
                        {idx === activeConv.messages.length - 1 && !generating && (
                          <button
                            type="button"
                            onClick={regenerateLast}
                            className="inline-flex items-center gap-1 hover:text-navy-900 font-semibold"
                          >
                            <RotateCcw className="h-3 w-3" /> Regenerate
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input Composer */}
        <div className="border-t border-slate-200/80 bg-white px-4 py-3.5 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-2">
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900"
                  >
                    {att.mimeType.startsWith('image/') ? <ImageIcon className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                    {att.name} ({att.sizeKb} KB)
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="text-teal-700 hover:text-rose-600"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-2 focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10 transition"
            >
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-200/70 hover:text-navy-900 transition"
                title="Upload PDF, medical report, or image"
                aria-label="Attach file"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,application/pdf,.txt"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Ask HealthBridge AI anything… (Enter to send, Shift+Enter for newline)"
                className="flex-1 resize-none bg-transparent py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none max-h-36"
              />
              {generating ? (
                <button
                  type="button"
                  onClick={() => {
                    stopRef.current = true;
                  }}
                  className="hb-btn-navy px-3.5 py-2.5 text-xs"
                >
                  <Square className="h-3.5 w-3.5 fill-current" /> Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim() && attachments.length === 0}
                  className="hb-btn-primary px-4 py-2.5 text-xs"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              )}
            </form>
            <p className="text-center text-[11px] text-slate-400">
              HealthBridge AI does not diagnose diseases or prescribe medicines. For emergencies, call 108 / 112 / 911.
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  if (currentUser) {
    return (
      <DashboardLayout
        title="HealthBridge AI"
        subtitle="Your Intelligent Healthcare & Everyday Assistant."
      >
        {shell}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{shell}</div>
    </PublicLayout>
  );
};
