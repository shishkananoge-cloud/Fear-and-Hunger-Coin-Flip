let OBR = null;
let isGmUser = false;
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

function playSingleSlot(videoId, sideFile) {
  const vid = document.getElementById(videoId);
  if (!vid) return;

  vid.pause();
  vid.muted = true;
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
  const a = Math.random() < 0.5 ? "Head" : "Tail";
  const b = isLucky ? (Math.random() < 0.5 ? "Head" : "Tail") : null;

  const secretBox = document.getElementById("gm-secret-check");
  const isSecret = isGmUser && secretBox && secretBox.checked;

  let user = "";
  if (OBR && OBR.isAvailable) {
    try {
      user = await OBR.player.getName();
      // Если бросок НЕ скрытый — показываем всем остальным игрокам в комнате
      if (!isSecret) {
        OBR.broadcast.sendMessage(SYNC_EVENT, { a, b, user, tabId: TAB_ID });
      }
    } catch (_) {}
  }

  runCombination(a, b, user, isSecret);
}

// Мгновенно применяем классы режима до загрузки SDK, чтобы не мелькали кнопки
const params = new URLSearchParams(window.location.search);
const initialSync = params.get("sync");
const initialTokenSide = params.get("tokenSide");

if (initialSync) {
  const setViewer = () => document.body.classList.add("viewer-mode");
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", setViewer) : setViewer();
}

if (initialTokenSide) {
  const setToken = () => document.body.classList.add("token-mode");
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", setToken) : setToken();
}

function bindControls() {
  const btnOne = document.getElementById("one-coin");
  const btnTwo = document.getElementById("two-coins");
  const secretBox = document.getElementById("gm-secret-check");

  if (btnOne) btnOne.onclick = () => handleRoll(false);
  if (btnTwo) btnTwo.onclick = () => handleRoll(true);

  // Сохраняем состояние галочки скрытого броска в локальной памяти браузера
  if (secretBox) {
    secretBox.checked = localStorage.getItem("fh_gm_secret") === "1";
    secretBox.onchange = () => {
      localStorage.setItem("fh_gm_secret", secretBox.checked ? "1" : "0");
    };
  }
}

document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", bindControls) : bindControls();

(async () => {
  try {
    const cdn = ["https://cdn", "jsdelivr", "net/npm/@owlbear-rodeo/sdk@2.3.0/+esm"].join(".");
    const mod = await import(cdn);
    OBR = mod.default;

    OBR.onReady(async () => {
      // Проверяем, является ли пользователь ГМом (администратором комнаты)
      const role = await OBR.player.getRole();
      isGmUser = role === "GM";

      const gmBox = document.getElementById("gm-controls");
      if (gmBox && isGmUser && !initialSync && !initialTokenSide) {
        gmBox.style.display = "block";
      }

      if (initialTokenSide) {
        const tokenUser = params.get("user") || "";
        document.body.classList.add("token-mode");
        runCombination(initialTokenSide, null, tokenUser, false);
        return;
      }

      if (initialSync) {
        try {
          const parsed = JSON.parse(decodeURIComponent(initialSync));
          document.body.classList.add("viewer-mode");
          runCombination(parsed.a, parsed.b, parsed.user, false);
        } catch (_) {}
      }

      OBR.broadcast.onMessage(SYNC_EVENT, (ev) => {
        if (ev.data.tabId === TAB_ID) return;
        if (document.body.classList.contains("viewer-mode")) {
          runCombination(ev.data.a, ev.data.b, ev.data.user, false);
        }
      });
    });
  } catch (_) {}
})();
