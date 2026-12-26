// Client-side safety-guarded fallback used ONLY when Supabase Edge Function
// (with server-side GEMINI_API_KEY) is not yet connected in the local sandbox.
// Never contains or accepts API keys in the browser.

export interface AssistantResponse {
  reply: string;
  isEmergency: boolean;
  suggestedSpecialties: string[];
  source: 'gemini-edge-function' | 'offline-safety-demo';
}

const EMERGENCY_PATTERNS = [
  /chest pain/i,
  /chest tightness/i,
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

const GLOSSARY: Array<{ term: RegExp; explanation: string; specialty: string }> = [
  {
    term: /hypertension/i,
    explanation:
      '**Hypertension** is the medical term for consistently elevated blood pressure (force of blood against artery walls). Routine monitoring, balanced sodium intake, regular activity, and follow-up with a doctor help keep heart health on track.',
    specialty: 'Cardiology',
  },
  {
    term: /ecg|ekg|electrocardiogram/i,
    explanation:
      'An **ECG (Electrocardiogram)** is a quick, painless test that records the electrical activity of the heart using small sensors on the skin. Clinicians use it to check heart rate and rhythm.',
    specialty: 'Cardiology',
  },
  {
    term: /hba1c|a1c/i,
    explanation:
      '**HbA1c** is a blood test showing your average blood glucose (sugar) level over the past 2 to 3 months. It is commonly used for long-term metabolic screening and diabetes monitoring.',
    specialty: 'General Medicine',
  },
  {
    term: /lipid|cholesterol|ldl|hdl/i,
    explanation:
      'A **Lipid Panel** measures blood fats including **LDL** ("less-favorable" cholesterol that can build up in arteries), **HDL** ("protective" cholesterol), total cholesterol, and triglycerides.',
    specialty: 'Cardiology',
  },
  {
    term: /mri/i,
    explanation:
      'An **MRI (Magnetic Resonance Imaging)** scan uses strong magnets and radio waves—not radiation—to create detailed pictures of soft tissues like the brain, spine, joints, and organs.',
    specialty: 'Neurology',
  },
  {
    term: /migraine/i,
    explanation:
      'A **migraine** is a neurological condition characterized by recurring, often pulsating headaches that may come with sensitivity to light, sound, or nausea. Keeping a symptom diary can help your clinician identify triggers.',
    specialty: 'Neurology',
  },
  {
    term: /cbc|hemoglobin/i,
    explanation:
      'A **CBC (Complete Blood Count)** measures red blood cells, white blood cells, hemoglobin (oxygen-carrying protein), and platelets. It gives clinicians an overall snapshot of general health.',
    specialty: 'General Medicine',
  },
  {
    term: /op\b|outpatient/i,
    explanation:
      '**OP (Outpatient)** care refers to scheduled doctor consultations, tests, or minor procedures that do not require an overnight hospital stay.',
    specialty: 'General Medicine',
  },
];

export function detectEmergency(text: string): boolean {
  return EMERGENCY_PATTERNS.some((re) => re.test(text));
}

export function inferSpecialties(text: string): string[] {
  const lower = text.toLowerCase();
  const list = new Set<string>();
  if (/heart|chest|bp|blood pressure|palpitation|cholesterol|ecg/.test(lower)) list.add('Cardiology');
  if (/skin|rash|itch|acne|eczema|mole|hair|allergy/.test(lower)) list.add('Dermatology');
  if (/ear|nose|throat|sinus|tonsil|hearing|vertigo/.test(lower)) list.add('ENT');
  if (/joint|knee|back|bone|fracture|sprain|muscle|shoulder/.test(lower)) list.add('Orthopedics');
  if (/headache|migraine|dizzy|numb|seizure|memory|sleep|nerve|mri/.test(lower)) list.add('Neurology');
  if (/child|baby|infant|toddler|vaccin|pediatr/.test(lower)) list.add('Pediatrics');
  if (/pregnan|period|menstrua|pcos|pelvic|gynec/.test(lower)) list.add('Gynecology');
  if (list.size === 0) list.add('General Medicine');
  return Array.from(list);
}

export function generateOfflineAssistantReply(message: string): AssistantResponse {
  const isEmergency = detectEmergency(message);
  const suggestedSpecialties = inferSpecialties(message);

  if (isEmergency) {
    return {
      isEmergency: true,
      suggestedSpecialties: ['Cardiology', 'General Medicine'],
      source: 'offline-safety-demo',
      reply:
        '⚠️ **Potential Emergency Detected — Please Seek Immediate Help**\n\n' +
        'Symptoms like these require urgent in-person evaluation and cannot be safely assessed online. ' +
        'Please **call your local emergency number immediately** (e.g., **108 / 112 / 911**) or go to the nearest 24/7 Emergency Department.\n\n' +
        '- Do not drive yourself if you feel faint, dizzy, or short of breath.\n' +
        '- Stay with someone nearby if possible and keep your current medications list handy.',
    };
  }

  const matched = GLOSSARY.find((item) => item.term.test(message));
  if (matched) {
    return {
      isEmergency: false,
      suggestedSpecialties: [matched.specialty, ...suggestedSpecialties.filter((s) => s !== matched.specialty)].slice(0, 2),
      source: 'offline-safety-demo',
      reply:
        `${matched.explanation}\n\n` +
        `**Recommended specialty to consult:** ${matched.specialty}\n\n` +
        '*Reminder:* I provide general educational information only—I cannot diagnose conditions or prescribe medication. ' +
        'For live Google Gemini responses, connect your Supabase project and deploy the `health-assistant` Edge Function with `GEMINI_API_KEY`.',
    };
  }

  const primary = suggestedSpecialties[0];
  return {
    isEmergency: false,
    suggestedSpecialties,
    source: 'offline-safety-demo',
    reply:
      `Thanks for your question! Based on the keywords you shared, here is general guidance:\n\n` +
      `- **Suggested specialty:** Consider consulting **${suggestedSpecialties.join(' or ')}** for a proper clinical evaluation.\n` +
      `- **Preparing for your visit:** Note when the concern began, how often it happens, any relevant lab reports, and your current medicine schedule.\n` +
      `- **Safety boundary:** I never diagnose conditions or prescribe medication/dosages. A licensed ${primary} specialist can provide personalized guidance.\n\n` +
      `You can book an OP token with a **${primary}** doctor directly from the button below.\n\n` +
      `*(Currently running in Offline Safety Demo Mode. Connect Supabase + server-side \`GEMINI_API_KEY\` Edge Function to enable live Gemini AI answers.)*`,
  };
}
