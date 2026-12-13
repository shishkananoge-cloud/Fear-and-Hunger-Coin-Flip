import OBR from "https://jsdelivr.net";

const CHANNEL = "fh-coin-toss-sync";

// Функция запуска нужного видео и отображения имени игрока
function playCoinVideo(videoPath, playerName) {
    const video = document.getElementById("flip_coin");
    const source = document.getElementById("video_source");
    const banner = document.getElementById("player-banner");

    if (banner && playerName) {
        banner.textContent = `Бросает: ${playerName}`;
    }

    source.src = videoPath + "?nocache=" + new Date().getTime();
    video.load();
    video.play().catch(() => {});
}

// Подключаемся к Owlbear Rodeo
OBR.onReady(() => {
    // 1. Если окно открылось автоматически после броска другого игрока — сразу крутим его монету
    const params = new URLSearchParams(window.location.search);
    const syncData = params.get("sync");
    if (syncData) {
        try {
            const { videoPath, playerName } = JSON.parse(decodeURIComponent(syncData));
            playCoinVideo(videoPath, playerName);
        } catch (e) {}
    }

    // 2. Если окно уже было открыто, обновляем монету при новом броске любого игрока
    OBR.broadcast.onMessage(CHANNEL, (event) => {
        const { videoPath, playerName } = event.data;
        playCoinVideo(videoPath, playerName);
    });
});

// Обычный бросок (1 монета)
window.normalCoin = async function() {
    const outcome = Math.random() < 0.5 ? "heads" : "tails";
    const videoPath = `assets/flip_${outcome}.mp4`;

    let playerName = "Игрок";
    let senderId = "";
    if (OBR.isAvailable) {
        playerName = await OBR.player.getName();
        senderId = await OBR.player.getId();
        OBR.broadcast.sendMessage(CHANNEL, { videoPath, playerName, senderId });
    }

    playCoinVideo(videoPath, playerName);
};

// Бросок удачи (Lucky Coin — 2 монеты)
window.luckyCoin = async function() {
    const firstCoin = Math.random() < 0.5 ? "heads" : "tails";
    const secondCoin = Math.random() < 0.5 ? "heads" : "tails";
    const videoPath = `assets/flip_${firstCoin}_${secondCoin}.mp4`;

    let playerName = "Игрок";
    let senderId = "";
    if (OBR.isAvailable) {
        playerName = await OBR.player.getName();
        senderId = await OBR.player.getId();
        OBR.broadcast.sendMessage(CHANNEL, { videoPath, playerName, senderId });
    }

    playCoinVideo(videoPath, playerName);
};
