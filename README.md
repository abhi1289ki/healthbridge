# HealthBridge

**Your Complete Healthcare Companion.**

Built with React, TypeScript, Tailwind CSS, Framer Motion, Supabase, and Google Gemini API.

## Features
- **Real Hospital Discovery** — Google Places API (New) via Supabase Edge Function + live OpenStreetMap fallback with Google Maps directions
- **Doctor Directory** — Many-to-many `doctor_hospitals` affiliations with verification provenance
- **7-Step OP Appointment Booking** — Guided hospital → doctor → date/slot → token confirmation flow
- **Live OP Queue Management** — Patient live queue, Doctor queue controls, and Receptionist/Admin console with dynamic wait-time estimation
- **AI Smart Medicine Scanner** — Google Lens-style camera/upload scanner with OCR, OpenFDA lookup, Gemini Vision + Google Search Grounding Edge Function, and English / తెలుగు explanations
- **HealthBridge AI Assistant** — ChatGPT-style conversational assistant powered by Gemini (server-side Edge Function)
- **Role Dashboards** — Patient, Doctor, Hospital Admin, and Platform Admin portals

## Local Setup
```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
Keep secret API keys (`GEMINI_API_KEY`, `GOOGLE_MAPS_API_KEY`) strictly in Supabase Edge Function secrets.
