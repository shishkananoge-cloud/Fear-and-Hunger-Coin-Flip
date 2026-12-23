let OBR = null;
let isGmUser = false;
let myConnId = "";
let myPlayerName = "";
const seenRolls = {};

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
    if (slotB) slotB.style.display = "block";
    playSingleSlot("coin-a", a);
    playSingleSlot("coin-b", b);
  } else {
    if (slotB) slotB.style.display = "none";
    playSingleSlot("coin-a", a);
  }
}

function handleIncomingRoll(roll) {
  if (!roll || !roll.connId || roll.connId === myConnId || roll.secret) return;
  const prevTs = seenRolls[roll.connId] || 0;
  if (roll.ts <= prevTs) return;
  seenRolls[roll.connId] = roll.ts;

  // Если у игрока вручную открыта вкладка расширения, обновляем и её
  if (!initialSync) {
    runCombination(roll.a, roll.b, roll.user, false);
  }
}

async function handleRoll(isLucky) {
  const a = Math.random() < 0.5 ? "Head" : "Tail";
  const b = isLucky ? (Math.random() < 0.5 ? "Head" : "Tail") : null;
  const ts = Date.now();

  const secretBox = document.getElementById("gm-secret-check");
  const isSecret = Boolean(isGmUser && secretBox && secretBox.checked === true);

  let user = myPlayerName;
  if (OBR && OBR.isAvailable) {
    try {
      if (!user) user = await OBR.player.getName();
      if (!myConnId) myConnId = await OBR.player.getConnectionId();

      // Если включён скрытый бросок ГМ — не отправляем ни в broadcast, ни в metadata
      if (!isSecret) {
        const payload = {
          a,
          b,
          user,
          connId: myConnId || Math.random().toString(36).slice(2),
          ts,
          secret: false
        };

        await OBR.broadcast.sendMessage(BROADCAST_KEY, payload);

        const meta = await OBR.room.getMetadata();
        const rolls = Object.assign({}, meta[META_KEY] || {});
        rolls[payload.connId] = payload;
        await OBR.room.setMetadata({ [META_KEY]: rolls });
      }
    } catch (_) {}
  }

  runCombination(a, b, user, isSecret);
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
    myPlayerName = await OBR.player.getName();

    const gmBox = document.getElementById("gm-controls");
    if (gmBox && isGmUser && !initialSync) {
      gmBox.style.display = "block";
    }

    const initMeta = await OBR.room.getMetadata();
    const initRolls = initMeta[META_KEY] || {};
    for (const id in initRolls) {
      if (initRolls[id] && initRolls[id].ts) {
        seenRolls[id] = initRolls[id].ts;
      }
    }

    if (initialSync) {
      try {
        const parsed = JSON.parse(decodeURIComponent(initialSync));
        if (parsed.connId && parsed.ts) {
          seenRolls[parsed.connId] = parsed.ts;
        }
        document.body.classList.add("viewer-mode");
        runCombination(parsed.a, parsed.b, parsed.user, false);
      } catch (_) {}
    }

    OBR.broadcast.onMessage(BROADCAST_KEY, (ev) => handleIncomingRoll(ev.data));

    OBR.room.onMetadataChange((meta) => {
      const rolls = meta[META_KEY] || {};
      for (const id in rolls) {
        handleIncomingRoll(rolls[id]);
      }
    });
  });
})();
