let OBR = null;
let isObrReady = false;
let isGmUser = false;
let myConnId = "";
let myPlayerName = "";

const META_KEY = "fh-coin-toss/last-roll";
const BROADCAST_KEY = "fh-coin-toss/broadcast";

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

function playSingleSlot(videoId, sideFile) {
  const vid = document.getElementById(videoId);
  if (!vid) return;

  vid.pause();
  vid.muted = true;
  vid.src = `assets/${sideFile}.webm`;
  vid.currentTime = 0;

  vid.play().catch((err) => {
    if (err && err.name === "AbortError") return;
    updateBanner(`Ошибка файла: assets/${sideFile}.webm`, false);
  });
}

function runCombination(a, b, user = "", isSecret = false) {
  const label = isSecret
    ? `Скрытый бросок (${user || "ГМ"})`
    : user
      ? `Бросает: ${user}`
      : "Бросок...";
  updateBanner(label, Boolean(user || isSecret));

  const audio = b ? soundLucky : soundSingle;
  audio.currentTime = 0;
  audio.play().catch(() => {});

  const slotB = document.getElementById("slot-b");
  if (b) {
    if (slotB) slotB.style.display = "flex";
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
  const ts = Date.now();
  const rollId = `${ts}-${Math.random().toString(36).slice(2, 9)}`;

  const secretBox = document.getElementById("gm-secret-check");
  const isSecret = Boolean(isGmUser && secretBox && secretBox.checked === true);

  let user = myPlayerName;

  // Мгновенно запускаем анимацию в своём окне
  runCombination(a, b, user, isSecret);

  if (OBR && isObrReady) {
    try {
      if (!user) {
        user = await OBR.player.getName();
        myPlayerName = user;
        updateBanner(isSecret ? `Скрытый бросок (${user || "ГМ"})` : `Бросает: ${user}`, true);
      }
      if (!myConnId) {
        myConnId = await OBR.player.getConnectionId();
      }

      if (!isSecret) {
        const payload = {
          rollId,
          a,
          b,
          user: user || (isGmUser ? "GM" : "Игрок"),
          connId: myConnId || "unknown",
          ts,
          secret: false
        };

        // 1. Мгновенная рассылка по broadcast
        await OBR.broadcast.sendMessage(BROADCAST_KEY, payload).catch(() => {});

        // 2. Дублирование в метаданные комнаты
        await OBR.room.setMetadata({ [META_KEY]: payload }).catch(() => {});
      }
    } catch (_) {}
  }
}

const initialSync = new URLSearchParams(window.location.search).get("sync");
if (initialSync) {
  document.documentElement.classList.add("viewer-mode");
  const setViewer = () => document.body.classList.add("viewer-mode");
  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", setViewer)
    : setViewer();
}

function bindControls() {
  const btnOne = document.getElementById("one-coin");
  const btnTwo = document.getElementById("two-coins");
  const secretBox = document.getElementById("gm-secret-check");

  if (btnOne) btnOne.onclick = () => handleRoll(false);
  if (btnTwo) btnTwo.onclick = () => handleRoll(true);

  if (secretBox) {
    secretBox.checked = localStorage.getItem("fh_gm_secret") === "1";
    secretBox.onchange = () => {
      localStorage.setItem("fh_gm_secret", secretBox.checked ? "1" : "0");
    };
  }
}

document.readyState === "loading"
  ? document.addEventListener("DOMContentLoaded", bindControls)
  : bindControls();

async function loadObrSdk() {
  const urls = [
    "./obr-sdk.js",
    ["https://cdn", "jsdelivr", "net/npm/@owlbear-rodeo/sdk@2.3.0/+esm"].join("."),
    ["https://esm", "sh/@owlbear-rodeo/sdk@2.3.0?bundle"].join(".")
  ];
  for (const url of urls) {
    try {
      const mod = await import(url);
      const sdk = mod && (mod.default || mod);
      if (sdk && typeof sdk.onReady === "function") return sdk;
    } catch (_) {}
  }
  return null;
}

(async () => {
  OBR = await loadObrSdk();
  if (!OBR) {
    updateBanner("Ошибка загрузки SDK", false);
    return;
  }

  OBR.onReady(async () => {
    isObrReady = true;
    const role = await OBR.player.getRole();
    isGmUser = role === "GM";
    myConnId = await OBR.player.getConnectionId();
    myPlayerName = await OBR.player.getName();

    const gmBox = document.getElementById("gm-controls");
    if (gmBox && isGmUser && !initialSync) {
      gmBox.style.display = "block";
    }

    if (initialSync) {
      try {
        const parsed = JSON.parse(decodeURIComponent(initialSync));
        document.body.classList.add("viewer-mode");
        runCombination(parsed.a, parsed.b, parsed.user, false);
      } catch (_) {}
    }
  });
})();
