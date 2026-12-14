(function () {
  "use strict";

  // Local Live Server par backend :5000 hai; deploy ke baad same server hota hai
  const useLocalBackend =
    location.protocol === "file:" ||
    (["localhost", "127.0.0.1"].includes(location.hostname) && location.port !== "5000");
  const API_BASE = useLocalBackend ? "http://localhost:5000/api" : "/api";

  const titleEl = document.getElementById("title");
  const msg = document.getElementById("message");
  const canvas = document.getElementById("viewCanvas");
  const ctx = canvas.getContext("2d");

  function showError(text) {
    titleEl.textContent = "Drawing not available";
    msg.textContent = text;
  }

  function render(drawing) {
    titleEl.textContent = drawing.title;
    document.title = drawing.title + " · Polyline Editor";

    const W = canvas.width, H = canvas.height, pad = 40;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const lines = (drawing.points || []).filter((l) => l.length > 0);
    if (lines.length === 0) { msg.textContent = "This drawing is empty."; return; }

    // Poori drawing ko canvas mein fit karne ke liye bounds nikalo
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    lines.forEach((l) => l.forEach((p) => {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }));
    const w = Math.max(maxX - minX, 1), h = Math.max(maxY - minY, 1);
    const scale = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h, 3);
    const offX = (W - w * scale) / 2 - minX * scale;
    const offY = (H - h * scale) / 2 - minY * scale;
    const tx = (p) => p.x * scale + offX;
    const ty = (p) => p.y * scale + offY;

    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    lines.forEach((line) => {
      ctx.beginPath();
      line.forEach((p, i) => (i === 0 ? ctx.moveTo(tx(p), ty(p)) : ctx.lineTo(tx(p), ty(p))));
      ctx.strokeStyle = drawing.color || "#333333";
      ctx.lineWidth = drawing.thickness || 2;
      ctx.stroke();

      line.forEach((p) => {
        ctx.beginPath();
        ctx.arc(tx(p), ty(p), drawing.pointRadius || 4, 0, Math.PI * 2);
        ctx.fillStyle = drawing.pointColor || "#000000";
        ctx.fill();
      });
    });
  }

  const id = new URLSearchParams(location.search).get("id");
  if (!id) { showError("Invalid share link."); return; }

  fetch(API_BASE + "/share/" + encodeURIComponent(id))
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not load this drawing.");
      return data;
    })
    .then((data) => render(data.drawing))
    .catch((err) => showError(err.message || "Cannot reach the server."));
})();