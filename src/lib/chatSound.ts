export type ChatSoundKind = "dm" | "group" | "soft";

const STORAGE_KEY = "msbalfa_chat_sound_enabled";

let sharedCtx: AudioContext | null = null;
let unlockBound = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedCtx && sharedCtx.state !== "closed") return sharedCtx;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    sharedCtx = new AudioCtx();
    return sharedCtx;
  } catch {
    return null;
  }
}

export function ensureChatAudioUnlocked(): void {
  if (typeof window === "undefined" || unlockBound) return;
  unlockBound = true;

  const tryResume = () => {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === "suspended") {
        void ctx.resume().catch(() => undefined);
      }
    } catch {
      // Ignore browser autoplay restrictions
    }
  };

  window.addEventListener("pointerdown", tryResume, { passive: true });
  window.addEventListener("click", tryResume, { passive: true });
  window.addEventListener("keydown", tryResume, { passive: true });
  window.addEventListener("touchstart", tryResume, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      tryResume();
    }
  });
}

export function getChatSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true;
    return raw !== "false";
  } catch {
    return true;
  }
}

export function setChatSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = "sine",
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  const start = ctx.currentTime + startOffsetSec;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + durationSec + 0.025);
}

function playNow(ctx: AudioContext, kind: ChatSoundKind): void {
  if (kind === "dm") {
    // Warm, crisp two-note chime + subtle shimmer (C6 -> E6)
    scheduleTone(ctx, 1046.5, 0, 0.16, 0.24, "sine");
    scheduleTone(ctx, 1318.5, 0.09, 0.24, 0.28, "sine");
    scheduleTone(ctx, 2637.0, 0.09, 0.15, 0.06, "triangle");
    return;
  }

  if (kind === "group") {
    // Clear two-note alert chime (G5 -> B5)
    scheduleTone(ctx, 784.0, 0, 0.13, 0.18, "sine");
    scheduleTone(ctx, 987.8, 0.085, 0.18, 0.22, "sine");
    return;
  }

  // Gentle pop for messages arriving in the currently focused room
  scheduleTone(ctx, 880.0, 0, 0.095, 0.1, "sine");
}

export function playChatNotificationSound(kind: ChatSoundKind = "group"): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === "running") {
      playNow(ctx, kind);
      return;
    }

    if (ctx.state === "suspended") {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === "running") {
            playNow(ctx, kind);
          }
        })
        .catch(() => undefined);
    }
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function unlockAndPlayChatSound(kind: ChatSoundKind = "group"): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === "running") {
      playNow(ctx, kind);
      return;
    }

    void ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") {
          playNow(ctx, kind);
        }
      })
      .catch(() => undefined);
  } catch {
    // Ignore audio errors on restricted devices
  }
}
