let OBR = null;
const SYNC_EVENT = "coin-flip-room-sync";

function updateBanner(msg, showSigil = false) {
  const textEl = document.getElementById("banner-text");
  const sigilEl = document.getElementById("banner-sigil");

  if (textEl) textEl.textContent = msg;
  if (sigilEl) {
    sigilEl.style.display = showSigil ? "inline-block" : "none";
  }
}

function setViewerMode(isViewer) {
  const btnHolder = document.querySelector(".button-holder");
  if (btnHolder) {
    btnHolder.style.display = isViewer ? "none" : "flex";
  }
}

function runVideo(file, user, isPopup = false) {
  const vid = document.getElementById("flip_coin");
  if (!vid) return;

  if (isPopup) {
    setViewerMode(true);
  }

  updateBanner(user ? `Бросает: ${user}` : "Бросок...", Boolean(user || isPopup));

  vid.pause();
  vid.muted = false;
  vid.src = file;
  vid.currentTime = 0;

  vid.play().catch(() => {
    vid.muted = true;
    vid.play().catch(() => updateBanner(`Ошибка файла: ${file}`, false));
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
  runVideo(file, user, false);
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

const initialSync = new URLSearchParams(window.location.search).get("sync");
if (initialSync) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setViewerMode(true));
  } else {
    setViewerMode(true);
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
      if (initialSync) {
        try {
          const parsed = JSON.parse(decodeURIComponent(initialSync));
          runVideo(parsed.file, parsed.user, true);
        } catch (_) {}
      }

      OBR.broadcast.onMessage(SYNC_EVENT, (ev) => {
        const isViewerWindow = Boolean(new URLSearchParams(window.location.search).get("sync"));
        runVideo(ev.data.file, ev.data.user, isViewerWindow);
      });
    });
  } catch (_) {}
})();



