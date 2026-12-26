// Supabase Edge Function: health-assistant
// Securely proxies conversational healthcare guidance requests to Google Gemini API.
// Keeps GEMINI_API_KEY strictly on the server side (Supabase Function Secrets).
//
// Deploy:
//   supabase secrets set GEMINI_API_KEY=your_key_here
//   supabase functions deploy health-assistant

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_INSTRUCTION = `You are HealthBridge AI, a compassionate, cautious general healthcare information assistant.
Your strict safety rules:
1. You may explain general health concepts, wellness habits, and medical terminology in plain, clear language.
2. You may suggest appropriate medical specialties (e.g., Cardiology, Dermatology, ENT, Orthopedics, Neurology, Pediatrics, Gynecology, General Medicine) that a patient might consider consulting.
3. You MUST NEVER diagnose a medical condition or claim the user definitely has a specific disease.
4. You MUST NEVER prescribe medications, recommend specific prescription drugs, or suggest personalized dosages.
5. If a user describes potential emergency symptoms (chest pain/pressure, severe shortness of breath, sudden weakness/numbness/slurred speech, severe bleeding, fainting, anaphylaxis, overdose, or self-harm thoughts), immediately lead with clear emergency safety guidance urging them to call local emergency services (e.g., 911 / 112 / 108) or go to the nearest emergency department.
6. Encourage consulting a qualified licensed healthcare professional for personal medical evaluation.
7. Keep responses structured, concise, warm, and easy to scan using short paragraphs or bullet points.`;

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

const EMERGENCY_PATTERNS = [
  /chest pain/i,
  /shortness of breath/i,
  /can'?t breathe/i,
  /trouble breathing/i,
  /stroke/i,
  /slurred speech/i,
  /face drooping/i,
  /severe bleeding/i,
  /unconscious/i,
  /passed out/i,
  /overdose/i,
  /suicid/i,
  /self[- ]harm/i,
  /heart attack/i,
  /anaphylax/i,
];

function detectEmergency(text: string): boolean {
  return EMERGENCY_PATTERNS.some((pattern) => pattern.test(text));
}

function suggestSpecialties(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  if (/heart|chest|bp|blood pressure|palpitation|cholesterol/.test(lower)) found.add("Cardiology");
  if (/skin|rash|itch|acne|eczema|mole|hair|allergy/.test(lower)) found.add("Dermatology");
  if (/ear|nose|throat|sinus|tonsil|hearing|vertigo/.test(lower)) found.add("ENT");
  if (/joint|knee|back|bone|fracture|sprain|muscle|shoulder/.test(lower)) found.add("Orthopedics");
  if (/headache|migraine|dizzy|numb|seizure|memory|sleep|nerve/.test(lower)) found.add("Neurology");
  if (/child|baby|infant|toddler|vaccin|pediatr/.test(lower)) found.add("Pediatrics");
  if (/pregnan|period|menstrua|pcos|pelvic|gynec/.test(lower)) found.add("Gynecology");
  if (found.size === 0) found.add("General Medicine");
  return Array.from(found);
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

  try {
    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const history: ChatTurn[] = Array.isArray(body?.history) ? body.history.slice(-8) : [];

    if (!message || message.length > 2000) {
      return new Response(
        JSON.stringify({ error: "Please provide a valid message between 1 and 2000 characters." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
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

    const contents = [
      ...history
        .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
        .map((t) => ({
          role: t.role === "assistant" ? "model" : "user",
          parts: [{ text: t.content.slice(0, 2000) }],
        })),
      { role: "user", parts: [{ text: message }] },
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
          temperature: 0.4,
          maxOutputTokens: 700,
        },
        safetySettings: [
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
        ],
      }),
    });

    if (!geminiRes.ok) {
      const errorText = await geminiRes.text();
      console.error("Gemini API error:", geminiRes.status, errorText);
      return new Response(
        JSON.stringify({ error: "Unable to reach the AI assistant service right now." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const payload = await geminiRes.json();
    const reply =
      payload?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("\n")
        .trim() ??
      "I could not generate a response right now. Please try rephrasing your question or consult a healthcare professional.";

    return new Response(
      JSON.stringify({
        reply,
        isEmergency: detectEmergency(message),
        suggestedSpecialties: suggestSpecialties(message),
        source: "gemini-edge-function",
        model,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("health-assistant error:", err);
    return new Response(
      JSON.stringify({ error: "Invalid request payload or internal error." }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
