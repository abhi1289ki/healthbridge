// Supabase Edge Function: google-places
// Secure server-side proxy for Google Maps Platform Places API (New).
// Keeps GOOGLE_MAPS_API_KEY strictly on the server side.
//
// Enable in Google Cloud Console:
//   - Places API (New)
//   - Maps JavaScript API (optional for JS map embeds)
//   - Geocoding API (optional)
//
// Deploy:
//   supabase secrets set GOOGLE_MAPS_API_KEY=your_restricted_server_key
//   supabase functions deploy google-places

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const FIELD_MASK =
  "places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri,places.primaryTypeDisplayName";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const apiKey = Deno.env.get("GOOGLE_MAPS_API_KEY");
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: "GOOGLE_MAPS_API_KEY is not configured in Supabase Edge Function secrets.",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    const body = await req.json();
    const action = body?.action ?? "searchText";

    if (action === "searchNearby") {
      const lat = Number(body?.lat);
      const lon = Number(body?.lon);
      const radiusMeters = Math.min(Number(body?.radiusMeters) || 10000, 50000);
      if (Number.isNaN(lat) || Number.isNaN(lon)) {
        return new Response(JSON.stringify({ error: "Valid lat and lon are required." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": FIELD_MASK,
        },
        body: JSON.stringify({
          includedTypes: ["hospital"],
          maxResultCount: 20,
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lon },
              radius: radiusMeters,
            },
          },
        }),
      });

      const data = await res.json();
      return new Response(JSON.stringify(data), {
        status: res.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "details" && typeof body?.placeId === "string") {
      const res = await fetch(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(body.placeId)}`,
        {
          headers: {
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask":
              "id,displayName,formattedAddress,location,rating,userRatingCount,nationalPhoneNumber,websiteUri,googleMapsUri,primaryTypeDisplayName",
          },
        }
      );
      const data = await res.json();
      return new Response(JSON.stringify(data), {
        status: res.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Default: searchText
    const textQuery = typeof body?.query === "string" ? body.query.trim() : "";
    if (!textQuery) {
      return new Response(JSON.stringify({ error: "Search query is required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify({
        textQuery: `${textQuery} hospital`,
        includedType: "hospital",
        maxResultCount: 20,
      }),
    });

    const data = await res.json();
    return new Response(JSON.stringify(data), {
      status: res.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("google-places error:", err);
    return new Response(JSON.stringify({ error: "Failed to query Google Places API." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
