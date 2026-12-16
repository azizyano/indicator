(() => {
  const s = document.currentScript;
  if (!s) return;
  const u = new URL("/widget", s.src);
  u.search = new URLSearchParams(s.dataset).toString();
  const f = document.createElement("iframe");
  f.src = u.href;
  f.title = "SwanClock AI";
  f.loading = "lazy";
  f.width = "100%";
  f.height = s.dataset.layout === "compact" ? "340" : "570";
  f.style.border = "0";
  s.after(f);
})();
