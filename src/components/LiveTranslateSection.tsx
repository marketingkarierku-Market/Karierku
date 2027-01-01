import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  computeRmsLevel,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
} from '../lib/pcmAudio';

interface LanguageOption {
  code: string;
  label: string;
}

const TARGET_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'Bahasa Inggris (English)' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'ja', label: 'Bahasa Jepang (日本語)' },
  { code: 'zh', label: 'Bahasa Mandarin (中文)' },
  { code: 'ko', label: 'Bahasa Korea (한국어)' },
  { code: 'ar', label: 'Bahasa Arab (العربية)' },
  { code: 'ms', label: 'Bahasa Melayu' },
  { code: 'fr', label: 'Bahasa Prancis (Français)' },
  { code: 'de', label: 'Bahasa Jerman (Deutsch)' },
  { code: 'es', label: 'Bahasa Spanyol (Español)' },
  { code: 'nl', label: 'Bahasa Belanda (Nederlands)' },
  { code: 'pt', label: 'Bahasa Portugis (Português)' },
  { code: 'hi', label: 'Bahasa Hindi (हिन्दी)' },
  { code: 'vi', label: 'Bahasa Vietnam (Tiếng Việt)' },
  { code: 'th', label: 'Bahasa Thailand (ไทย)' },
];

const VOICE_OPTIONS = [
  { value: '', label: 'Ikuti suara asli pembicara' },
  { value: 'Kore', label: 'Kore (Jernih & formal)' },
  { value: 'Zephyr', label: 'Zephyr (Hangat & tenang)' },
  { value: 'Puck', label: 'Puck (Dinamis & ramah)' },
  { value: 'Charon', label: 'Charon (Berat & tegas)' },
  { value: 'Fenrir', label: 'Fenrir (Kuat & lugas)' },
  { value: 'Aoede', label: 'Aoede (Halus & ekspresif)' },
] as const;

type SessionState = 'idle' | 'connecting' | 'live' | 'error';

interface ServerPayload {
  type?: string;
  audio?: string;
  inputTranscript?: string;
  outputTranscript?: string;
  interrupted?: boolean;
  message?: string;
}

export function LiveTranslateSection() {
  const [targetLanguage, setTargetLanguage] = useState('en');
  const [voice, setVoice] = useState('');
  const [isMutedOutput, setIsMutedOutput] = useState(false);
  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [inputTranscript, setInputTranscript] = useState('');
  const [outputTranscript, setOutputTranscript] = useState('');

  // Refs prevent stale closures inside Web Audio callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const isStreamingRef = useRef(false);
  const isMutedOutputRef = useRef(false);
  const lastLevelUpdateRef = useRef(0);

  useEffect(() => {
    isMutedOutputRef.current = isMutedOutput;
  }, [isMutedOutput]);

  const stopQueuedPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((node) => {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // node may already have ended
      }
    });
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  }, []);

  const cleanupSession = useCallback(() => {
    isStreamingRef.current = false;
    setMicLevel(0);

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    stopQueuedPlayback();

    if (wsRef.current) {
      const socket = wsRef.current;
      wsRef.current = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close(1000, 'User ended session');
      }
    }

    if (inputCtxRef.current) {
      const ctx = inputCtxRef.current;
      inputCtxRef.current = null;
      void ctx.close().catch(() => undefined);
    }

    if (outputCtxRef.current) {
      const ctx = outputCtxRef.current;
      outputCtxRef.current = null;
      void ctx.close().catch(() => undefined);
    }
  }, [stopQueuedPlayback]);

  useEffect(() => {
    return () => {
      cleanupSession();
    };
  }, [cleanupSession]);

  const schedulePcmPlayback = useCallback((base64Audio: string) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx || isMutedOutputRef.current) return;

    const floatSamples = pcm16Base64ToFloat32(base64Audio);
    if (floatSamples.length === 0) return;

    const audioBuffer = outCtx.createBuffer(1, floatSamples.length, 24000);
    audioBuffer.copyToChannel(floatSamples, 0);

    const source = outCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outCtx.destination);

    const startTime = Math.max(outCtx.currentTime + 0.02, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + audioBuffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const handleStart = async () => {
    setErrorMsg(null);
    setSessionState('connecting');
    cleanupSession();

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Browser ini tidak mendukung akses mikrofon untuk penerjemahan langsung.');
      setSessionState('error');
      return;
    }

    try {
      // Request microphone stream first so user permission prompt responds immediately
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      await Promise.all([
        inputCtx.state === 'suspended' ? inputCtx.resume() : Promise.resolve(),
        outputCtx.state === 'suspended' ? outputCtx.resume() : Promise.resolve(),
      ]);
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        targetLanguage,
        echoTargetLanguage: 'false',
      });
      if (voice) {
        params.set('voice', voice);
      }
      const wsUrl = `${protocol}//${window.location.host}/ws/live-translate?${params.toString()}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        // Wait for server "ready" message once upstream Gemini Live session is open
      };

      ws.onmessage = (event: MessageEvent) => {
        let msg: ServerPayload;
        try {
          msg = JSON.parse(String(event.data)) as ServerPayload;
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          isStreamingRef.current = true;
          setSessionState('live');
          return;
        }

        if (msg.type === 'error') {
          setErrorMsg(msg.message || 'Gagal menjalankan penerjemahan suara langsung.');
          cleanupSession();
          setSessionState('error');
          return;
        }

        if (msg.type === 'closed') {
          cleanupSession();
          setSessionState('idle');
          return;
        }

        if (msg.interrupted) {
          stopQueuedPlayback();
        }

        if (msg.inputTranscript) {
          setInputTranscript((prev) => `${prev}${prev ? ' ' : ''}${msg.inputTranscript?.trim()}`);
        }

        if (msg.outputTranscript) {
          setOutputTranscript((prev) => `${prev}${prev ? ' ' : ''}${msg.outputTranscript?.trim()}`);
        }

        if (msg.audio) {
          schedulePcmPlayback(msg.audio);
        }
      };

      ws.onerror = () => {
        setErrorMsg('Koneksi WebSocket penerjemah langsung terputus atau gagal dibuat.');
        cleanupSession();
        setSessionState('error');
      };

      ws.onclose = () => {
        if (isStreamingRef.current) {
          cleanupSession();
          setSessionState('idle');
        }
      };

      const sourceNode = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      sourceNode.connect(processor);
      processor.connect(inputCtx.destination);
      sourceNodeRef.current = sourceNode;
      processorRef.current = processor;

      processor.onaudioprocess = (audioEvent: AudioProcessingEvent) => {
        const samples = audioEvent.inputBuffer.getChannelData(0);

        const now = performance.now();
        if (now - lastLevelUpdateRef.current > 80) {
          lastLevelUpdateRef.current = now;
          setMicLevel(computeRmsLevel(samples));
        }

        const activeWs = wsRef.current;
        if (!isStreamingRef.current || !activeWs || activeWs.readyState !== WebSocket.OPEN) {
          return;
        }

        const base64 = float32ToPcm16Base64(samples);
        activeWs.send(JSON.stringify({ audio: base64 }));
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.name === 'NotAllowedError'
            ? 'Akses mikrofon ditolak. Izinkan penggunaan mikrofon di browser lalu coba lagi.'
            : err.message
          : 'Gagal memulai sesi penerjemahan langsung.';
      setErrorMsg(msg);
      cleanupSession();
      setSessionState('error');
    }
  };

  const handleStop = () => {
    cleanupSession();
    setSessionState('idle');
  };

  const handleClearTranscript = () => {
    setInputTranscript('');
    setOutputTranscript('');
  };

  const isActive = sessionState === 'live' || sessionState === 'connecting';
  const selectedLangLabel =
    TARGET_LANGUAGES.find((l) => l.code === targetLanguage)?.label ?? targetLanguage;

  return (
    <section id="live-translate" className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Explanation Column */}
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#083F70]">Dukungan Event Multibahasa</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Penerjemah suara langsung untuk seminar &amp; webinar global
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Fasilitasi sesi pembicara internasional atau peserta lintas negara dengan penerjemahan
              ucapan ke ucapan secara real-time berikut transkrip dwibahasa langsung.
            </p>

            <div className="mt-8 space-y-4 pt-6 border-t border-slate-200 text-sm">
              <div>
                <p className="font-semibold text-slate-900">1. Pilih bahasa &amp; karakter suara</p>
                <p className="mt-0.5 text-slate-600">
                  Tentukan bahasa tujuan untuk audiens Anda serta apakah suara mengikuti karakter
                  pembicara asli atau suara preset.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">2. Mulai sesi &amp; bicara natural</p>
                <p className="mt-0.5 text-slate-600">
                  Audio mikrofon dikirim pada format 16 kHz PCM dan keluaran terjemahan diputar
                  mulus pada 24 kHz tanpa jeda.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">3. Pantau transkrip sesi</p>
                <p className="mt-0.5 text-slate-600">
                  Ucapan sumber dan hasil terjemahan tercatat berdampingan agar moderator mudah
                  mencatat pertanyaan peserta.
                </p>
              </div>
            </div>
          </div>

          {/* Right Interactive Live Translate Console */}
          <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden">
            {/* Console Header */}
            <div className="px-6 py-4 bg-[#083F70] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">Studio Live Translate Karierku</h3>
                <p className="text-xs text-white/75">
                  Target: {selectedLangLabel}
                </p>
              </div>

              <div className="inline-flex items-center gap-2 text-xs font-medium">
                <span
                  className={`w-2 h-2 rounded-full ${
                    sessionState === 'live'
                      ? 'bg-[#F5A600]'
                      : sessionState === 'connecting'
                        ? 'bg-sky-300'
                        : sessionState === 'error'
                          ? 'bg-red-400'
                          : 'bg-white/40'
                  }`}
                />
                <span>
                  {sessionState === 'live'
                    ? 'Terhubung & Menerjemahkan'
                    : sessionState === 'connecting'
                      ? 'Menghubungkan...'
                      : sessionState === 'error'
                        ? 'Gangguan Koneksi'
                        : 'Siap Dimulai'}
                </span>
              </div>
            </div>

            {/* Settings & Primary Controls */}
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="lt-language"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Bahasa Terjemahan Tujuan
                  </label>
                  <select
                    id="lt-language"
                    disabled={isActive}
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70] disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    {TARGET_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="lt-voice"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Suara Output
                  </label>
                  <select
                    id="lt-voice"
                    disabled={isActive}
                    value={voice}
                    onChange={(e) => setVoice(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70] disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v.value || 'mirror'} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Action Bar & Mic Level Meter */}
              <div className="flex flex-wrap items-center gap-3">
                {!isActive ? (
                  <button
                    type="button"
                    onClick={() => void handleStart()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Mic className="w-4 h-4" />
                    Mulai Penerjemahan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <MicOff className="w-4 h-4" />
                    Hentikan Sesi
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsMutedOutput((prev) => !prev)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-pressed={isMutedOutput}
                >
                  {isMutedOutput ? (
                    <>
                      <VolumeX className="w-4 h-4 text-slate-500" />
                      Suara Dibisukan
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 text-[#083F70]" />
                      Audio Aktif
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleClearTranscript}
                  disabled={!inputTranscript && !outputTranscript}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0 ml-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Bersihkan Transkrip
                </button>
              </div>

              {/* Microphone Input Meter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Tingkat Sinyal Mikrofon</span>
                  <span className="font-mono tabular-nums">
                    {sessionState === 'live' ? `${Math.round(micLevel * 100)}%` : 'Tidak aktif'}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#F5A600] rounded-full transition-transform duration-75 origin-left"
                    style={{ width: `${sessionState === 'live' ? Math.max(2, micLevel * 100) : 0}%` }}
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {/* Live Transcripts Side-by-Side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="bg-white border border-slate-200 rounded-xl p-4 min-h-[170px] flex flex-col">
                  <p className="text-xs font-semibold text-slate-500 pb-2 border-b border-slate-100">
                    Ucapan Sumber (Deteksi Otomatis)
                  </p>
                  <p className="mt-3 text-sm text-slate-800 leading-relaxed flex-1 whitespace-pre-wrap">
                    {inputTranscript || (
                      <span className="text-slate-400">
                        Transkrip ucapan asli akan muncul di sini saat sesi berjalan.
                      </span>
                    )}
                  </p>
                </div>

                <div className="bg-white border border-[#083F70]/25 rounded-xl p-4 min-h-[170px] flex flex-col">
                  <p className="text-xs font-semibold text-[#083F70] pb-2 border-b border-slate-100">
                    Hasil Terjemahan ({selectedLangLabel})
                  </p>
                  <p className="mt-3 text-sm text-slate-900 leading-relaxed flex-1 whitespace-pre-wrap">
                    {outputTranscript || (
                      <span className="text-slate-400">
                        Teks terjemahan simultan akan tampil bersamaan dengan audio 24 kHz.
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
