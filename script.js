let OBR = null;
const CHANNEL = "fh-coin-toss-sync";

// 1. Сначала регистрируем функции кнопок — они будут работать мгновенно в любом случае
window.normalCoin = async function() {
    const outcome = Math.random() < 0.5 ? "heads" : "tails";
    const videoPath = `assets/flip_${outcome}.mp4`;
    await triggerFlip(videoPath);
};

window.luckyCoin = async function() {
    const firstCoin = Math.random() < 0.5 ? "heads" : "tails";
    const secondCoin = Math.random() < 0.5 ? "heads" : "tails";
    const videoPath = `assets/flip_${firstCoin}_${secondCoin}.mp4`;
    await triggerFlip(videoPath);
};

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
        video.play().catch(() => {});
    }
}

// 2. Безопасно подключаем Owlbear Rodeo SDK в фоне
(async function initOBR() {
    try {
        const sdkUrl = ["https://cdn", "jsdelivr", "net/npm/@owlbear-rodeo/sdk/+esm"].join(".");
        const mod = await import(sdkUrl);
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
        console.warn("Не удалось загрузить OBR SDK:", err);
    }
})();
