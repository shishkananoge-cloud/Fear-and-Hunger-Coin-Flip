let OBR = null;
const SYNC_EVENT = "coin-flip-room-sync";

function updateBanner(msg) {
  const el = document.getElementById("player-banner");
  if (el) el.textContent = msg;
}

function runVideo(file, user) {
  const vid = document.getElementById("flip_coin");
  if (!vid) return;

  updateBanner(user ? `Бросает: ${user}` : "Бросок...");

  vid.pause();
  vid.muted = false;
  vid.src = file;
  vid.currentTime = 0;

  vid.play().catch(() => {
    vid.muted = true;
    vid.play().catch(() => updateBanner(`Ошибка файла: ${file}`));
  });
}

async function handleToss(file) {
  let user = "";
  if (OBR && OBR.isAvailable) {
    try {
      user = await OBR.player.getName();
      const id = await OBR.player.getId();
      OBR.broadcast.sendMessage(SYNC_EVENT, { file, user, id });
    } catch (_) {}
  }
  runVideo(file, user);
}

function bindButtons() {
  const singleBtn = document.getElementById("one-coin");
  const doubleBtn = document.getElementById("two-coins");

  if (singleBtn) {
    singleBtn.onclick = () => {
      const side = Math.random() < 0.5 ? "heads" : "tails";
      handleToss(`assets/flip_${side}.mp4`);
    };
  }

  if (doubleBtn) {
    doubleBtn.onclick = () => {
      const s1 = Math.random() < 0.5 ? "heads" : "tails";
      const s2 = Math.random() < 0.5 ? "heads" : "tails";
      handleToss(`assets/flip_${s1}_${s2}.mp4`);
    };
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bindButtons);
} else {
  bindButtons();
}

(async () => {
  try {
    const sdkUrl = ["https://esm", "sh/@owlbear-rodeo/sdk@2.3.0"].join(".");
    const mod = await import(sdkUrl);
    OBR = mod.default;

    OBR.onReady(() => {
      const query = new URLSearchParams(window.location.search);
      const raw = query.get("sync");
      if (raw) {
        try {
          const parsed = JSON.parse(decodeURIComponent(raw));
          runVideo(parsed.file, parsed.user);
        } catch (_) {}
      }

      OBR.broadcast.onMessage(SYNC_EVENT, (ev) => {
        runVideo(ev.data.file, ev.data.user);
      });
    });
  } catch (_) {}
})();

