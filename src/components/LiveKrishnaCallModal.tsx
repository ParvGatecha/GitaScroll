// src/components/LiveKrishnaCallModal.tsx
// Real-time bidirectional voice call with Ask Krishna powered by Gemini 4 Live API (/api/live-krishna)
// Supports 9 Indian & English languages, mid-call language switching, 16kHz PCM mic capture,
// 24kHz gapless Web Audio playback with barge-in interruption, and live captions.

import React, { useEffect, useRef, useState } from 'react';
import {
  Globe,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import type { AppLanguage, AudioVoiceName, VerseData } from '../types/gita.ts';
import { AUDIO_VOICE_OPTIONS } from '../utils/audioScript.ts';
import { decodePcm16Chunk, TTS_SAMPLE_RATE } from '../utils/audioStream.ts';
import {
  buildLiveKrishnaSystemInstruction,
  downsampleFloat32,
  encodeFloat32ToPcm16,
  LIVE_CALL_LANGUAGES,
  type LiveCallLanguage,
} from '../utils/liveCallConfig.ts';
import { checkAskKrishnaTopicScope } from '../utils/topicGuard.ts';
import { stopRecitation } from '../lib/audio.ts';
import { authFetch } from '../lib/firebase.ts';

interface LiveKrishnaCallModalProps {
  open: boolean;
  appLanguage: AppLanguage;
  defaultVoice: AudioVoiceName;
  contextVerse: VerseData | null;
  onVoiceChange?: (voice: AudioVoiceName) => void;
  onOpenPaywall?: () => void;
  onClose: () => void;
}

interface TranscriptEntry {
  id: string;
  role: 'user' | 'krishna';
  text: string;
}

type CallStatus = 'setup' | 'connecting' | 'live' | 'ended';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const LiveKrishnaCallModal: React.FC<LiveKrishnaCallModalProps> = ({
  open,
  appLanguage,
  defaultVoice,
  contextVerse,
  onVoiceChange,
  onOpenPaywall,
  onClose,
}) => {
  const [selectedLang, setSelectedLang] = useState<LiveCallLanguage>(
    appLanguage === 'hi' ? 'hi' : 'en',
  );
  const [selectedVoice, setSelectedVoice] = useState<AudioVoiceName>(defaultVoice);
  const [status, setStatus] = useState<CallStatus>('setup');
  const [isMuted, setIsMuted] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [textDraft, setTextDraft] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const directSessionRef = useRef<{
    sendRealtimeInput: (params: { audio?: { data: string; mimeType: string }; text?: string }) => void;
    sendContextUpdate: (params: { systemInstruction: string }) => void;
    close: () => void;
  } | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextPlayTimeRef = useRef<number>(0);
  const carryByteRef = useRef<Uint8Array | null>(null);
  const mutedRef = useRef<boolean>(false);
  const speakingCountRef = useRef<number>(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  mutedRef.current = isMuted;

  useEffect(() => {
    setSelectedVoice(defaultVoice);
  }, [defaultVoice]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  useEffect(() => {
    if (status !== 'live') return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [status]);

  const stopOutputPlayback = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current = [];
    speakingCountRef.current = 0;
    carryByteRef.current = null;
    if (outputCtxRef.current) {
      nextPlayTimeRef.current = outputCtxRef.current.currentTime + 0.02;
    }
    setIsSpeaking(false);
  };

  const teardownCall = (nextStatus: CallStatus = 'setup') => {
    stopOutputPlayback();

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (directSessionRef.current) {
      const session = directSessionRef.current;
      directSessionRef.current = null;
      try {
        session.close();
      } catch {
        // ignore
      }
    }

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        ws.onclose = null;
        ws.onerror = null;
        ws.onmessage = null;
        ws.close();
      } catch {
        // ignore
      }
    }

    setMicLevel(0);
    setStatus(nextStatus);
  };

  // Tear down cleanly if modal closes or unmounts
  useEffect(() => {
    if (!open) {
      teardownCall('setup');
      setErrorMsg(null);
      setElapsedSec(0);
    }
    return () => {
      teardownCall('setup');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const appendTranscript = (role: 'user' | 'krishna', chunk: string) => {
    const cleaned = chunk;
    if (!cleaned) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text}${cleaned}` },
        ];
      }
      return [
        ...prev,
        { id: `${role}-${Date.now()}-${Math.random()}`, role, text: cleaned.trimStart() },
      ];
    });
  };

  const playIncomingPcm24k = (base64Pcm: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const rawBytes = base64ToBytes(base64Pcm);
    const { samples, nextCarry } = decodePcm16Chunk(rawBytes, carryByteRef.current);
    carryByteRef.current = nextCarry;
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(1, samples.length, TTS_SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, nextPlayTimeRef.current);
    src.start(startAt);
    nextPlayTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.push(src);
    speakingCountRef.current += 1;
    setIsSpeaking(true);

    src.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== src);
      speakingCountRef.current = Math.max(0, speakingCountRef.current - 1);
      if (speakingCountRef.current === 0) {
        setIsSpeaking(false);
      }
    };
  };

  const startCall = async () => {
    stopRecitation();
    setErrorMsg(null);
    setTranscripts([]);
    setElapsedSec(0);
    setIsMuted(false);
    mutedRef.current = false;
    setStatus('connecting');

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    // Create 24kHz playback context synchronously inside user gesture
    const outputCtx = new AudioCtx({ sampleRate: 24000 });
    outputCtxRef.current = outputCtx;
    nextPlayTimeRef.current = outputCtx.currentTime + 0.03;
    void outputCtx.resume();

    // Attempt microphone capture (gracefully degrades to voice-output + typed input if mic blocked)
    let stream: MediaStream | null = null;
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        mediaStreamRef.current = stream;
        setMicAvailable(true);
      } else {
        setMicAvailable(false);
      }
    } catch {
      setMicAvailable(false);
    }

    const attachMicStreaming = (
      sendAudio: (base64Pcm16: string) => void,
      isOpen: () => boolean,
    ) => {
      if (!stream) return;
      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (audioEvent) => {
        if (mutedRef.current || !isOpen()) {
          setMicLevel(0);
          return;
        }
        const rawChannel = audioEvent.inputBuffer.getChannelData(0);

        // Subtle visual energy indicator
        let sum = 0;
        for (let i = 0; i < rawChannel.length; i += 8) {
          sum += rawChannel[i] * rawChannel[i];
        }
        const rms = Math.sqrt(sum / Math.max(1, rawChannel.length / 8));
        setMicLevel(Math.min(1, rms * 6));

        const pcm16kFloat = downsampleFloat32(rawChannel, inputCtx.sampleRate, 16000);
        const pcmBytes = encodeFloat32ToPcm16(pcm16kFloat);
        sendAudio(bytesToBase64(pcmBytes));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    };

    const langMeta = LIVE_CALL_LANGUAGES.find((l) => l.id === selectedLang);
    const greetingPrompt = `Greet the caller warmly in ${langMeta?.label ?? 'English'} in one brief sentence (like "${langMeta?.greetingHint ?? 'Namaste'}") and invite them to share what is on their mind.`;

    // Prefer direct browser -> Gemini Live API using a short-lived ephemeral token minted
    // server-side (/api/live-krishna/token). Works natively on AWS Amplify Gen 3 Hosting
    // (where server WebSocket upgrades are unavailable) without exposing GEMINI_API_KEY.
    let directStarted = false;
    try {
      const tokenRes = await authFetch('/api/live-krishna/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: selectedLang,
          voice: selectedVoice,
          verse: contextVerse
            ? `${contextVerse.chapterNumber}:${contextVerse.verseNumber}`
            : undefined,
        }),
      });
      if (tokenRes.status === 403) {
        const errData = (await tokenRes.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(
          errData.error ||
            'Live Voice Call with Krishna is included in Sarathi Premium plans starting at ₹49/month.',
        );
        teardownCall('setup');
        onOpenPaywall?.();
        return;
      }
      if (tokenRes.ok) {
        const tokenData = (await tokenRes.json()) as {
          token?: string;
          model?: string;
        };
        if (tokenData.token) {
          const { GoogleGenAI, Modality } = await import('@google/genai');
          const liveAi = new GoogleGenAI({
            apiKey: tokenData.token,
            httpOptions: { apiVersion: 'v1alpha' },
          });
          const session = await liveAi.live.connect({
            model: tokenData.model || 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: selectedVoice },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
            },
            callbacks: {
              onmessage: (message) => {
                const content = message.serverContent;
                if (!content) return;
                if (content.inputTranscription?.text) {
                  appendTranscript('user', content.inputTranscription.text);
                }
                if (content.outputTranscription?.text) {
                  appendTranscript('krishna', content.outputTranscription.text);
                }
                if (content.interrupted) {
                  stopOutputPlayback();
                }
                for (const part of content.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    playIncomingPcm24k(part.inlineData.data);
                  }
                }
              },
              onerror: () => {
                setErrorMsg('Live voice session encountered an interruption. Please reconnect.');
                teardownCall('setup');
              },
              onclose: () => {
                if (directSessionRef.current === session) {
                  teardownCall('ended');
                }
              },
            },
          });

          directSessionRef.current = session;
          directStarted = true;
          setStatus('live');
          attachMicStreaming(
            (b64) => {
              directSessionRef.current?.sendRealtimeInput({
                audio: { data: b64, mimeType: 'audio/pcm;rate=16000' },
              });
            },
            () => Boolean(directSessionRef.current),
          );
          session.sendRealtimeInput({ text: greetingPrompt });
          return;
        }
      }
    } catch {
      if (directStarted) {
        setErrorMsg('Unable to connect Live Call right now. Please try again.');
        teardownCall('setup');
        return;
      }
      // Fall back to server WebSocket bridge if direct ephemeral token is unavailable
    }

    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const params = new URLSearchParams({
      lang: selectedLang,
      voice: selectedVoice,
    });
    if (contextVerse) {
      params.set('verse', `${contextVerse.chapterNumber}:${contextVerse.verseNumber}`);
    }

    const ws = new WebSocket(`${wsProto}//${window.location.host}/api/live-krishna?${params.toString()}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          ready?: boolean;
          audio?: string;
          inputTranscript?: string;
          outputTranscript?: string;
          interrupted?: boolean;
          error?: string;
          closed?: boolean;
        };

        if (msg.ready) {
          setStatus('live');
          attachMicStreaming(
            (b64) => {
              wsRef.current?.send(JSON.stringify({ audio: b64 }));
            },
            () => wsRef.current?.readyState === WebSocket.OPEN,
          );
          ws.send(JSON.stringify({ text: greetingPrompt }));
          return;
        }

        if (msg.audio) {
          playIncomingPcm24k(msg.audio);
        }
        if (msg.interrupted) {
          stopOutputPlayback();
        }
        if (msg.inputTranscript) {
          appendTranscript('user', msg.inputTranscript);
        }
        if (msg.outputTranscript) {
          appendTranscript('krishna', msg.outputTranscript);
        }
        if (msg.error) {
          setErrorMsg(msg.error);
          teardownCall('setup');
        }
        if (msg.closed) {
          teardownCall('ended');
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onerror = () => {
      setErrorMsg('Unable to connect Live Call right now. Please try again.');
      teardownCall('setup');
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        teardownCall('ended');
      }
    };
  };

  const handleMidCallLanguageChange = (nextLang: LiveCallLanguage) => {
    setSelectedLang(nextLang);
    if (status !== 'live') return;
    if (directSessionRef.current) {
      const nextInstruction = buildLiveKrishnaSystemInstruction({
        language: nextLang,
        verseContext: contextVerse ?? undefined,
      });
      directSessionRef.current.sendContextUpdate({ systemInstruction: nextInstruction });
      return;
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ updateLanguage: nextLang }));
    }
  };

  const handleSendTextInCall = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textDraft.trim();
    if (!trimmed) return;
    if (directSessionRef.current) {
      appendTranscript('user', trimmed);
      const scopeCheck = checkAskKrishnaTopicScope(
        trimmed,
        selectedLang === 'hi' ? 'hi' : 'en',
      );
      directSessionRef.current.sendRealtimeInput({
        text: scopeCheck.allowed
          ? trimmed
          : 'The caller asked an off-topic technical or general-assistant question (such as writing code or homework). Politely decline in 1–2 calm sentences in the active call language, explain that you only offer Bhagavad Gita wisdom and personal reflection, and invite a life or Gita question instead.',
      });
      setTextDraft('');
      return;
    }
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    appendTranscript('user', trimmed);
    wsRef.current.send(JSON.stringify({ text: trimmed }));
    setTextDraft('');
  };

  if (!open) return null;

  const activeLangMeta =
    LIVE_CALL_LANGUAGES.find((l) => l.id === selectedLang) ?? LIVE_CALL_LANGUAGES[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070E1C]/82 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Live Call with Ask Krishna"
      data-testid="live-call-modal"
    >
      <div className="w-full max-w-lg max-h-[92dvh] rounded-3xl bg-[#101B30] border border-[#D6AD69]/30 text-[#F9F5ED] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#D6AD69]/18 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-[#D6AD69]">
              LIVE VOICE SANCTUARY · REAL-TIME GUIDANCE
            </p>
            <h2 className="font-display text-lg sm:text-xl font-semibold truncate">
              Live Call with Ask Krishna
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              teardownCall('setup');
              onClose();
            }}
            aria-label="Close Live Call"
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[#D6AD69]/25 flex items-center justify-center text-[#D4CFC5] hover:text-[#F9F5ED] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-5">
          {contextVerse && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#162541] border border-[#D6AD69]/25 text-xs text-[#E7DFD1] flex items-center justify-between gap-2">
              <span>
                Reflecting on{' '}
                <strong className="text-[#D6AD69]">
                  Bhagavad Gita {contextVerse.chapterNumber}.{contextVerse.verseNumber}
                </strong>
              </span>
              <span className="text-[11px] text-[#9BA7BC]">{activeLangMeta.nativeLabel}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl p-3.5 bg-[#A65D43]/20 border border-[#A65D43]/50 text-xs sm:text-sm text-[#F9F5ED] leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          {status === 'setup' || status === 'ended' ? (
            <>
              {/* Language Selector Grid */}
              <div className="space-y-2">
                <label className="text-[11px] font-semibold tracking-[0.14em] text-[#D6AD69] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  CHOOSE CALL LANGUAGE
                </label>
                <div className="grid grid-cols-3 gap-2" data-testid="live-call-language-grid">
                  {LIVE_CALL_LANGUAGES.map((lang) => {
                    const active = selectedLang === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => setSelectedLang(lang.id)}
                        aria-pressed={active}
                        className={`px-2.5 py-2.5 rounded-2xl border text-left transition-colors ${
                          active
                            ? 'border-[#D6AD69] bg-[#D6AD69]/18 text-[#F9F5ED]'
                            : 'border-[#D6AD69]/18 bg-[#0B1426]/65 text-[#D4CFC5] hover:border-[#D6AD69]/45'
                        }`}
                      >
                        <p className="text-xs font-semibold leading-tight truncate">
                          {lang.nativeLabel}
                        </p>
                        <p className="text-[10px] text-[#9BA7BC] truncate mt-0.5">{lang.label}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Voice Selector */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-[#9BA7BC]">
                  COMPANION VOICE
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {AUDIO_VOICE_OPTIONS.map((vOpt) => {
                    const active = selectedVoice === vOpt.id;
                    return (
                      <button
                        key={vOpt.id}
                        type="button"
                        onClick={() => {
                          setSelectedVoice(vOpt.id);
                          onVoiceChange?.(vOpt.id);
                        }}
                        aria-pressed={active}
                        className={`px-3 py-2 rounded-2xl border text-left transition-colors ${
                          active
                            ? 'border-[#D6AD69] bg-[#D6AD69]/15 text-[#F9F5ED]'
                            : 'border-[#D6AD69]/18 bg-[#0B1426]/65 text-[#D4CFC5] hover:border-[#D6AD69]/45'
                        }`}
                      >
                        <p className="text-xs font-semibold">{vOpt.label}</p>
                        <p className="text-[10px] text-[#9BA7BC]">{vOpt.tone}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-[11px] text-[#9BA7BC] leading-relaxed">
                Speak naturally with your microphone in{' '}
                <strong className="text-[#F9F5ED]">{activeLangMeta.label}</strong>. Ask Krishna is
                an AI reflection companion inspired by the Bhagavad Gita — you can interrupt or
                switch languages anytime during the call.
              </p>

              <button
                type="button"
                onClick={() => void startCall()}
                data-testid="start-live-call-btn"
                className="w-full min-h-[50px] rounded-2xl bg-[#D6AD69] text-[#101B30] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#e5c182] transition-colors shadow-lg"
              >
                <Phone className="w-4 h-4" />
                {status === 'ended'
                  ? `Call Again in ${activeLangMeta.label}`
                  : `Start Live Call (${activeLangMeta.nativeLabel})`}
              </button>
            </>
          ) : (
            /* ACTIVE / CONNECTING CALL STAGE */
            <div className="space-y-4">
              {/* Central Audio Sanctuary Orb */}
              <div className="flex flex-col items-center justify-center py-4 space-y-3">
                <div className="relative flex items-center justify-center">
                  <div
                    className={`w-28 h-28 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                      isSpeaking
                        ? 'border-[#D6AD69] bg-[#D6AD69]/20 shadow-[0_0_40px_rgba(214,173,105,0.35)] scale-105'
                        : status === 'live'
                          ? 'border-[#D6AD69]/60 bg-[#1A2B48]'
                          : 'border-[#D6AD69]/30 bg-[#14223B]'
                    }`}
                    style={
                      !isSpeaking && micLevel > 0.05
                        ? { transform: `scale(${1 + micLevel * 0.08})` }
                        : undefined
                    }
                  >
                    {status === 'connecting' ? (
                      <Loader2 className="w-8 h-8 text-[#D6AD69] animate-spin" />
                    ) : isSpeaking ? (
                      <Volume2 className="w-9 h-9 text-[#D6AD69]" />
                    ) : isMuted || !micAvailable ? (
                      <MicOff className="w-8 h-8 text-[#9BA7BC]" />
                    ) : (
                      <Mic className="w-8 h-8 text-[#D6AD69]" />
                    )}
                  </div>
                </div>

                <div className="text-center space-y-0.5">
                  <p className="text-sm font-semibold text-[#F9F5ED]">
                    {status === 'connecting'
                      ? 'Connecting voice sanctuary...'
                      : isSpeaking
                        ? 'Ask Krishna is speaking...'
                        : !micAvailable
                          ? 'Microphone unavailable — type below to speak'
                          : isMuted
                            ? 'Microphone muted'
                            : `Listening in ${activeLangMeta.label}...`}
                  </p>
                  <p className="text-xs text-[#9BA7BC] tabular-nums">
                    {status === 'live'
                      ? `${formatDuration(elapsedSec)} · ${selectedVoice}`
                      : activeLangMeta.nativeLabel}
                  </p>
                </div>

                {/* Mid-Call Language Switcher */}
                {status === 'live' && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0B1426]/80 border border-[#D6AD69]/25">
                    <Globe className="w-3.5 h-3.5 text-[#D6AD69]" />
                    <select
                      aria-label="Switch live call language"
                      value={selectedLang}
                      onChange={(e) =>
                        handleMidCallLanguageChange(e.target.value as LiveCallLanguage)
                      }
                      className="bg-transparent text-xs font-medium text-[#F9F5ED] focus:outline-none cursor-pointer"
                    >
                      {LIVE_CALL_LANGUAGES.map((l) => (
                        <option key={l.id} value={l.id} className="bg-[#14223B] text-[#F9F5ED]">
                          {l.nativeLabel} ({l.label})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Live Transcript Captions */}
              <div className="rounded-2xl bg-[#0B1426]/75 border border-[#D6AD69]/18 p-3.5 h-40 overflow-y-auto space-y-2.5 text-xs">
                {transcripts.length === 0 ? (
                  <p className="text-[#9BA7BC] text-center py-10">
                    Live captions will appear here as you converse...
                  </p>
                ) : (
                  transcripts.map((t) => (
                    <div
                      key={t.id}
                      className={`flex flex-col ${
                        t.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <span className="text-[10px] text-[#9BA7BC] mb-0.5 px-1">
                        {t.role === 'user' ? 'You' : 'Ask Krishna'}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3 py-2 leading-relaxed ${
                          t.role === 'user'
                            ? 'bg-[#D6AD69] text-[#101B30] font-medium'
                            : 'bg-[#192944] text-[#F9F5ED]'
                        }`}
                      >
                        {t.text}
                      </div>
                    </div>
                  ))
                )}
                <div ref={transcriptEndRef} />
              </div>

              {/* Optional In-Call Text Input (handy if mic is muted/blocked) */}
              {status === 'live' && (
                <form onSubmit={handleSendTextInCall} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    placeholder={`Type a message in ${activeLangMeta.label}...`}
                    aria-label="Send message during live call"
                    className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#0B1426]/80 border border-[#D6AD69]/22 text-xs text-[#F9F5ED] placeholder:text-[#9BA7BC] focus:outline-none focus:border-[#D6AD69]"
                  />
                  <button
                    type="submit"
                    disabled={!textDraft.trim()}
                    aria-label="Send typed message to live call"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#D6AD69]/20 border border-[#D6AD69]/40 text-[#D6AD69] flex items-center justify-center disabled:opacity-40 hover:bg-[#D6AD69]/30 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}

              {/* Call Controls */}
              <div className="flex items-center justify-center gap-4 pt-1">
                <button
                  type="button"
                  disabled={!micAvailable || status !== 'live'}
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                  aria-pressed={isMuted}
                  className={`min-h-[48px] min-w-[48px] rounded-full border flex items-center justify-center transition-colors disabled:opacity-40 ${
                    isMuted
                      ? 'bg-[#263B59] border-[#D6AD69] text-[#D6AD69]'
                      : 'bg-[#162541] border-[#D6AD69]/30 text-[#F9F5ED] hover:border-[#D6AD69]'
                  }`}
                >
                  {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                <button
                  type="button"
                  onClick={() => teardownCall('ended')}
                  data-testid="end-live-call-btn"
                  aria-label="End live call"
                  className="min-h-[50px] px-6 rounded-full bg-[#B94A3E] text-[#F9F5ED] font-semibold text-sm flex items-center gap-2 hover:bg-[#cc5649] transition-colors shadow-lg"
                >
                  <PhoneOff className="w-4 h-4" />
                  End Call
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
