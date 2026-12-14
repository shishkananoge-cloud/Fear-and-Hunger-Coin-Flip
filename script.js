let OBR = null;
const SYNC_EVENT = "coin-ab-sync";
const TAB_ID = Math.random().toString(36).slice(2);

const soundSingle = new Audio("assets/flip_coin.mp3");
const soundLucky = new Audio("assets/flip_Lucky_coin.mp3");
soundSingle.preload = "auto";
soundLucky.preload = "auto";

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

function playSingleSlot(videoId, sideFile) {
  const vid = document.getElementById(videoId);
  if (!vid) return;

  vid.pause();
  vid.muted = true;
  vid.src = `assets/${sideFile}.webm`;
  vid.currentTime = 0;

  vid.play().catch(() => updateBanner(`Ошибка файла: assets/${sideFile}.webm`, false));
}

function runCombination(a, b, user, isPopup = false) {
  if (isPopup) setViewerMode(true);
  updateBanner(user ? `Бросает: ${user}` : "Бросок...", Boolean(user || isPopup));

  const audio = b ? soundLucky : soundSingle;
  audio.currentTime = 0;
  audio.play().catch(() => {});

  const slotB = document.getElementById("slot-b");
  if (b) {
    if (slotB) slotB.style.display = "block";
    playSingleSlot("coin-a", a);
    playSingleSlot("coin-b", b);
  } else {
    if (slotB) slotB.style.display = "none";
    playSingleSlot("coin-a", a);
  }
}

async function handleRoll(isLucky) {
  const a = Math.random() < 0.5 ? "Head" : "Tail";
  const b = isLucky ? (Math.random() < 0.5 ? "Head" : "Tail") : null;

  let user = "";
  if (OBR && OBR.isAvailable) {
    try {
      user = await OBR.player.getName();
      const id = await OBR.player.getId();
      OBR.broadcast.sendMessage(SYNC_EVENT, { a, b, user, id, tabId: TAB_ID });
    } catch (_) {}
  }

  runCombination(a, b, user, false);
}

const params = new URLSearchParams(window.location.search);
const initialSync = params.get("sync");
const initialTokenSide = params.get("tokenSide");

if (initialSync) {
  const hide = () => setViewerMode(true);
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", hide) : hide();
}

if (initialTokenSide) {
  const applyTokenMode = () => document.body.classList.add("token-mode");
  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", applyTokenMode)
    : applyTokenMode();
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
    const cdn = ["https://cdn", "jsdelivr", "net/npm/@owlbear-rodeo/sdk@2.3.0/+esm"].join(".");
    const mod = await import(cdn);
    OBR = mod.default;

    OBR.onReady(() => {
      if (initialTokenSide) {
        const tokenUser = params.get("user") || "";
        document.body.classList.add("token-mode");
        runCombination(initialTokenSide, null, tokenUser, true);
        return;
      }

      if (initialSync) {
        try {
          const parsed = JSON.parse(decodeURIComponent(initialSync));
          runCombination(parsed.a, parsed.b, parsed.user, true);
        } catch (_) {}
      }

      OBR.broadcast.onMessage(SYNC_EVENT, (ev) => {
        if (ev.data.tabId === TAB_ID) return;
        const isViewerWindow = Boolean(new URLSearchParams(window.location.search).get("sync"));
        runCombination(ev.data.a, ev.data.b, ev.data.user, isViewerWindow);
      });
    });
  } catch (_) {}
})();
