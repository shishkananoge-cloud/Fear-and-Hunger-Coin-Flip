let OBR = null;
const CHANNEL = "fh-coin-toss-sync";

function playCoinVideo(videoPath, playerName) {
    const video = document.getElementById("flip_coin");
    const source = document.getElementById("video_source");
    const banner = document.getElementById("player-banner");

    if (banner && playerName) {
        banner.textContent = `Бросает: ${playerName}`;
    }

    if (source && video) {
        source.src = videoPath + "?nocache=" + new Date().getTime();
        video.load();
        video.play().catch((err) => console.error("Ошибка запуска видео:", err));
    }
}

async function triggerFlip(videoPath) {
    let playerName = "";
    if (OBR && OBR.isAvailable) {
        try {
            playerName = await OBR.player.getName();
            const senderId = await OBR.player.getId();
            OBR.broadcast.sendMessage(CHANNEL, { videoPath, playerName, senderId });
        } catch (e) {
            console.warn("Ошибка отправки в OBR:", e);
        }
    }
    playCoinVideo(videoPath, playerName);
}

// Надёжно привязываем клики к кнопкам по ID
const btnNormal = document.getElementById("one-coin");
const btnLucky = document.getElementById("two-coins");

if (btnNormal) {
    btnNormal.addEventListener("click", () => {
        const outcome = Math.random() < 0.5 ? "heads" : "tails";
        triggerFlip(`assets/flip_${outcome}.mp4`);
    });
}

if (btnLucky) {
    btnLucky.addEventListener("click", () => {
        const firstCoin = Math.random() < 0.5 ? "heads" : "tails";
        const secondCoin = Math.random() < 0.5 ? "heads" : "tails";
        triggerFlip(`assets/flip_${firstCoin}_${secondCoin}.mp4`);
    });
}

// Безопасно подключаем Owlbear Rodeo SDK
(async function initOBR() {
    try {
        const host = "cdn.jsdelivr.net";
        const mod = await import(`https://${host}/npm/@owlbear-rodeo/sdk/+esm`);
        OBR = mod.default;

        OBR.onReady(() => {
            const params = new URLSearchParams(window.location.search);
            const syncData = params.get("sync");
            if (syncData) {
                try {
                    const { videoPath, playerName } = JSON.parse(decodeURIComponent(syncData));
                    playCoinVideo(videoPath, playerName);
                } catch (e) {}
            }

            OBR.broadcast.onMessage(CHANNEL, (event) => {
                const { videoPath, playerName } = event.data;
                playCoinVideo(videoPath, playerName);
            });
        });
    } catch (err) {
        console.warn("OBR SDK не загружен:", err);
    }
})();

