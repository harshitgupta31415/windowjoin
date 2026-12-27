// Use public repository metadata only. The link stays usable without JavaScript.
(() => {
  const links = [...document.querySelectorAll("a[data-star-repo]")];
  const refreshMs = 5 * 60 * 1000;
  const formatter = new Intl.NumberFormat("en");
  let next = 0;

  async function update(link) {
    const repo = link.dataset.starRepo;
    const key = "github-stars:" + repo;
    const count = link.querySelector(".star-count");
    function show(n) {
      if (!Number.isSafeInteger(n) || n < 0) return;
      count.textContent = formatter.format(n);
      count.hidden = false;
      link.setAttribute("aria-label", "Star " + repo + " on GitHub, " + count.textContent + (n === 1 ? " star" : " stars"));
    }
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && Date.now() - saved.time < refreshMs && saved.time <= Date.now()
          && Number.isSafeInteger(saved.n) && saved.n >= 0) {
        show(saved.n);
        return;
      }
    } catch { /* Storage is optional. */ }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch("https://api.github.com/repos/" + repo, {
        credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal
      });
      if (!res.ok) return;
      const {stargazers_count: n} = await res.json();
      if (!Number.isSafeInteger(n) || n < 0) return;
      show(n);
      localStorage.setItem(key, JSON.stringify({time: Date.now(), n}));
    } catch { /* A network failure must never disable the repository link. */ }
    finally { clearTimeout(timer); }
  }

  function refresh() {
    if (document.hidden || Date.now() < next) return;
    next = Date.now() + refreshMs;
    links.forEach(update);
  }
  refresh();
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  setInterval(refresh, refreshMs);
})();
