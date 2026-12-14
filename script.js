let OBR = null;
const SYNC_EVENT = "coin-ab-sync";

// Если ваши файлы в папке assets имеют расширение .mp4, замените "webm" на "mp4"
const EXT = "webm";

function updateBanner(msg, showSigil = false) {
  const textEl = document.getElementById("banner-text");
  const sigilEl = document.getElementById("banner-sigil");
  if (textEl) textEl.textContent = msg;
  if (sigilEl) sigilEl.style.display = showSigil ? "inline-block" : "none";
}

function setViewerMode(isViewer) {
  const btnHolder = document.querySelector(".button-holder");
  if (btnHolder) btnHolder.style.display = isViewer ? "none" : "flex";
}

function playSingleSlot(videoId, side, withSound) {
  const vid = document.getElementById(videoId);
  if (!vid) return;

  vid.pause();
  vid.muted = !withSound;
  vid.src = `assets/${side}.${EXT}`;
  vid.currentTime = 0;

  vid.play().catch(() => {
    vid.muted = true;
    vid.play().catch(() => updateBanner(`Ошибка файла: assets/${side}.${EXT}`, false));
  });
}

function runCombination(a, b, user, isPopup = false) {
  if (isPopup) setViewerMode(true);
  updateBanner(user ? `Бросает: ${user}` : "Бросок...", Boolean(user || isPopup));

  const slotB = document.getElementById("slot-b");
  if (b) {
    if (slotB) slotB.style.display = "block";
    playSingleSlot("coin-a", a, true);
    playSingleSlot("coin-b", b, false);
  } else {
    if (slotB) slotB.style.display = "none";
    playSingleSlot("coin-a", a, true);
  }
}

async function handleRoll(isLucky) {
  const a = Math.random() < 0.5 ? "heads" : "tails";
  const b = isLucky ? (Math.random() < 0.5 ? "heads" : "tails") : null;

  let user = "";
  if (OBR && OBR.isAvailable) {
    try {
      user = await OBR.player.getName();
      const id = await OBR.player.getId();
      OBR.broadcast.sendMessage(SYNC_EVENT, { a, b, user, id });
    } catch (_) {}
  }

  runCombination(a, b, user, false);
}

const initialSync = new URLSearchParams(window.location.search).get("sync");
if (initialSync) {
  const hide = () => setViewerMode(true);
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", hide) : hide();
}

function bindButtons() {
  const btnOne = document.getElementById("one-coin");
  const btnTwo = document.getElementById("two-coins");
  if (btnOne) btnOne.onclick = () => handleRoll(false);
  if (btnTwo) btnTwo.onclick = () => handleRoll(true);
}

document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", bindButtons) : bindButtons();

(async () => {
  try {
    const sdkUrl = ["https://esm", "sh/@owlbear-rodeo/sdk@2.3.0"].join(".");
    const mod = await import(sdkUrl);
    OBR = mod.default;

    OBR.onReady(() => {
      if (initialSync) {
        try {
          const parsed = JSON.parse(decodeURIComponent(initialSync));
          runCombination(parsed.a, parsed.b, parsed.user, true);
        } catch (_) {}
      }

      OBR.broadcast.onMessage(SYNC_EVENT, (ev) => {
        const isViewerWindow = Boolean(new URLSearchParams(window.location.search).get("sync"));
        runCombination(ev.data.a, ev.data.b, ev.data.user, isViewerWindow);
      });
    });
  } catch (_) {}
})();



