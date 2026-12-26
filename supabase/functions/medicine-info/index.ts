// Supabase Edge Function: medicine-info
// Full Google Lens-style pipeline:
//   Medicine Image -> Gemini Vision Identification
//                  -> Gemini Google Search Grounding (real Google Search results)
//                  -> Structured Medicine Info + Verified Grounding Source URLs
//   Also handles follow-up Q&A (`action: "explain"`) in English or Telugu.
//
// Deploy:
//   supabase secrets set GEMINI_API_KEY=your_gemini_api_key
//   supabase functions deploy medicine-info

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface GroundingSource {
  title: string;
  url: string;
}

function extractGroundingSources(candidate: Record<string, any>): GroundingSource[] {
  const chunks: Array<Record<string, any>> =
    candidate?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const ch of chunks) {
    const uri = ch?.web?.uri;
    const title = ch?.web?.title || "Medical Source";
    if (typeof uri === "string" && uri.startsWith("http") && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title, url: uri });
    }
  }
  return sources;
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

  const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiApiKey) {
    return new Response(
      JSON.stringify({
        error: "GEMINI_API_KEY is not configured in Supabase Edge Function secrets.",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`;

  try {
    const body = await req.json();
    const action = body?.action ?? "explain";
    const language = body?.language === "te" ? "Telugu (simple everyday Telugu)" : "Simple English";

    // ACTION 1: Gemini Vision + Google Search Grounding
    if (action === "identify_and_search") {
      const imageBase64 = typeof body?.imageBase64 === "string" ? body.imageBase64 : "";
      const imageMimeType = typeof body?.imageMimeType === "string" ? body.imageMimeType : "image/jpeg";
      const textQuery = typeof body?.query === "string" ? body.query.trim() : "";

      if (!imageBase64 && !textQuery) {
        return new Response(
          JSON.stringify({ error: "Provide either a medicine image or a medicine name." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const parts: Array<Record<string, unknown>> = [];
      if (imageBase64) {
        parts.push({
          inlineData: { mimeType: imageMimeType, data: imageBase64 },
        });
      }

      parts.push({
        text: `${textQuery ? `User-supplied medicine name/hint: "${textQuery}".` : ""}
Analyze the medicine image/name carefully. Use Google Search to verify official medical information from CDSCO India, official manufacturer labels, MedlinePlus, NHS, or FDA.

Return ONLY valid JSON with these exact keys (no markdown fences):
{
  "identified": true or false,
  "brand_name": "exact brand name or empty string",
  "generic_name": "generic/active ingredient(s)",
  "strength": "e.g. 500 mg or 650 mg",
  "dosage_form": "tablet/capsule/syrup/cream/etc.",
  "manufacturer": "manufacturer name if found",
  "expiry_date": "readable expiry date if visible on image, else empty string",
  "batch_number": "readable batch number if visible on image, else empty string",
  "what_is_it": "simple explanation in ${language}",
  "medicine_uses": "approved/common uses in ${language}",
  "how_to_take": "official timing / before or after food instructions from label; never invent schedules",
  "dosage_info": "official labelled adult dosage info only if verified; NEVER invent personalized or child doses",
  "side_effects": "common and serious side effects",
  "precautions": "warnings, pregnancy/liver/kidney precautions, and drug interactions",
  "storage": "storage instructions from official source"
}

If the medicine cannot be identified confidently, set "identified": false and leave unverified fields empty.`,
      });

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 1600 },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error("Gemini Vision/Search error:", res.status, errText);
        return new Response(
          JSON.stringify({ error: "Gemini Vision / Google Search request failed." }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const data = await res.json();
      const candidate = data?.candidates?.[0] ?? {};
      const rawText =
        candidate?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
      const sources = extractGroundingSources(candidate);

      let parsed: Record<string, any> = {};
      try {
        const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
        const start = cleaned.indexOf("{");
        const end = cleaned.lastIndexOf("}");
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        parsed = { identified: false, what_is_it: rawText.slice(0, 800) };
      }

      return new Response(
        JSON.stringify({
          ...parsed,
          sources,
          search_provider: "Gemini Vision + Google Search Grounding",
          accessed_at: new Date().toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ACTION 2: Follow-up Q&A grounded in retrieved medicine info
    if (action === "explain") {
      const question = typeof body?.question === "string" ? body.question.trim() : "";
      const context = body?.medicineContext ?? {};

      const systemInstruction = `You are HealthBridge Smart Medicine Assistant.
Answer strictly using the verified medicine information provided below.
Language: Respond clearly in ${language}.
Critical Safety Rules:
1. NEVER invent medical facts or doses not supported by the verified info.
2. NEVER calculate a personalized or child's dose.
3. NEVER advise changing or stopping a prescribed medicine.
4. Always remind the user that their doctor's prescription takes priority.`;

      const prompt = `Verified medicine info:
Medicine: ${context.medicine_name || "Unknown"}
Generic/Active: ${context.generic_name || context.active_ingredient || "Not verified"}
Strength: ${context.strength || "Not verified"}
Uses: ${context.common_uses || "Not verified"}
How to take / Dosage: ${context.dosage_and_administration || "Not verified"}
Side effects: ${context.adverse_reactions || "Not verified"}
Warnings: ${context.safety_warnings || "Not verified"}
Interactions: ${context.drug_interactions || "Not verified"}

User question: ${question || "Explain this medicine simply."}`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 900 },
        }),
      });

      if (!res.ok) {
        return new Response(JSON.stringify({ error: "Gemini API error." }), {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const data = await res.json();
      const candidate = data?.candidates?.[0] ?? {};
      const reply =
        candidate?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("\n").trim() ??
        "Information not verified.";
      const sources = extractGroundingSources(candidate);

      return new Response(JSON.stringify({ reply, sources, source: "gemini-medicine-info" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unsupported action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("medicine-info error:", err);
    return new Response(JSON.stringify({ error: "Invalid request payload" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
