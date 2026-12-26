interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null;
}

export function startSpanishDictation(options: {
  onResult: (transcript: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}): (() => void) | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError?.('El dictado por voz no está disponible en este navegador.');
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = 'es-ES';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let combined = '';
    let isFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      combined += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    options.onResult(combined.trim(), isFinal);
  };

  recognition.onerror = (event) => {
    if (event.error === 'no-speech') {
      options.onError?.('No se detectó voz. Inténtalo de nuevo.');
    } else if (event.error === 'not-allowed') {
      options.onError?.('Permiso de micrófono denegado.');
    } else if (event.error !== 'aborted') {
      options.onError?.(`Error de dictado: ${event.error}`);
    }
  };

  recognition.onend = () => {
    options.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    options.onError?.('No se pudo iniciar el micrófono.');
    return null;
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}

/**
 * Divide un dictado con múltiples artículos separados por comas o "y"/"e".
 * Ej: "taladro, 2 destornilladores y cinta aislante" -> ["Taladro", "2 destornilladores", "Cinta aislante"]
 */
export function parseDictatedItems(transcript: string): string[] {
  const cleaned = transcript.trim();
  if (!cleaned) return [];
  return cleaned
    .split(/(?:,|\s+y\s+|\s+e\s+|;|\n)+/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
}
