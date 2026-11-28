"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Voice input through the browser's built-in speech recognition (Web Speech API).
 * No key and no server of ours is involved; the browser vendor's speech service does the
 * recognition. The microphone is used only while the user holds a session open with the button.
 */

export const SPEECH_LANGS = [
  { code: "en-US", label: "EN" },
  { code: "de-AT", label: "DE" },
  { code: "ru-RU", label: "RU" },
  { code: "uk-UA", label: "UK" },
] as const;
export type SpeechLang = (typeof SPEECH_LANGS)[number]["code"];

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const LANG_KEY = "as-voice-lang";

export type SpeechError = "denied" | "no-speech" | "failed" | null;

export function useSpeechInput(onText: (text: string, final: boolean) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<SpeechError>(null);
  const [lang, setLangState] = useState<SpeechLang>("en-US");
  const rec = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  // Feature detection and the saved language run after hydration (no server/client mismatch).
  useEffect(() => {
    const t = setTimeout(() => {
      setSupported(recognitionCtor() !== null);
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && SPEECH_LANGS.some((l) => l.code === saved)) setLangState(saved as SpeechLang);
    }, 0);
    return () => {
      clearTimeout(t);
      rec.current?.abort();
    };
  }, []);

  const setLang = useCallback((code: SpeechLang) => {
    setLangState(code);
    localStorage.setItem(LANG_KEY, code);
  }, []);

  const stop = useCallback(() => {
    rec.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor || rec.current) return;
    const r = new Ctor();
    r.lang = lang;
    r.continuous = false;
    r.interimResults = true;
    let finalText = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      onTextRef.current((finalText + interim).trim(), interim === "");
    };
    r.onerror = (e) => {
      setError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" ? "no-speech" : e.error === "aborted" ? null : "failed");
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
    };
    setError(null);
    rec.current = r;
    setListening(true);
    try {
      r.start();
    } catch {
      rec.current = null;
      setListening(false);
      setError("failed");
    }
  }, [lang]);

  return { supported, listening, error, lang, setLang, start, stop };
}
