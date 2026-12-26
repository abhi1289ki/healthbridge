import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  CameraOff,
  Upload,
  ScanLine,
  RotateCw,
  RefreshCw,
  Zap,
  ZapOff,
  Search,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Bot,
  Send,
  History,
  Trash2,
  BookmarkPlus,
  ShieldCheck,
  Sparkles,
  Image as ImageIcon,
  ArrowLeft,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { PublicLayout } from '../components/PublicLayout';
import { Badge, EmptyState } from '../components/ui';
import {
  lookupMedicineOpenFda,
  OpenFdaLookupResult,
  parseMedicineLabelText,
  ScannedMedicineRecord,
} from '../lib/medicineScanner';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { formatDate, generateId } from '../lib/utils';

const LOCAL_SCANS_KEY = 'healthbridge_scanned_medicines_v2';

const QUICK_QUESTIONS = [
  'What is this medicine used for?',
  'Explain this medicine in simple English.',
  'Explain this medicine in Telugu.',
  'When is this medicine generally taken?',
  'What are its side effects?',
  'What precautions should I know?',
  'What does 500 mg mean?',
  'Can this medicine interact with other medicines?',
  'What questions should I ask my doctor?',
];

export const MedicineScannerPage: React.FC = () => {
  const { currentUser, mode, notify } = useHealthBridge();

  const [view, setView] = useState<'scan' | 'result' | 'history'>('scan');
  const [lang, setLang] = useState<'en' | 'te'>('en');

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [dragActive, setDragActive] = useState(false);

  // Image & rotation state
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);

  // Recognition & lookup state
  const [scanning, setScanning] = useState(false);
  const [scanStep, setScanStep] = useState('');
  const [identified, setIdentified] = useState<boolean | null>(null);
  const [openFda, setOpenFda] = useState<OpenFdaLookupResult | null>(null);
  const [storeImageConsent, setStoreImageConsent] = useState(false);

  const [medInfo, setMedInfo] = useState({
    medicine_name: '',
    brand_name: '',
    generic_name: '',
    strength: '',
    dosage_form: '',
    manufacturer: '',
    expiry_date: '',
    batch_number: '',
  });

  // Expandable cards A–G
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({
    A: true,
    B: true,
    C: true,
    D: false,
    E: false,
    F: false,
    G: false,
  });

  // Medicine-specific AI assistant state
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: string; role: 'user' | 'assistant'; content: string }>
  >([]);

  // Scan history
  const [history, setHistory] = useState<ScannedMedicineRecord[]>([]);

  const loadHistory = useCallback(async () => {
    if (!currentUser) {
      setHistory([]);
      return;
    }
    if (mode === 'supabase' && isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('medicine_scans')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('scanned_at', { ascending: false });
      setHistory((data as ScannedMedicineRecord[]) ?? []);
      return;
    }
    try {
      const raw = localStorage.getItem(LOCAL_SCANS_KEY);
      const all: ScannedMedicineRecord[] = raw ? JSON.parse(raw) : [];
      setHistory(all.filter((s) => s.user_id === currentUser.id));
    } catch {
      setHistory([]);
    }
  }, [currentUser, mode]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const stopCamera = useCallback(() => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setTorchOn(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCamera = async (nextFacing: 'environment' | 'user' = facingMode) => {
    setCameraError('');
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Please upload a medicine photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextFacing } },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setFacingMode(nextFacing);
      setCameraActive(true);
    } catch {
      setCameraError('Camera permission was denied or no camera was detected. Please upload a medicine photo instead.');
    }
  };

  const toggleTorch = async () => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    const track = stream?.getVideoTracks?.()[0];
    if (!track) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      notify('Flash / torch is not supported on this device camera.', 'info');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const v = videoRef.current;
    const c = canvasRef.current;
    c.width = v.videoWidth || 720;
    c.height = v.videoHeight || 540;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, c.width, c.height);
    setCapturedImage(c.toDataURL('image/jpeg', 0.88));
    setRotation(0);
    stopCamera();
  };

  const processSelectedFile = (file: File) => {
    if (!file.type.match(/^image\/(jpeg|png|webp)$/)) {
      notify('Please upload a JPG, PNG, or WEBP image.', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      notify('Image must be under 8 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCamera();
        setCapturedImage(reader.result);
        setRotation(0);
      }
    };
    reader.readAsDataURL(file);
  };

  const runMedicineIdentification = async (overrideName?: string) => {
    setScanning(true);
    setScanStep(overrideName ? 'Fetching official drug information…' : 'Reading medicine packaging with OCR…');

    let nameCandidate = (overrideName ?? '').trim();
    let parsedStrength = medInfo.strength;
    let parsedForm = medInfo.dosage_form;
    let parsedExpiry = medInfo.expiry_date;
    let parsedBatch = medInfo.batch_number;

    try {
      if (!nameCandidate && capturedImage) {
        const Tesseract = await import('tesseract.js');
        const { data } = await Tesseract.recognize(capturedImage, 'eng', {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              setScanStep(`Reading text on packaging… ${Math.round((m.progress ?? 0) * 100)}%`);
            }
          },
        });
        const parsed = parseMedicineLabelText(data?.text ?? '');
        nameCandidate = parsed.medicine_name;
        parsedStrength = parsed.strength ?? '';
        parsedForm = parsed.dosage_form ?? '';
        parsedExpiry = parsed.expiry_date ?? '';
        parsedBatch = parsed.batch_number ?? '';
      }

      if (!nameCandidate || nameCandidate.length < 3) {
        setIdentified(false);
        setOpenFda(null);
        setMedInfo((p) => ({
          ...p,
          medicine_name: '',
          strength: parsedStrength,
          dosage_form: parsedForm,
          expiry_date: parsedExpiry,
          batch_number: parsedBatch,
        }));
        setView('result');
        notify('Medicine could not be identified confidently. Please upload a clearer image.', 'info');
        return;
      }

      setScanStep('Searching official FDA / DailyMed drug label…');
      const result = await lookupMedicineOpenFda(nameCandidate);
      setOpenFda(result.found ? result : null);
      setIdentified(result.found);
      setMedInfo({
        medicine_name: nameCandidate,
        brand_name: result.brand_name ?? '',
        generic_name: result.active_ingredient ?? '',
        strength: parsedStrength,
        dosage_form: result.dosage_form ?? parsedForm,
        manufacturer: result.manufacturer ?? '',
        expiry_date: parsedExpiry,
        batch_number: parsedBatch,
      });
      setChatMessages([
        {
          id: generateId('ai-init'),
          role: 'assistant',
          content: result.found
            ? `I matched **${nameCandidate}** with the **${result.source_name}**. Ask me anything about its uses, precautions, side effects, or ask me to explain it in **Telugu**.`
            : `I read **${nameCandidate}**, but could not find a verified match in OpenFDA. Please confirm the exact generic/brand name printed on the strip or ask your pharmacist.`,
        },
      ]);
      setView('result');
    } catch {
      setIdentified(false);
      notify('Could not process this image. Please try a clearer photo.', 'error');
    } finally {
      setScanning(false);
      setScanStep('');
    }
  };

  const askMedicineAi = async (question: string) => {
    const q = question.trim();
    if (!q || chatLoading) return;
    setChatInput('');
    setChatMessages((prev) => [...prev, { id: generateId('u'), role: 'user', content: q }]);
    setChatLoading(true);

    let reply = '';
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.functions.invoke('medicine-info', {
          body: {
            action: 'explain',
            question: q,
            language: q.toLowerCase().includes('telugu') ? 'te' : lang,
            medicineContext: {
              ...medInfo,
              active_ingredient: medInfo.generic_name,
              common_uses: openFda?.common_uses,
              dosage_and_administration: openFda?.dosage_and_administration,
              adverse_reactions: openFda?.adverse_reactions,
              safety_warnings: openFda?.safety_warnings,
              drug_interactions: openFda?.drug_interactions,
              storage_and_handling: openFda?.storage_and_handling,
              source_name: openFda?.source_name,
            },
          },
        });
        if (!error && data?.reply) reply = data.reply;
      } catch {
        // fallback below
      }
    }

    if (!reply) {
      const lower = q.toLowerCase();
      if (lower.includes('500 mg') || lower.includes('mg mean')) {
        reply =
          '**500 mg** (milligrams) means each tablet or capsule contains 500 milligrams (0.5 grams) of the active ingredient. It measures **strength**, not the total weight of the pill. Always follow the strength prescribed by your doctor.';
      } else if (lower.includes('used for')) {
        reply = openFda?.common_uses ?? 'Information not verified. Please check the official package insert or ask your doctor.';
      } else if (lower.includes('side effect')) {
        reply = openFda?.adverse_reactions ?? 'Information not verified.';
      } else if (lower.includes('precaution')) {
        reply = openFda?.safety_warnings ?? 'Information not verified. Consult your doctor before taking this medicine.';
      } else if (lower.includes('interact')) {
        reply = openFda?.drug_interactions ?? 'Information not verified. Never assume a combination is safe without asking a doctor or pharmacist.';
      } else if (lower.includes('taken') || lower.includes('food')) {
        reply = openFda?.dosage_and_administration ?? 'Information not verified. Follow your doctor’s prescription or the official package insert.';
      } else if (lower.includes('doctor')) {
        reply = `Good questions to ask your doctor about **${medInfo.medicine_name || 'this medicine'}**: 1) Why is this medicine right for me? 2) What is my exact dose and timing? 3) Are there any food or medicine interactions? 4) Which side effects need urgent attention?`;
      } else if (lower.includes('telugu')) {
        reply = `**తెలుగు వివరణ:** ${medInfo.medicine_name || 'ఈ మందు'} గురించి అధికారిక లేబుల్ సమాచారం: ${openFda?.common_uses ? 'ఈ మందును సాధారణంగా డాక్టర్ సూచించిన సమస్యల కోసం ఉపయోగిస్తారు.' : 'పూర్తి ధృవీకరణ అందుబాటులో లేదు.'} మందు మోతాదు (డోసేజ్) కోసం ఎల్లప్పుడూ మీ డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.`;
      } else {
        reply = `${medInfo.medicine_name ? `About **${medInfo.medicine_name}**: ` : ''}${openFda?.common_uses ?? 'No verified regulatory label matched yet.'} Remember: your prescription always takes priority. Connect Supabase + \`GEMINI_API_KEY\` (\`medicine-info\` Edge Function) for full conversational AI responses.`;
      }
    }

    setChatMessages((prev) => [...prev, { id: generateId('a'), role: 'assistant', content: reply }]);
    setChatLoading(false);
  };

  const saveToHistory = () => {
    if (!currentUser) {
      notify('Please sign in to save scan history.', 'error');
      return;
    }
    if (!medInfo.medicine_name.trim()) {
      notify('Identify or enter a medicine name first.', 'error');
      return;
    }
    const rec: ScannedMedicineRecord = {
      id: generateId('scan'),
      user_id: currentUser.id,
      medicine_name: medInfo.medicine_name,
      brand_name: medInfo.brand_name || undefined,
      active_ingredient: medInfo.generic_name || undefined,
      strength: medInfo.strength || undefined,
      dosage_form: medInfo.dosage_form || undefined,
      manufacturer: medInfo.manufacturer || undefined,
      expiry_date: medInfo.expiry_date || undefined,
      batch_number: medInfo.batch_number || undefined,
      image_url: storeImageConsent ? capturedImage ?? undefined : undefined,
      source_name: openFda?.source_name,
      scanned_at: new Date().toISOString(),
    };
    const raw = localStorage.getItem(LOCAL_SCANS_KEY);
    const all: ScannedMedicineRecord[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(LOCAL_SCANS_KEY, JSON.stringify([rec, ...all]));
    setHistory((prev) => [rec, ...prev]);
    notify('Saved to your Scan History.');
  };

  const deleteHistoryItem = (id: string) => {
    const raw = localStorage.getItem(LOCAL_SCANS_KEY);
    const all: ScannedMedicineRecord[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(LOCAL_SCANS_KEY, JSON.stringify(all.filter((i) => i.id !== id)));
    setHistory((prev) => prev.filter((i) => i.id !== id));
    notify('Scan removed.', 'info');
  };

  const toggleCard = (key: string) => setOpenCards((p) => ({ ...p, [key]: !p[key] }));

  const cards = [
    {
      key: 'A',
      title: lang === 'te' ? 'A. ఈ మందు ఏమిటి?' : 'A. What Is This Medicine?',
      body:
        medInfo.generic_name || openFda?.mechanism_of_action
          ? `${medInfo.generic_name ? `Active Ingredient: ${medInfo.generic_name}. ` : ''}${openFda?.product_type ? `Type: ${openFda.product_type}. ` : ''}${openFda?.mechanism_of_action ?? ''}`
          : 'Not verified. Check the official package insert or ask your pharmacist.',
    },
    {
      key: 'B',
      title: lang === 'te' ? 'B. మందు ఉపయోగాలు' : 'B. Medicine Uses',
      body: openFda?.common_uses ?? 'Not verified. Please consult your doctor or pharmacist.',
    },
    {
      key: 'C',
      title: lang === 'te' ? 'C. ఎప్పుడు & ఎలా తీసుకోవాలి?' : 'C. When and How to Take It',
      body:
        openFda?.dosage_and_administration ??
        'Not verified. Follow your doctor’s prescription or the official package insert. Do not assume a morning or night schedule.',
    },
    {
      key: 'D',
      title: lang === 'te' ? 'D. మోతాదు (డోసేజ్) సమాచారం' : 'D. Dosage Information',
      body:
        'Never self-calculate a personalized or child’s dose from a photo. Always follow your licensed doctor’s prescription or pharmacist’s guidance.',
    },
    {
      key: 'E',
      title: lang === 'te' ? 'E. దుష్ప్రభావాలు (Side Effects)' : 'E. Side Effects',
      body: openFda?.adverse_reactions ?? 'Not verified.',
    },
    {
      key: 'F',
      title: lang === 'te' ? 'F. జాగ్రత్తలు & హెచ్చరికలు' : 'F. Precautions & Interactions',
      body:
        [openFda?.safety_warnings, openFda?.pregnancy_or_breast_feeding, openFda?.drug_interactions]
          .filter(Boolean)
          .join(' ') || 'Not verified.',
    },
    {
      key: 'G',
      title: lang === 'te' ? 'G. నిల్వ & గడువు (Storage & Expiry)' : 'G. Storage and Expiry',
      body:
        openFda?.storage_and_handling ??
        `Expiry read from package: ${medInfo.expiry_date || 'Not readable'}. Store away from heat, sunlight, and moisture as printed on the original pack.`,
    },
  ];

  const shell = (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17324D] tracking-tight">
            {view === 'scan' ? 'Scan Any Medicine' : view === 'result' ? 'Medicine Scan Result' : 'Scan History'}
          </h1>
          <p className="text-sm text-slate-600">
            {view === 'scan'
              ? 'Discover what your medicine is used for with AI-powered medicine recognition.'
              : view === 'result'
              ? 'Grounded in official FDA / DailyMed drug labels — never invents medical claims.'
              : 'Your private medicine scan history saved locally or in Supabase.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-lg px-3 py-1.5 ${lang === 'en' ? 'bg-[#1259C3] text-white' : 'text-slate-600'}`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('te')}
              className={`rounded-lg px-3 py-1.5 ${lang === 'te' ? 'bg-[#1259C3] text-white' : 'text-slate-600'}`}
            >
              తెలుగు
            </button>
          </div>
          {view !== 'history' ? (
            <button type="button" onClick={() => setView('history')} className="hb-btn-secondary py-2 text-xs">
              <History className="h-4 w-4" /> History ({history.length})
            </button>
          ) : (
            <button type="button" onClick={() => setView('scan')} className="hb-btn-primary py-2 text-xs">
              <Camera className="h-4 w-4" /> New Scan
            </button>
          )}
        </div>
      </div>

      {/* VIEW 1: GOOGLE LENS-STYLE SCANNER */}
      {view === 'scan' && (
        <div className="max-w-3xl mx-auto space-y-5">
          {cameraError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Lens Viewfinder / Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) processSelectedFile(file);
            }}
            className={`relative aspect-[4/3] w-full overflow-hidden rounded-3xl border-2 transition flex items-center justify-center shadow-elevated ${
              dragActive
                ? 'border-[#1259C3] bg-[#EAF3FF]'
                : cameraActive || capturedImage
                ? 'border-[#1259C3]/40 bg-[#0F2438]'
                : 'border-dashed border-slate-300 bg-white'
            }`}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && capturedImage && (
              <img
                src={capturedImage}
                alt="Medicine preview"
                style={{ transform: `rotate(${rotation}deg)` }}
                className="h-full w-full object-contain transition-transform duration-200"
              />
            )}
            {!cameraActive && !capturedImage && (
              <div className="text-center px-6">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#1259C3]">
                  <ScanLine className="h-8 w-8" />
                </div>
                <p className="text-base font-bold text-[#17324D]">Drag &amp; drop a medicine photo here</p>
                <p className="text-xs text-slate-500 mt-1">Supports JPG, PNG, and WEBP (strips, bottles, boxes)</p>
              </div>
            )}

            {/* Animated Google Lens Scan Line */}
            {(cameraActive || scanning) && (
              <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-[#4E94F7]/90">
                <motion.div
                  initial={{ top: '4%' }}
                  animate={{ top: ['4%', '92%', '4%'] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute left-2 right-2 h-0.5 bg-gradient-to-r from-transparent via-[#7FB2FF] to-transparent shadow-[0_0_14px_#2878E5]"
                />
              </div>
            )}

            {scanning && (
              <div className="absolute inset-x-6 bottom-5 rounded-xl bg-[#0F2438]/90 px-4 py-2.5 text-center text-xs font-semibold text-white">
                {scanStep || 'Analyzing medicine photo…'}
              </div>
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />

          {/* Camera / Upload Action Controls */}
          <div className="grid gap-3 sm:grid-cols-2">
            {!cameraActive ? (
              <button type="button" onClick={() => startCamera()} className="hb-btn-primary py-3.5 text-base">
                <Camera className="h-5 w-5" /> Open Camera
              </button>
            ) : (
              <button type="button" onClick={capturePhoto} className="hb-btn-primary py-3.5 text-base">
                <ScanLine className="h-5 w-5" /> Capture Photo
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hb-btn-secondary py-3.5 text-base"
            >
              <Upload className="h-5 w-5 text-[#1259C3]" /> Upload Medicine Photo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) processSelectedFile(f);
              }}
              className="hidden"
            />
          </div>

          {/* Secondary Camera Tools */}
          {(cameraActive || capturedImage) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {cameraActive && (
                <>
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode === 'environment' ? 'user' : 'environment')}
                    className="hb-btn-secondary py-2 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Switch Camera
                  </button>
                  <button type="button" onClick={toggleTorch} className="hb-btn-secondary py-2 text-xs">
                    {torchOn ? <ZapOff className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
                    {torchOn ? 'Flash Off' : 'Flash On'}
                  </button>
                  <button type="button" onClick={stopCamera} className="hb-btn-secondary py-2 text-xs">
                    <CameraOff className="h-3.5 w-3.5" /> Close Camera
                  </button>
                </>
              )}
              {capturedImage && !cameraActive && (
                <>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="hb-btn-secondary py-2 text-xs"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Rotate Image
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturedImage(null);
                      setRotation(0);
                    }}
                    className="hb-btn-secondary py-2 text-xs"
                  >
                    Retake Photo
                  </button>
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => runMedicineIdentification()}
                    className="hb-btn-primary py-2.5 px-6 text-sm"
                  >
                    <Sparkles className="h-4 w-4" /> Identify Medicine
                  </button>
                </>
              )}
            </div>
          )}

          {/* Direct Search Option */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runMedicineIdentification(medInfo.medicine_name);
            }}
            className="hb-card p-4 flex flex-col sm:flex-row gap-2 items-center"
          >
            <Search className="h-4 w-4 text-slate-400 hidden sm:block ml-2" />
            <input
              value={medInfo.medicine_name}
              onChange={(e) => setMedInfo((p) => ({ ...p, medicine_name: e.target.value }))}
              placeholder="Or type a medicine name (e.g. Paracetamol, Ibuprofen, Cetirizine)…"
              className="hb-input flex-1 border-0 focus:ring-0"
            />
            <button
              type="submit"
              disabled={scanning || medInfo.medicine_name.trim().length < 3}
              className="hb-btn-navy py-2.5 px-5 text-xs whitespace-nowrap"
            >
              Look Up Medicine
            </button>
          </form>
        </div>
      )}

      {/* VIEW 2: GOOGLE LENS RESULT PAGE + AI ASSISTANT */}
      {view === 'result' && (
        <div className="space-y-6">
          <button type="button" onClick={() => setView('scan')} className="hb-btn-secondary py-2 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Scan Another Medicine
          </button>

          {/* Top Identity Card */}
          <div className="hb-card p-6 grid gap-6 md:grid-cols-12 items-center">
            <div className="md:col-span-4">
              {capturedImage ? (
                <img
                  src={capturedImage}
                  alt={medInfo.medicine_name || 'Scanned medicine'}
                  style={{ transform: `rotate(${rotation}deg)` }}
                  className="h-48 w-full rounded-2xl object-contain bg-slate-100 border border-slate-200"
                />
              ) : (
                <div className="h-48 w-full rounded-2xl bg-[#EAF3FF] flex items-center justify-center text-[#1259C3]">
                  <ImageIcon className="h-12 w-12" />
                </div>
              )}
            </div>
            <div className="md:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {identified ? (
                  <Badge variant="green">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verified Official Label Match
                  </Badge>
                ) : (
                  <Badge variant="amber">Medicine Not Confidently Identified</Badge>
                )}
                {openFda?.source_url && (
                  <a
                    href={openFda.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1259C3] hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> {openFda.source_name} ({openFda.accessed_at})
                  </a>
                )}
              </div>

              {!identified && (
                <p className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                  Medicine could not be identified confidently. Please upload a clearer image or confirm the exact name below.
                </p>
              )}

              <h2 className="text-2xl font-extrabold text-[#17324D]">
                {medInfo.medicine_name || 'Unidentified Medicine'}
              </h2>
              <div className="grid gap-2 sm:grid-cols-2 text-xs text-slate-600">
                <p><strong>Generic / Active:</strong> {medInfo.generic_name || 'Not verified'}</p>
                <p><strong>Strength:</strong> {medInfo.strength || 'Not verified'}</p>
                <p><strong>Manufacturer:</strong> {medInfo.manufacturer || 'Not verified'}</p>
                <p><strong>Form:</strong> {medInfo.dosage_form || 'Not verified'}</p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storeImageConsent}
                    onChange={(e) => setStoreImageConsent(e.target.checked)}
                    className="accent-[#1259C3]"
                  />
                  Consent to save photo
                </label>
                <button type="button" onClick={saveToHistory} className="hb-btn-primary py-2 text-xs">
                  <BookmarkPlus className="h-4 w-4" /> Save to Scan History
                </button>
              </div>
            </div>
          </div>

          {/* Expandable Cards A–G */}
          <div className="grid gap-3">
            {cards.map((c) => {
              const isOpen = Boolean(openCards[c.key]);
              return (
                <div key={c.key} className="hb-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleCard(c.key)}
                    className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-[#EAF3FF]/50 transition"
                  >
                    <span className="text-sm font-extrabold text-[#17324D]">{c.title}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-[#1259C3]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 px-5 py-4 text-sm text-slate-700 leading-relaxed">
                      {c.body}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ChatGPT-Style Medicine AI Assistant */}
          <div className="hb-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1259C3] text-white">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#17324D]">
                    Ask AI About {medInfo.medicine_name || 'This Medicine'}
                  </h3>
                  <p className="text-xs text-slate-500">Answers grounded in verified sources • Never prescribes or changes dose</p>
                </div>
              </div>
              <Badge variant={isSupabaseConfigured ? 'green' : 'amber'}>
                {isSupabaseConfigured ? 'Gemini Connected' : 'Local Verified-Label Mode'}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => askMedicineAi(q)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#17324D] hover:border-[#1259C3] hover:bg-[#EAF3FF] transition"
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto rounded-2xl bg-[#F6F8FB] p-4 border border-slate-200">
              {chatMessages.map((m) => (
                <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#1259C3] text-white rounded-br-sm'
                        : 'bg-white border border-slate-200 text-[#17324D] rounded-bl-sm'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {chatLoading && <p className="text-xs text-slate-500">Thinking safely…</p>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askMedicineAi(chatInput);
              }}
              className="flex gap-2"
            >
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a follow-up question about this medicine…"
                className="hb-input flex-1"
              />
              <button type="submit" disabled={chatLoading || !chatInput.trim()} className="hb-btn-primary px-5">
                <Send className="h-4 w-4" /> Ask
              </button>
            </form>

            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1259C3]" />
              Your doctor’s prescription always takes priority. Never change a prescribed dose without medical advice.
            </p>
          </div>
        </div>
      )}

      {/* VIEW 3: SCAN HISTORY */}
      {view === 'history' && (
        history.length === 0 ? (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="No saved medicine scans yet"
            description="Scan or look up a medicine and click Save to Scan History to view it here."
            action={
              <button type="button" onClick={() => setView('scan')} className="hb-btn-primary">
                <Camera className="h-4 w-4" /> Start New Scan
              </button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {history.map((item) => (
              <div key={item.id} className="hb-card p-5 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#17324D]">{item.medicine_name}</h3>
                    <p className="text-xs font-semibold text-[#1259C3]">{item.active_ingredient || 'Generic not verified'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteHistoryItem(item.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete scan"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  {item.strength ? `Strength: ${item.strength} • ` : ''}Scanned {formatDate(item.scanned_at)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMedInfo({
                      medicine_name: item.medicine_name,
                      brand_name: item.brand_name ?? '',
                      generic_name: item.active_ingredient ?? '',
                      strength: item.strength ?? '',
                      dosage_form: item.dosage_form ?? '',
                      manufacturer: item.manufacturer ?? '',
                      expiry_date: item.expiry_date ?? '',
                      batch_number: item.batch_number ?? '',
                    });
                    setCapturedImage(item.image_url ?? null);
                    runMedicineIdentification(item.medicine_name);
                  }}
                  className="hb-btn-secondary mt-2 py-2 text-xs w-full"
                >
                  Open Result
                </button>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );

  if (currentUser) {
    return (
      <DashboardLayout title="AI Smart Medicine Scanner" subtitle="Google Lens-style medicine recognition & verified info.">
        {shell}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{shell}</div>
    </PublicLayout>
  );
};
