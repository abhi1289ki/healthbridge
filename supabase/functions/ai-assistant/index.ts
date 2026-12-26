// Supabase Edge Function: ai-assistant
// Secure server-side proxy for HealthBridge AI powered by Google Gemini API.
// Supports general knowledge, programming, math, writing, healthcare explanations,
// multi-turn conversation context, and multimodal image/PDF document analysis.
//
// Deploy:
//   supabase secrets set GEMINI_API_KEY=your_gemini_api_key
//   supabase functions deploy ai-assistant

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_INSTRUCTION = `You are HealthBridge AI, an intelligent healthcare and everyday assistant integrated into the HealthBridge web platform.
You help users with ANY topic: general knowledge, education, programming (Java, Python, JavaScript, etc.), math, writing, summarizing, translating, science, technology, HealthBridge navigation, AND healthcare education.

Formatting:
- Use clean Markdown: short paragraphs, bullet lists, numbered steps, tables when helpful, and fenced code blocks with language tags for code.
- Maintain context across follow-up questions.

Medical Safety Rules (ALWAYS follow when discussing health, symptoms, reports, or medicines):
1. Explain medical terminology, lab reports, prescriptions, and general health information clearly.
2. Suggest appropriate medical specialties when a user describes symptoms.
3. NEVER claim to diagnose a disease or definitively identify a patient's condition.
4. NEVER prescribe medicines or recommend changing dosages.
5. Clearly communicate uncertainty and remind users to consult a qualified licensed doctor.
6. If emergency warning signs appear (chest pain, severe trouble breathing, stroke signs, severe bleeding, unconsciousness, overdose, self-harm thoughts), lead immediately with urgent emergency guidance (call 108 / 112 / 911 or visit the nearest emergency department).
7. Never invent real doctors, hospitals, ratings, or appointment availability. Direct users to HealthBridge's /hospitals (Real Hospitals), /doctors, /medicine-scanner, and /book-op pages.`;

interface HistoryTurn {
  role: "user" | "assistant";
  content: string;
}

interface AttachmentPayload {
  name: string;
  mimeType: string;
  base64Data: string;
}

const EMERGENCY_RE =
  /chest pain|shortness of breath|can'?t breathe|trouble breathing|stroke|slurred speech|face drooping|severe bleeding|unconscious|passed out|overdose|suicid|self[- ]harm|heart attack|anaphylax/i;

// Simple in-memory per-isolate rate limiter (20 requests / minute / IP)
const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const clientIp = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!checkRateLimit(clientIp)) {
    return new Response(JSON.stringify({ error: "Too many requests. Please wait a moment and try again." }), {
      status: 429,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiApiKey) {
    return new Response(
      JSON.stringify({
        error: "GEMINI_API_KEY is not configured in Supabase Edge Function secrets.",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const history: HistoryTurn[] = Array.isArray(body?.history) ? body.history.slice(-16) : [];
    const attachments: AttachmentPayload[] = Array.isArray(body?.attachments)
      ? body.attachments.slice(0, 3)
      : [];

    if (!message && attachments.length === 0) {
      return new Response(JSON.stringify({ error: "Please provide a message or attachment." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userParts: Array<Record<string, unknown>> = [];
    if (message) {
      userParts.push({ text: message.slice(0, 6000) });
    } else {
      userParts.push({ text: "Please summarize and explain the attached document or image clearly." });
    }

    for (const att of attachments) {
      if (att?.mimeType && att?.base64Data) {
        userParts.push({
          inlineData: {
            mimeType: att.mimeType,
            data: att.base64Data,
          },
        });
      }
    }

    const contents = [
      ...history
        .filter((h) => (h.role === "user" || h.role === "assistant") && typeof h.content === "string")
        .map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: h.content.slice(0, 6000) }],
        })),
      { role: "user", parts: userParts },
    ];

    const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";
    const endpoint =
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`;

    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error("Gemini API error:", geminiRes.status, errText);
      return new Response(
        JSON.stringify({ error: "Gemini API returned an error. Please try again." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await geminiRes.json();
    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("\n")
        .trim() ?? "";

    if (!reply) {
      return new Response(JSON.stringify({ error: "No response text returned from Gemini." }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        reply,
        isEmergency: EMERGENCY_RE.test(message),
        model,
        source: "gemini-edge-function",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("ai-assistant error:", err);
    return new Response(JSON.stringify({ error: "Invalid request or internal error." }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
