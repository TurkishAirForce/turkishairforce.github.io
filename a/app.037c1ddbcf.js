/* SametVault — site kodu (framework yok) */
(() => {
"use strict";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const WA = "905541030807";
const NTFY_TOPIC = "sv-11a0f0e66d630cdf";
const waLink = t => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const HEART = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.3 5 6.8 5c2 0 3.5 1.1 4.2 2.3h2C13.7 6.1 15.2 5 17.2 5c3.5 0 5.6 3.4 4.3 6.7C19.5 16.4 12 21 12 21z"/></svg>';

/* ---------- açılış: sadece ilk ziyaret, atlanabilir ---------- */
const root = document.documentElement;
function endIntro() { root.classList.remove("intro"); try { localStorage.setItem("sv_intro", "1"); } catch {} }
if (root.classList.contains("intro")) {
  const t = setTimeout(endIntro, 1150);
  $("#intro .in-skip").addEventListener("click", () => { clearTimeout(t); endIntro(); });
}
try { localStorage.removeItem("sv_links"); } catch {}   // eski link sistemi tamamen kaldırıldı

/* ---------- küçük yardımcılar ---------- */
let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }
const scoreCls = s => s >= 85 ? "" : s >= 70 ? " mid" : " low";
const coverPic = (g, sizes, eager) =>
  `<picture><source type="image/avif" srcset="i/c/${g.id}.${g.ch}-240.avif 240w, i/c/${g.id}.${g.ch}-400.avif 400w" sizes="${sizes}">` +
  `<img src="i/c/${g.id}.${g.ch}-400.webp" alt="${esc(g.name)} kapak görseli" width="400" height="600" decoding="async" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}></picture>`;
const heroPic = (g, eager) =>
  `<picture><source type="image/avif" srcset="i/h/${g.id}.${g.hh}-800.avif 800w, i/h/${g.id}.${g.hh}-1600.avif 1600w" sizes="100vw">` +
  `<img src="i/h/${g.id}.${g.hh}-1600.webp" alt="" decoding="async" ${eager ? 'fetchpriority="high"' : ""}></picture>`;
const shotPic = (g, d, k, eager) =>
  `<picture><img srcset="i/s/${g.id}.${d.sh}-${k}-640.webp 640w, i/s/${g.id}.${d.sh}-${k}-1024.webp 1024w" sizes="(min-width:860px) 1100px, 100vw" src="i/s/${g.id}.${d.sh}-${k}-1024.webp" alt="${esc(g.name)} ekran görüntüsü ${k + 1}" decoding="async" ${eager ? "" : 'loading="lazy"'}></picture>`;

/* ---------- veri ---------- */
let G = [], byId = new Map(), GENRES = [], FEAT = [];
const details = new Map();
function loadDetail(g) {
  if (!details.has(g.id)) details.set(g.id, fetch(`d/g/${g.id}.${g.dh}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { details.delete(g.id); throw e; }));
  return details.get(g.id);
}
const genreText = g => g.gi.slice(0, 2).map(i => GENRES[i]).join(" · ");

/* ---------- durum ---------- */
let favs = new Set(store.get("sv_favs", []));
const state = { genre: -1, special: "", q: "", sort: "meta" };
let list = [], shown = 0;
const PAGE = 36;

fetch(SV.idx).then(r => r.json()).then(init).catch(() => {
  $("#heroDesc").textContent = "Oyun listesi yüklenemedi. Sayfayı yenilemeyi dene.";
});

function init(d) {
  GENRES = d.genres;
  G = d.g.map(a => ({ id: a[0], name: a[1], gi: a[2], year: a[3], meta: a[4], ch: a[5], dh: a[6], vid: !!(a[7] & 1), hh: a[8] }));
  byId = new Map(G.map(g => [g.id, g]));
  FEAT = d.feat.map(id => byId.get(id)).filter(g => g && g.hh);
  setupHero();
  renderChips();
  applyFilters();
  updateFavCount();
  // ?oyun=<id> ile gelindiyse o oyunu aç
  const pid = +new URLSearchParams(location.search).get("oyun");
  if (pid && byId.has(pid)) { history.replaceState({ oyun: pid }, "", `?oyun=${pid}`); openGame(byId.get(pid), false); }
}

/* ---------- menü ---------- */
{
  let ticking = false;
  addEventListener("scroll", () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { $("#nav").classList.toggle("solid", scrollY > 30); ticking = false; });
  }, { passive: true });
}
$("#brandHome").addEventListener("click", e => { e.preventDefault(); scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }); });

/* ---------- vitrin ---------- */
let heroIdx = 0, heroTimer = 0, heroPaused = false;
function setupHero() {
  if (!FEAT.length) return;
  $("#heroSlides").innerHTML = FEAT.map((g, i) => `<div class="slide${i === 0 ? " on" : ""}" data-i="${i}">${i === 0 ? heroPic(g, true) : ""}</div>`).join("");
  $("#heroDots").innerHTML = FEAT.map((g, i) => `<button type="button" role="tab" aria-selected="${i === 0}" aria-label="${esc(g.name)}"></button>`).join("");
  $$("#heroDots button").forEach((b, i) => b.addEventListener("click", () => showHero(i, true)));
  $("#heroPrev").addEventListener("click", () => showHero(heroIdx - 1, true));
  $("#heroNext").addEventListener("click", () => showHero(heroIdx + 1, true));
  const hero = $("#hero");
  hero.addEventListener("mouseenter", () => heroPaused = true);
  hero.addEventListener("mouseleave", () => heroPaused = false);
  hero.addEventListener("focusin", () => heroPaused = true);
  hero.addEventListener("focusout", () => heroPaused = false);
  $("#heroOpen").addEventListener("click", e => { e.preventDefault(); openGame(FEAT[heroIdx]); });
  $("#heroFav").addEventListener("click", () => { toggleFav(FEAT[heroIdx].id); syncHeroFav(); });
  showHero(0, false);
  if (!reduceMotion) heroTimer = setInterval(() => { if (!heroPaused && !document.hidden && !$("#detail").open) showHero(heroIdx + 1, false); }, 7000);
}
function ensureSlide(i) { const s = $(`.slide[data-i="${i}"]`); if (s && !s.firstChild) s.innerHTML = heroPic(FEAT[i], false); }
function showHero(i, user) {
  heroIdx = (i + FEAT.length) % FEAT.length;
  const g = FEAT[heroIdx];
  ensureSlide(heroIdx); ensureSlide((heroIdx + 1) % FEAT.length);   // sıradakini önceden hazırla
  $$(".slide").forEach((s, k) => s.classList.toggle("on", k === heroIdx));
  $$("#heroDots button").forEach((b, k) => b.setAttribute("aria-selected", String(k === heroIdx)));
  const body = $(".hero-body"); body.classList.remove("swap"); void body.offsetWidth; body.classList.add("swap");
  $("#heroTitle").textContent = g.name;
  $("#heroDesc").textContent = "";
  loadDetail(g).then(d => { if (FEAT[heroIdx] === g) $("#heroDesc").textContent = d.desc; }).catch(() => {});
  $("#heroMeta").innerHTML = (g.meta ? `<span class="pill score${scoreCls(g.meta)}">Metascore ${g.meta}</span>` : "") +
    g.gi.slice(0, 2).map(x => `<span class="pill">${esc(GENRES[x])}</span>`).join("") + (g.year ? `<span class="pill">${g.year}</span>` : "") + (g.vid ? `<span class="pill vid">▶ Video</span>` : "");
  $("#heroOpen").href = `?oyun=${g.id}`;
  syncHeroFav();
  if (user && heroTimer) heroPaused = true;   // kullanıcı seçtiyse otomatik geçişi beklet
}
function syncHeroFav() { const g = FEAT[heroIdx]; if (!g) return; const on = favs.has(g.id); const b = $("#heroFav"); b.textContent = on ? "♥ İstek listende" : "♡ İstek listesine ekle"; b.classList.toggle("on", on); }

/* ---------- filtreler ---------- */
function renderChips() {
  const counts = new Map(); G.forEach(g => g.gi.forEach(i => counts.set(i, (counts.get(i) || 0) + 1)));
  const vids = G.filter(g => g.vid).length;
  const chips = [
    `<button type="button" class="chip${state.genre < 0 && !state.special ? " on" : ""}" data-g="-1" aria-pressed="${state.genre < 0 && !state.special}">Tümü<small>${G.length}</small></button>`,
    `<button type="button" class="chip special${state.special === "video" ? " on" : ""}" data-s="video" aria-pressed="${state.special === "video"}">▶ Videolu Oyunlar<small>${vids}</small></button>`,
    `<button type="button" class="chip special${state.special === "fav" ? " on" : ""}" data-s="fav" aria-pressed="${state.special === "fav"}">♥ İstek listem<small>${favs.size}</small></button>`,
    ...[...counts].sort((a, b) => b[1] - a[1]).map(([i, c]) => `<button type="button" class="chip${state.genre === i ? " on" : ""}" data-g="${i}" aria-pressed="${state.genre === i}">${esc(GENRES[i])}<small>${c}</small></button>`)
  ];
  $("#chips").innerHTML = chips.join("");
}
$("#chips").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return;
  if (b.dataset.s) { state.special = state.special === b.dataset.s ? "" : b.dataset.s; }
  else { state.genre = +b.dataset.g; if (state.genre < 0) state.special = ""; }
  renderChips(); applyFilters();
  $("#favNav").classList.toggle("on", state.special === "fav");
});
$$(".sort").forEach(b => b.addEventListener("click", () => {
  state.sort = b.dataset.sort;
  $$(".sort").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
  applyFilters();
}));
{
  let qT;
  $("#q").addEventListener("input", e => {
    clearTimeout(qT);
    qT = setTimeout(() => {
      state.q = e.target.value.trim().toLocaleLowerCase("tr");
      applyFilters();
      if (state.q && $("#kutuphane").getBoundingClientRect().top > innerHeight * .6) $("#kutuphane").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    }, 200);
  });
}
$("#favNav").addEventListener("click", () => {
  state.special = state.special === "fav" ? "" : "fav";
  $("#favNav").classList.toggle("on", state.special === "fav");
  renderChips(); applyFilters();
  $("#kutuphane").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  toast(state.special === "fav" ? "İstek listen gösteriliyor" : "Tüm oyunlar gösteriliyor");
});
$("#randomBtn").addEventListener("click", () => { const l = list.length ? list : G; if (l.length) openGame(l[Math.random() * l.length | 0]); });

function applyFilters() {
  const q = state.q;
  list = G.filter(g =>
    (state.genre < 0 || g.gi.includes(state.genre)) &&
    (state.special !== "video" || g.vid) &&
    (state.special !== "fav" || favs.has(g.id)) &&
    (!q || g.name.toLocaleLowerCase("tr").includes(q)));
  const cmp = {
    meta: (a, b) => b.meta - a.meta || a.name.localeCompare(b.name, "tr"),
    new: (a, b) => b.year - a.year || b.meta - a.meta,
    name: (a, b) => a.name.localeCompare(b.name, "tr")
  }[state.sort];
  list.sort(cmp);
  $("#grid").innerHTML = ""; shown = 0;
  $("#empty").hidden = list.length > 0;
  $("#libCount").textContent = (q || state.genre >= 0 || state.special) ? `${list.length.toLocaleString("tr-TR")} sonuç` : `${G.length.toLocaleString("tr-TR")} oyun`;
  addMore();
}

/* ---------- ızgara ---------- */
const SIZES = "(max-width:539px) 46vw, (max-width:799px) 31vw, (max-width:1059px) 23vw, (max-width:1279px) 19vw, 210px";
function cardHtml(g, eager) {
  const on = favs.has(g.id);
  return `<li class="card"><a class="card-link" href="?oyun=${g.id}" data-id="${g.id}"><div class="c-img">` +
    (g.meta ? `<span class="c-score${scoreCls(g.meta)}" aria-label="Metascore ${g.meta}">${g.meta}</span>` : "") +
    (g.vid ? `<span class="c-vid">▶ Video</span>` : "") +
    coverPic(g, SIZES, eager) +
    `</div><h3 class="c-title">${esc(g.name)}</h3><p class="c-sub">${[g.year || "", esc(genreText(g))].filter(Boolean).join(" · ")}</p></a>` +
    `<button type="button" class="c-fav${on ? " on" : ""}" data-fav="${g.id}" aria-pressed="${on}" aria-label="İstek listesi: ${esc(g.name)}"><span>${HEART}</span></button></li>`;
}
function addMore() {
  const next = list.slice(shown, shown + PAGE);
  $("#grid").insertAdjacentHTML("beforeend", next.map((g, i) => cardHtml(g, shown === 0 && i < 4)).join(""));
  shown += next.length;
  $("#more").hidden = shown >= list.length;
}
$("#moreBtn").addEventListener("click", addMore);
new IntersectionObserver(es => { if (es[0].isIntersecting && shown < list.length) addMore(); }, { rootMargin: "600px" }).observe($("#more"));
// resim yüklenince iskeleti kaldır
const markLoaded = e => { if (e.target.tagName === "IMG") e.target.closest(".c-img")?.classList.add("ok"); };
$("#grid").addEventListener("load", markLoaded, true);
$("#grid").addEventListener("error", markLoaded, true);
$("#grid").addEventListener("click", e => {
  const fb = e.target.closest(".c-fav");
  if (fb) { toggleFav(+fb.dataset.fav); return; }
  const a = e.target.closest(".card-link");
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); openGame(byId.get(+a.dataset.id)); }
});

/* ---------- istek listesi + telefona bildirim (ntfy) ---------- */
function updateFavCount() { $("#favCount").textContent = favs.size; }
function toggleFav(id) {
  const g = byId.get(id); if (!g) return;
  const adding = !favs.has(id);
  adding ? favs.add(id) : favs.delete(id);
  store.set("sv_favs", [...favs]);
  updateFavCount();
  $$(`.c-fav[data-fav="${id}"]`).forEach(b => { b.classList.toggle("on", adding); b.setAttribute("aria-pressed", String(adding)); });
  if (cur && cur.id === id) syncWish();
  syncHeroFav();
  const favChip = $('.chip[data-s="fav"] small'); if (favChip) favChip.textContent = favs.size;
  if (state.special === "fav") applyFilters();
  if (adding) sendWish(g); else toast("İstek listesinden çıkarıldı");
}
function askName() {
  return new Promise(res => {
    const saved = store.get("sv_name", "");
    if (saved) return res(saved);
    const d = $("#nameDlg"), inp = $("#nameInp");
    d.returnValue = ""; inp.value = "";
    d.showModal();
    d.addEventListener("close", () => {
      const v = inp.value.trim().slice(0, 40);
      if (d.returnValue === "ok" && v) { store.set("sv_name", v); res(v); } else res("Bir arkadaş");
    }, { once: true });
  });
}
async function sendWish(g) {
  const who = await askName();
  const body = { topic: NTFY_TOPIC, title: `🎮 Yeni istek: ${g.name}`, message: `${who} bu oyunu istek listesine ekledi.${g.meta ? " (Metascore " + g.meta + ")" : ""}`, tags: ["video_game"], priority: 4 };
  try {
    const r = await fetch("https://ntfy.sh/", { method: "POST", body: JSON.stringify(body) });
    if (!r.ok) throw 0;
    toast("📨 İsteğin Samet'e iletildi");
  } catch {
    toast("Bildirim gönderilemedi — WhatsApp'tan yazabilirsin");
    const a = $(".wa-float"); a.href = waLink(`Merhaba! ${who} olarak istek listeme ekledim: ${g.name}`);
    a.classList.remove("nudge"); void a.offsetWidth; a.classList.add("nudge");
  }
}

/* ---------- detay penceresi (?oyun=<id>) ---------- */
const dlg = $("#detail");
let cur = null, curD = null, shot = 0, pushed = false;
function syncWish() { if (!cur) return; const on = favs.has(cur.id); const b = $("#dWish"); b.textContent = on ? "♥ İstek listende" : "♡ İstek listesine ekle"; b.classList.toggle("on", on); }
function openGame(g, push = true) {
  if (!g) return;
  cur = g; curD = null; shot = 0;
  $("#dTitle").textContent = g.name;
  $("#dTags").innerHTML = g.gi.map(i => `<span class="pill">${esc(GENRES[i])}</span>`).join("");
  $("#dSub").innerHTML = (g.meta ? `<span class="pill score${scoreCls(g.meta)}">Metascore ${g.meta}</span>` : "") + (g.year ? `<span>${g.year}</span>` : "") + (g.vid ? `<span class="pill vid">▶ Video var</span>` : "");
  $("#dCover").innerHTML = coverPic(g, "120px", true).replace(/^<picture>|<\/picture>$/g, "");
  $("#dDesc").textContent = "Yükleniyor…";
  $("#dFacts").innerHTML = "";
  $("#gMain").innerHTML = ""; $("#gThumbs").innerHTML = ""; $("#gCount").textContent = "";
  $("#dVideoBody").innerHTML = "";
  $("#dWa").href = waLink(`Merhaba, SametVault'tan yazıyorum: ${g.name}`);
  syncWish();
  const wasOpen = dlg.open;
  if (!wasOpen) dlg.showModal();
  dlg.scrollTop = 0;
  if (push) {
    if (wasOpen && pushed) history.replaceState({ oyun: g.id }, "", `?oyun=${g.id}`);
    else { history.pushState({ oyun: g.id }, "", `?oyun=${g.id}`); pushed = true; }
  }
  document.title = `${g.name} • SametVault`;
  loadDetail(g).then(d => { if (cur === g) fillDetail(g, d); }).catch(() => { if (cur === g) $("#dDesc").textContent = "Bilgiler yüklenemedi. İnternet bağlantını kontrol et."; });
}
function fillDetail(g, d) {
  curD = d;
  $("#dDesc").textContent = d.desc || "Açıklama yok.";
  $("#dFacts").innerHTML = [["Geliştirici", d.dev], ["Yayıncı", d.pub], ["Çıkış", d.date], ["Oyun ID", g.id]]
    .filter(f => f[1]).map(f => `<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join("");
  // galeri: görseller sadece burada yüklenir
  $("#gThumbs").innerHTML = Array.from({ length: d.n }, (_, k) => `<button type="button" aria-label="Görsel ${k + 1}" aria-current="${k === 0}"><img src="i/s/${g.id}.${d.sh}-${k}-640.webp" alt="" loading="lazy" decoding="async"></button>`).join("");
  $$("#gThumbs button").forEach((b, k) => b.addEventListener("click", () => showShot(k)));
  $("#gPrev").hidden = $("#gNext").hidden = d.n < 2;
  showShot(0);
  renderVideo(g, d.v);
}
function showShot(k) {
  if (!curD || !curD.n) return;
  shot = (k + curD.n) % curD.n;
  $("#gMain").innerHTML = shotPic(cur, curD, shot, true);
  const img = $("#gMain img"); const ok = () => img.classList.add("ok");
  if (img.complete) ok(); else { img.addEventListener("load", ok, { once: true }); img.addEventListener("error", ok, { once: true }); }
  $$("#gThumbs button").forEach((b, i) => b.setAttribute("aria-current", String(i === shot)));
  $("#gCount").textContent = `${shot + 1} / ${curD.n}`;
}
$("#gPrev").addEventListener("click", () => showShot(shot - 1));
$("#gNext").addEventListener("click", () => showShot(shot + 1));
{
  let sx = null;
  $("#gallery").addEventListener("touchstart", e => sx = e.touches[0].clientX, { passive: true });
  $("#gallery").addEventListener("touchend", e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) showShot(shot + (dx < 0 ? 1 : -1)); sx = null; });
}
dlg.addEventListener("keydown", e => {
  if (e.target.matches("input,textarea")) return;
  if (e.key === "ArrowRight") showShot(shot + 1);
  if (e.key === "ArrowLeft") showShot(shot - 1);
});

// "İndir" bölümü: oyun başına tek video
function renderVideo(g, v) {
  const box = $("#dVideoBody");
  if (!v) { box.innerHTML = `<p>Bu oyun için henüz video eklenmedi.</p>`; return; }
  // sitede oynatıcı yok: büyük buton doğrudan videonun linkine götürür
  let host = ""; try { host = new URL(v.u).hostname.replace(/^www\.|^m\./, ""); } catch {}
  const where = v.t === "yt" ? "YouTube'da açılır" : v.t === "vimeo" ? "Vimeo'da açılır" : v.t === "file" ? "Video dosyası açılır (izleyebilir ya da indirebilirsin)" : `${esc(host)} adresinde açılır`;
  box.innerHTML = `<a class="btn btn-primary wide v-btn" href="${esc(v.u)}" target="_blank" rel="noopener noreferrer">▶ Videoyu izle</a><p class="v-note">${where}</p>`;
}

$("#dWish").addEventListener("click", () => cur && toggleFav(cur.id));
$("#dShare").addEventListener("click", async () => {
  if (!cur) return;
  const url = `${location.origin}${location.pathname}?oyun=${cur.id}`;
  try {
    if (navigator.share) await navigator.share({ title: `${cur.name} • SametVault`, url });
    else { await navigator.clipboard.writeText(url); toast("Link kopyalandı"); }
  } catch {}
});
dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
dlg.addEventListener("close", () => {
  $("#dVideoBody").innerHTML = "";   // video çalıyorsa durdur
  document.title = `SametVault • ${G.length.toLocaleString("tr-TR")} oyunluk kütüphane`;
  cur = null;
  if (closingByPop) { closingByPop = false; return; }
  if (pushed) { pushed = false; history.back(); }
  else if (new URLSearchParams(location.search).has("oyun")) history.replaceState(null, "", location.pathname);
});
let closingByPop = false;
addEventListener("popstate", () => {
  const pid = +new URLSearchParams(location.search).get("oyun");
  if (pid && byId.has(pid)) { pushed = false; openGame(byId.get(pid), false); }
  else if (dlg.open) { closingByPop = true; pushed = false; dlg.close(); }
});
})();
