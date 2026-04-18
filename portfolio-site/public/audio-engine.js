// This file was localized and rebranded for Tedora Limited
// Original source: Slater.app - audio.js

window.Tedora = window.Tedora || {};
window.Tedora.modules = window.Tedora.modules || {};

(() => {
  // -----------------------------
  // HARD SINGLETON GUARD
  // -----------------------------
  if (window.__TEDORA_AUDIO_ENGINE_ACTIVE__) return;
  window.__TEDORA_AUDIO_ENGINE_ACTIVE__ = true;

  if (window.Tedora.modules.audio) return;

  /********** CONFIG **********/
  // Note: Sources pointing to raviklaassens.b-cdn.net have been removed to fix 403 errors.
  // Replace these with local Tedora assets when available.
  const CONFIG = {
    bgm: {
      src: "", // Disabled: RK_track.mp3
      volume: 0.24,
      loop: true
    },

    shred: {
      src: [], // Disabled: shred.wav
      volume: 0.14,
      hoverMinTime: 50,
      cooldown: 50,
      allowOverlap: true
    },

    paperwoosh: {
      src: [], // Disabled: paperwoosh.wav
      volume: 0.33,
      hoverMinTime: 50,
      cooldown: 50,
      allowOverlap: true
    },

    openclose: {
      src: [], // Disabled: openclose.wav
      volume: 0.36,
      cooldown: 80,
      allowOverlap: true
    },

    transition: {
      src: [], // Disabled: transition.mp3
      volume: 0.7,
      cooldown: 250,
      allowOverlap: false
    }
  };

  /********** STATE **********/
  let audioUnlocked = false;
  let isMuted = true;

  let lastUnlockAt = 0;
  const JUST_UNLOCKED_MS = 250;

  function emitState() {
    window.dispatchEvent(
      new CustomEvent("tedora:mutechange", {
        detail: { isMuted, audioUnlocked }
      })
    );
  }

  /********** BGM (NATIVE AUDIO) **********/
  const bgm = new Audio(CONFIG.bgm.src);
  bgm.preload = "none";
  bgm.loop = !!CONFIG.bgm.loop;
  bgm.volume = CONFIG.bgm.volume;
  bgm.muted = true;

  let bgmEverStarted = false;

  function bgmShouldBePlaying() {
    return audioUnlocked && !isMuted && CONFIG.bgm.src;
  }

  function playBGM({ fromStart = false } = {}) {
    if (!bgmShouldBePlaying()) return;
    if (!bgm.paused) return;

    if (fromStart) {
      try { bgm.currentTime = 0; } catch (e) {}
    } else {
      try {
        if (bgm.duration && (bgm.duration - bgm.currentTime) < 0.05) {
          bgm.currentTime = 0;
        }
      } catch (e) {}
    }

    bgm.muted = false;

    const p = bgm.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {});
    }

    bgmEverStarted = true;
  }

  function pauseBGM() {
    try { bgm.pause(); } catch (e) {}
    bgm.muted = true;
  }

  bgm.addEventListener("ended", () => {
    if (!bgmShouldBePlaying()) return;
    try { bgm.currentTime = 0; } catch (e) {}
    playBGM({ fromStart: false });
  });

  /********** HOWLER SFX **********/
  const sounds = {};
  const hoverTimers = new WeakMap();
  const lastPlayedPerElement = new WeakMap();
  const lastPlayedGlobal = new Map();

  function getSound(name) {
    if (!sounds[name]) {
      const cfg = CONFIG[name];
      if (!cfg || !cfg.src || cfg.src.length === 0) return null;

      sounds[name] = new Howl({
        src: cfg.src,
        volume: cfg.volume ?? 1,
        loop: cfg.loop ?? false,
        preload: true,
        html5: false
      });
    }
    return sounds[name];
  }

  function canPlayForElement(el, soundName, cfg, sound) {
    const now = Date.now();

    let map = lastPlayedPerElement.get(el);
    if (!map) {
      map = new Map();
      lastPlayedPerElement.set(el, map);
    }

    const last = map.get(soundName) || 0;
    if (now - last < (cfg.cooldown || 50)) return false;
    if (!cfg.allowOverlap && sound.playing()) return false;

    map.set(soundName, now);
    return true;
  }

  function canPlayGlobal(soundName, cfg, sound) {
    const now = Date.now();
    const last = lastPlayedGlobal.get(soundName) || 0;
    if (now - last < (cfg.cooldown || 50)) return false;
    if (!cfg.allowOverlap && sound.playing()) return false;
    lastPlayedGlobal.set(soundName, now);
    return true;
  }

  function playNamedSound(el, soundName) {
    if (!audioUnlocked || isMuted) return;
    if (!soundName) return;

    const cfg = CONFIG[soundName];
    const sound = getSound(soundName);
    if (!cfg || !sound) return;

    if (!canPlayForElement(el, soundName, cfg, sound)) return;
    sound.play();
  }

  function playSound(soundName) {
    if (!audioUnlocked || isMuted) return;
    if (!soundName) return;

    const cfg = CONFIG[soundName];
    const sound = getSound(soundName);
    if (!cfg || !sound) return;

    if (!canPlayGlobal(soundName, cfg, sound)) return;
    sound.play();
  }

  function playTransition() {
    playSound("transition");
  }

  /********** HOVER LOGIC **********/
  function startHoverTimer(el) {
    if (!audioUnlocked || isMuted) return;
    if (hoverTimers.has(el)) return;

    const soundName = el.getAttribute("data-sound-hover");
    if (!soundName) return;

    const cfg = CONFIG[soundName];
    if (!cfg) return;

    const timer = setTimeout(() => {
      playNamedSound(el, soundName);
      hoverTimers.delete(el);
    }, cfg.hoverMinTime ?? 0);

    hoverTimers.set(el, timer);
  }

  function clearHoverTimer(el) {
    const t = hoverTimers.get(el);
    if (t) clearTimeout(t);
    hoverTimers.delete(el);
  }

  function bindHoverElement(el) {
    if (!el || el._tedoraHoverBound) return;
    if (!el.hasAttribute("data-sound-hover")) return;

    el.addEventListener("pointerenter", () => startHoverTimer(el));
    el.addEventListener("pointerleave", () => clearHoverTimer(el));
    el._tedoraHoverBound = true;
  }

  /********** CLICK LOGIC **********/
  function bindClickElement(el) {
    if (!el || el._tedoraClickBound) return;
    if (!el.hasAttribute("data-sound-click")) return;

    el.addEventListener("click", () => {
      const soundName = el.getAttribute("data-sound-click");
      playNamedSound(el, soundName);
    });

    el._tedoraClickBound = true;
  }

  /********** MUTE BUTTON BIND **********/
  function bindMuteElement(el) {
    if (!el || el._tedoraMuteBound) return;
    if (el.getAttribute("data-sound") !== "mute") return;

    el.addEventListener("click", toggleMute);
    el._tedoraMuteBound = true;
  }

  /********** EXPORTED: bind targets inside a root **********/
  function bindSoundTargets(root = document) {
    root.querySelectorAll("[data-sound-hover]").forEach(bindHoverElement);
    root.querySelectorAll("[data-sound-click]").forEach(bindClickElement);
    root.querySelectorAll('[data-sound="mute"]').forEach(bindMuteElement);
  }

  function syncMuteUI(root = document) {
    const bars = root.querySelectorAll(
      "#equalizer #bar1, #equalizer #bar2, #equalizer #bar3, #equalizer #bar4"
    );

    bars.forEach((bar) => {
      bar.style.animationPlayState = isMuted ? "paused" : "running";
    });

    root.querySelectorAll("[data-btn-sound]").forEach((soundWrap) => {
      soundWrap.style.opacity = isMuted ? "0.4" : "1";
    });

    root.querySelectorAll('[data-sound="mute"]').forEach((el) => {
      el.classList.toggle("is-muted", isMuted);
    });
  }

  /********** AUDIO UNLOCK **********/
  function unlockAudio() {
    if (audioUnlocked) return;

    audioUnlocked = true;
    lastUnlockAt = performance.now();

    Howler.mute(true);
    pauseBGM();

    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("touchstart", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);

    syncMuteUI(document);
    emitState();
  }

  /********** MUTE LOGIC **********/
  function toggleMute() {
    const wasUnlocked = audioUnlocked;

    if (!audioUnlocked) {
      unlockAudio();
    }

    if (!wasUnlocked && audioUnlocked) {
      isMuted = false;
      Howler.mute(false);
      playBGM({ fromStart: !bgmEverStarted });
      syncMuteUI(document);
      emitState();
      return;
    }

    if (performance.now() - lastUnlockAt < JUST_UNLOCKED_MS) return;

    isMuted = !isMuted;

    Howler.mute(isMuted);

    if (isMuted) {
      pauseBGM();
    } else {
      playBGM({ fromStart: false });
    }

    syncMuteUI(document);
    emitState();
  }

  function setMuted(nextMuted) {
    const nm = !!nextMuted;

    if (!audioUnlocked) {
      unlockAudio();
    }

    if (isMuted === nm) return;

    isMuted = nm;
    Howler.mute(isMuted);

    if (isMuted) pauseBGM();
    else playBGM({ fromStart: !bgmEverStarted });

    syncMuteUI(document);
    emitState();
  }

  function getMuted() { return isMuted; }
  function isUnlocked() { return audioUnlocked; }

  /********** VISIBILITY **********/
  function handleVisibilityChange() {
    if (document.visibilityState !== "visible") return;
    if (!bgmShouldBePlaying()) return;

    if (bgm.paused) {
      playBGM({ fromStart: !bgmEverStarted });
    }
  }

  /********** INIT ONCE **********/
  function initOnce() {
    window.TEDORA_AUDIO = {
      toggleMute,
      getMuted,
      setMuted,
      isUnlocked,
      playSound,
      playTransition
    };

    getSound("shred");
    getSound("paperwoosh");
    getSound("openclose");
    getSound("transition");

    bindSoundTargets(document);
    syncMuteUI(document);
    emitState();

    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("touchstart", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initOnce);
  } else {
    initOnce();
  }

  /********** EXPORT MODULE **********/
  window.Tedora.modules.audio = {
    bindSoundTargets,
    syncMuteUI,
    toggleMute,
    setMuted,
    getMuted,
    isUnlocked,
    playSound,
    playTransition
  };
})();
