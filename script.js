let OBR = null;
let isGmUser = false;
let myConnId = "";
let revertTimer = null;
const META_KEY = "fh-coin-toss/rolls";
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
  vid.removeAttribute("src");
  vid.load();
  vid.src = `assets/${sideFile}.webm`;
  vid.currentTime = 0;

  vid.play().catch(() => updateBanner(`Ошибка файла: assets/${sideFile}.webm`, false));
}

function runCombination(a, b, user = "", isSecret = false) {
  const label = isSecret ? `Скрытый бросок (${user || "ГМ"})` : (user ? `Бросает: ${user}` : "Бросок...");
  updateBanner(label, Boolean(user || isSecret));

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
  if (revertTimer) {
    clearTimeout(revertTimer);
    revertTimer = null;
    if (!initialSync) document.body.classList.remove("viewer-mode");
  }

  const a = Math.random() < 0.5 ? "Head" : "Tail";
  const b = isLucky ? (Math.random() < 0.5 ? "Head" : "Tail") : null;

  const secretBox = document.getElementById("gm-secret-check");
  const isSecret = Boolean(isGmUser && secretBox && secretBox.checked);

  let user = "";
  if (OBR && OBR.isAvailable) {
    try {
      user = await OBR.player.getName();
      if (!myConnId) myConnId = await OBR.player.getConnectionId();

      if (!isSecret && myConnId) {
        const payload = {
          a,
          b,
          user,
          connId: myConnId,
          ts: Date.now()
        };

        // 1. Отправляем через broadcast
        OBR.broadcast.sendMessage(BROADCAST_KEY, payload).catch(() => {});

        // 2. Дублируем в метаданные комнаты под уникальным ID подключения
        const meta = await OBR.room.getMetadata();
        const rolls = Object.assign({}, meta[META_KEY] || {});
        rolls[myConnId] = payload;
        await OBR.room.setMetadata({ [META_KEY]: rolls });
      }
    } catch (err) {
      console.error("Sync error:", err);
    }
  }

  runCombination(a, b, user, isSecret);
}

const initialSync = new URLSearchParams(window.location.search).get("sync");
if (initialSync) {
  const setViewer = () => document.body.classList.add("viewer-mode");
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", setViewer) : setViewer();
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

document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", bindControls) : bindControls();

async function loadObrSdk() {
  const urls = [
    ["https://esm", "sh/@owlbear-rodeo/sdk@2.3.0"].join("."),
    ["https://cdn", "jsdelivr", "net/npm/@owlbear-rodeo/sdk@2.3.0/+esm"].join(".")
  ];
  for (const url of urls) {
    try {
      const mod = await import(url);
      if (mod && mod.default) return mod.default;
    } catch (_) {}
  }
  return null;
}

(async () => {
  OBR = await loadObrSdk();
  if (!OBR) return;

  OBR.onReady(async () => {
    const role = await OBR.player.getRole();
    isGmUser = role === "GM";
    myConnId = await OBR.player.getConnectionId();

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

    let lastSeenTs = Date.now();
    const showIncoming = (r) => {
      if (!r || r.connId === myConnId || r.ts <= lastSeenTs) return;
      lastSeenTs = r.ts;
      document.body.classList.add("viewer-mode");
      runCombination(r.a, r.b, r.user, false);

      if (!initialSync) {
        if (revertTimer) clearTimeout(revertTimer);
        revertTimer = setTimeout(() => {
          document.body.classList.remove("viewer-mode");
        }, 5000);
      }
    };

    OBR.broadcast.onMessage(BROADCAST_KEY, (ev) => showIncoming(ev.data));

    OBR.room.onMetadataChange((meta) => {
      const rolls = meta[META_KEY] || {};
      let latest = null;
      for (const key in rolls) {
        const r = rolls[key];
        if (r && r.connId !== myConnId && r.ts > lastSeenTs) {
          if (!latest || r.ts > latest.ts) latest = r;
        }
      }
      if (latest) showIncoming(latest);
    });
  });
})();
