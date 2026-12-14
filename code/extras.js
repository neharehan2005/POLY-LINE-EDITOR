(() => {
  const btn = document.getElementById("btnShare");
  if (!btn || !window.Auth) return;

  btn.addEventListener("click", async () => {
    // editor-api.js ki dropdown mein saved drawing ki id hoti hai
    const id = document.getElementById("drawingList")?.value;
    if (!id) {
      updateStatus("Pehle drawing ko Save/Open karo, phir Share karo.", "red");
      return;
    }
    try {
      const res = await Auth.authFetch("/drawings/" + id + "/share", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Request failed (" + res.status + ")");

      const link = new URL("share.html?id=" + data.shareId, location.href).href;
      try {
        await navigator.clipboard.writeText(link);
        updateStatus("Share link copied: " + link, "green");
      } catch {
        window.prompt("Is link ko copy karo:", link);
      }
    } catch (err) {
      updateStatus(err.message, "red");
    }
  });
})();