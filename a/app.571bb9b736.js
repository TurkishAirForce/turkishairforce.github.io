{
"use strict";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = {
  get(k, d){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const WA = "905541030807";
const waLink = txt => `https://wa.me/${WA}?text=${encodeURIComponent(txt)}`;
const WA_SVG = '<svg viewBox="0 0 32 32"><path d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.4.7 4.7 1.9 6.7L3 29l6.9-2.1c1.9 1 4 1.6 6.1 1.6 7 0 12.7-5.6 12.7-12.6S23 3 16 3zm5.8 15.3c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6-.1-.2-.7-1.7-1-2.3-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.7 5 .8.3 1.4.5 1.9.7.8.3 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.4z"/></svg>';
const finePointer = matchMedia("(hover:hover) and (pointer:fine)").matches;
try { localStorage.removeItem("sv_links"); } catch {}   // eski link sistemi kaldırıldı

/* ---------- görseller: oyun başına küçük AVIF/WebP dosyaları ---------- */
const imgSet = (avif, webp) => `background-image:url(${webp});background-image:image-set(url(${avif}) type("image/avif"),url(${webp}) type("image/webp"))`;
const coverCss = g => `${imgSet(`i/c/${g.id}.${g.ch}-400.avif`, `i/c/${g.id}.${g.ch}-400.webp`)};background-size:cover;background-position:center`;
const shotCss = (g, d, i, small) => `background-image:url(i/s/${g.id}.${d.sh}-${i}-${small ? 640 : 1024}.webp);background-size:cover;background-position:center`;
const heroW = innerWidth < 800 ? 800 : 1600;
const heroCss = g => imgSet(`i/h/${g.id}.${g.hh}-${heroW}.avif`, `i/h/${g.id}.${g.hh}-1600.webp`);
const metaCls = s => s >= 85 ? "" : s >= 70 ? "mid" : "low";

/* ---------- oyun detayları sadece gerektiğinde indirilir ---------- */
const details = new Map();
function loadDetail(g){
  if (!details.has(g.id)) details.set(g.id, fetch(`d/g/${g.id}.${g.dh}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { details.delete(g.id); throw e; }));
  return details.get(g.id);
}

let toastT;
function toast(msg){ const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }

fetch(SV.idx).then(r => r.json()).then(start).catch(() => {
  window.introPreload && window.introPreload([]);
  $("#heroDesc").textContent = "Oyun listesi yüklenemedi. Sayfayı yenilemeyi dene.";
});

function start(IDX){
const GAMES = IDX.g.map(a => ({ id: a[0], name: a[1], genres: a[2].map(i => IDX.genres[i]), year: a[3], meta: a[4], ch: a[5], dh: a[6], vid: !!(a[7] & 1), hh: a[8], n: a[9] || 0 }));
const byId = new Map(GAMES.map(g => [g.id, g]));

/* ---------- durum ---------- */
let favs = new Set(store.get("sv_favs", []));
let genre = "Tümü", query = "", sortBy = "meta", favOnly = false, shown = 48;

/* ---------- yükleme ekranı (gerçek ilerleme) ---------- */
const featured = IDX.feat.map(id => byId.get(id)).filter(g => g && g.hh);
try { history.scrollRestoration = "manual"; } catch {}
if (!new URLSearchParams(location.search).get("oyun")) scrollTo(0, 0);
let introDone = !!window.SV_INTRO_DONE;
document.addEventListener("intro:done", () => { introDone = true; showHero(heroIdx); });
if (window.introPreload){
  const firstCovers = GAMES.slice(0, 8).map(g => `i/c/${g.id}.${g.ch}-400.avif`);
  window.introPreload([...featured.slice(0, 2).map(g => `i/h/${g.id}.${g.hh}-${heroW}.avif`), ...firstCovers]);
} else { introDone = true; }

/* ---------- parçacık arka planı (telefonda daha hafif) ---------- */
{
  const c = $("#bg-canvas"), x = c.getContext("2d"); let W, H, P = [];
  const rs = () => { W = c.width = innerWidth; H = c.height = innerHeight; const n = finePointer ? Math.min(80, W/18|0) : Math.min(36, W/12|0); P = Array.from({length: n}, () => ({x:Math.random()*W, y:Math.random()*H, vx:(Math.random()-.5)*.3, vy:(Math.random()-.5)*.3, r:Math.random()*1.8+.4})); };
  rs(); addEventListener("resize", rs);
  let mx = -999, my = -999; addEventListener("mousemove", e => { mx = e.clientX; my = e.clientY; });
  let last = 0;
  const loop = t => {
    requestAnimationFrame(loop);
    if (!introDone || document.hidden) return;
    if (!finePointer && t - last < 33) return;   // telefonda saniyede 30 kare yeterli, pil dostu
    last = t;
    x.clearRect(0,0,W,H);
    for (const p of P){
      p.x += p.vx; p.y += p.vy;
      if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
      if (p.y < -20) p.y = H + 20; else if (p.y > H + 20) p.y = -20;
      const dx = p.x-mx, dy = p.y-my, d = Math.hypot(dx,dy);
      if (d < 120 && d > 0){ p.x += dx/d*1.2; p.y += dy/d*1.2; }
      x.beginPath(); x.arc(p.x,p.y,p.r,0,7); x.fillStyle = "rgba(160,150,255,.55)"; x.fill();
    }
    for (let i=0;i<P.length;i++) for (let j=i+1;j<P.length;j++){
      const a=P[i], b=P[j], d=Math.hypot(a.x-b.x,a.y-b.y);
      if (d<110){ x.strokeStyle = `rgba(124,92,255,${.14*(1-d/110)})`; x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.stroke(); }
    }
  };
  requestAnimationFrame(loop);
}

/* ---------- imleç ışığı + kaydırma ---------- */
{
  const glow = $("#cursorGlow"); let gx = 0, gy = 0, tx = 0, ty = 0;
  addEventListener("mousemove", e => { tx = e.clientX; ty = e.clientY; });
  const g = () => { gx += (tx-gx)*.12; gy += (ty-gy)*.12; glow.style.left = gx+"px"; glow.style.top = gy+"px"; requestAnimationFrame(g); };
  if (finePointer) g();
}
{
  let ticking = false;
  addEventListener("scroll", () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const s = scrollY, h = document.documentElement.scrollHeight - innerHeight;
      $("#scrollProgress").style.width = (h > 0 ? s/h*100 : 0) + "%";
      $("#nav").classList.toggle("scrolled", s > 40);
      if (s < innerHeight * 1.2) $("#heroBgs").style.transform = `translate3d(0,${s*.35}px,0)`;
    });
  }, {passive:true});
}

/* ---------- vitrin ---------- */
let heroIdx = 0, heroTimer;
featured.forEach((g,i) => {
  const d = document.createElement("div"); d.className = "hero-bg";
  if (i < 2) d.style.cssText = heroCss(g);
  $("#heroBgs").appendChild(d);
  const b = document.createElement("button"); b.setAttribute("aria-label", g.name); b.onclick = () => showHero(i); $("#heroDots").appendChild(b);
});
function showHero(i){
  if (!featured.length) return;
  heroIdx = (i + featured.length) % featured.length; const g = featured[heroIdx];
  const bgs = $$(".hero-bg"), nx = (heroIdx + 1) % featured.length;
  [heroIdx, nx].forEach(k => { if (!bgs[k].style.backgroundImage) bgs[k].style.cssText = heroCss(featured[k]); });
  bgs.forEach((b,k) => b.classList.toggle("on", k === heroIdx));
  $$("#heroDots button").forEach((b,k) => { b.classList.remove("on"); if (k === heroIdx){ void b.offsetWidth; b.classList.add("on"); } });
  const h = $("#hero"); h.classList.remove("show"); void h.offsetWidth;
  let ci = 0;
  $("#heroTitle").innerHTML = g.name.split(" ").map(w => `<span class="word">${[...w].map(ch => `<span class="ch" style="--i:${ci++}">${esc(ch)}</span>`).join("")}</span>`).join(" ");
  $("#heroDesc").textContent = "";
  loadDetail(g).then(d => { if (featured[heroIdx] === g) $("#heroDesc").textContent = d.desc || ""; }).catch(() => {});
  $("#heroMeta").innerHTML = (g.meta ? `<span class="pill meta">${g.meta}</span>` : "") + g.genres.slice(0,3).map(x => `<span class="pill">${esc(x)}</span>`).join("") + (g.year ? `<span class="pill">${g.year}</span>` : "") + (g.vid ? `<span class="pill vid">▶ Video</span>` : "");
  $("#heroFav span").textContent = favs.has(g.id) ? "♥ İstek Listende" : "♡ İstek Listesine Ekle";
  const hc = $("#heroCard"); hc.classList.add("swap");
  setTimeout(() => { $("#heroCardImg").style.cssText = coverCss(g); hc.classList.remove("swap"); }, 350);
  if (introDone) h.classList.add("show");
  clearTimeout(heroTimer); heroTimer = setTimeout(() => showHero(heroIdx+1), 7000);
}
$("#heroOpen").onclick = e => openGame(featured[heroIdx], e.currentTarget);
$("#heroCard").onclick = e => openGame(featured[heroIdx], e.currentTarget);
$("#heroFav").onclick = e => {
  const id = featured[heroIdx].id; toggleFav(id);
  if (favs.has(id)) burst(e.clientX, e.clientY);
  $("#heroFav span").textContent = favs.has(id) ? "♥ İstek Listende" : "♡ İstek Listesine Ekle";
};
showHero(0);
if (finePointer){
  const hc = $("#heroCard"); let cx = 0, cy = 0, tx = 0, ty = 0;
  $("#hero").addEventListener("mousemove", e => { tx = (e.clientX/innerWidth - .5) * 30; ty = (e.clientY/innerHeight - .5) * -24; });
  $("#hero").addEventListener("mouseleave", () => { tx = ty = 0; });
  const t = () => { cx += (tx-cx)*.08; cy += (ty-cy)*.08; hc.style.transform = `rotateY(${cx.toFixed(2)}deg) rotateX(${cy.toFixed(2)}deg)`; requestAnimationFrame(t); };
  t();
}

/* ---------- istatistik sayaçları ---------- */
const allGenres = {};
GAMES.forEach(g => g.genres.forEach(x => allGenres[x] = (allGenres[x]||0)+1));
const metas = GAMES.filter(g => g.meta);
const statVals = { games: GAMES.length, genres: Object.keys(allGenres).length, shots: GAMES.reduce((a,g) => a + g.n + 1, 0), meta: Math.round(metas.reduce((a,g)=>a+g.meta,0)/(metas.length||1)) };
const statObs = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; statObs.unobserve(e.target);
  const el = e.target, to = statVals[el.dataset.count], t0 = performance.now();
  const step = t => { const p = Math.min(1,(t-t0)/1800), v = 1-Math.pow(1-p,4); el.textContent = Math.round(to*v); if (p<1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), {threshold:.6});
$$("[data-count]").forEach(el => statObs.observe(el));

/* ---------- kayan isim bandı ---------- */
function buildMarquee(){
  const pick = () => [...GAMES].sort(() => Math.random() - .5).slice(0, 24).map(g => `<span>${esc(g.name)}</span>`).join("");
  const a = pick(), b = pick();
  $("#mq1").innerHTML = a + a;
  $("#mq2").innerHTML = b + b;
}

/* ---------- türler + Videolu Oyunlar ---------- */
const VID = "__video";
function renderChips(){
  const vids = GAMES.filter(g => g.vid).length;
  const list = [["Tümü", GAMES.length], [VID, vids], ...Object.entries(allGenres).sort((a,b) => b[1]-a[1])];
  $("#chips").innerHTML = list.map(([n,c]) => `<button class="chip ${n===genre?"on":""}${n===VID?" special":""}" data-g="${esc(n)}">${n===VID ? "▶ Videolu Oyunlar" : esc(n)}<small>${c}</small></button>`).join("");
}
$("#chips").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; genre = b.dataset.g; shown = 48; renderChips(); animatedRender(); });
let arT;
function animatedRender(){
  const cards = $$("#grid .card.in").filter(c => { const r = c.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
  if (!cards.length) return renderGrid();
  cards.forEach((c,i) => { c.style.transitionDelay = (i*25)+"ms"; c.classList.add("out"); });
  clearTimeout(arT); arT = setTimeout(renderGrid, 320 + Math.min(cards.length,12)*25);
}

/* ---------- ızgara ---------- */
const reveal = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const c = e.target, g = byId.get(+c.dataset.id);
  c.querySelector(".cv").style.cssText = coverCss(g);
  c.classList.add("in"); reveal.unobserve(c);
}), {rootMargin:"0px 0px -40px 0px"});
const heart = '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.3 5 6.8 5c2 0 3.5 1.1 4.2 2.3h2C13.7 6.1 15.2 5 17.2 5c3.5 0 5.6 3.4 4.3 6.7C19.5 16.4 12 21 12 21z"/></svg>';

function filtered(){
  const q = query.toLocaleLowerCase("tr");
  const l = GAMES.filter(g =>
    (genre === "Tümü" || (genre === VID ? g.vid : g.genres.includes(genre))) &&
    (!q || g.name.toLocaleLowerCase("tr").includes(q)) &&
    (!favOnly || favs.has(g.id)));
  const s = { meta:(a,b)=>(b.meta||0)-(a.meta||0), name:(a,b)=>a.name.localeCompare(b.name,"tr"), new:(a,b)=>b.year-a.year, old:(a,b)=>a.year-b.year }[sortBy];
  return l.sort(s);
}
function cardHtml(g){
  return `${g.meta ? `<div class="card-meta ${metaCls(g.meta)}">${g.meta}</div>` : ""}
    ${g.vid ? `<div class="card-vid">▶ Video</div>` : ""}
    <button class="card-fav ${favs.has(g.id)?"on":""}" aria-label="İstek listesi: ${esc(g.name)}">${heart}</button>
    <div class="card-inner">
      <div class="cv"></div><div class="pv"></div>
      <div class="card-glare"></div>
      <div class="card-info">
        <h3 class="ci-title">${esc(g.name)}</h3>
        <div class="row">${g.genres.slice(0,2).map(x=>`<span class="tag">${esc(x)}</span>`).join("")}${g.year?`<span class="tag">${g.year}</span>`:""}</div>
        <div class="card-play">▶ Detaylar${g.vid ? " • Videolu" : ""}</div>
      </div>
    </div>`;
}
// sıradaki kartların kapaklarını önceden indir (küçük dosyalar; aşağı inince koyu kutu görünmesin)
const preloaded = new Set();
function preloadCovers(list){ list.forEach(g => { if (preloaded.has(g.id)) return; preloaded.add(g.id); const im = new Image(); im.decoding = "async"; im.src = `i/c/${g.id}.${g.ch}-400.avif`; }); }
function addCards(list, from){
  const grid = $("#grid"), frag = document.createDocumentFragment();
  list.slice(from, shown).forEach((g,i) => {
    const c = document.createElement("div"); c.className = "card"; c.dataset.id = g.id;
    c.style.transitionDelay = (i % 6) * 60 + "ms";
    c.innerHTML = cardHtml(g);
    frag.appendChild(c);
  });
  grid.appendChild(frag);
  preloadCovers(list.slice(shown, shown + 12));
  $$("#grid .card:not(.in)").forEach(c => reveal.observe(c));
  $(".more-wrap").classList.toggle("hide", shown >= list.length);
  $("#moreBtn span").textContent = `Daha Fazla Göster (${list.length - Math.min(shown, list.length)} oyun daha)`;
}
let current = [];
function renderGrid(){
  current = filtered();
  $("#grid").innerHTML = "";
  $("#empty").classList.toggle("on", !current.length);
  addCards(current, 0);
}
$("#moreBtn").onclick = () => { const from = shown; shown += 48; addCards(current, from); };
new IntersectionObserver(es => { if (es[0].isIntersecting && shown < current.length){ const from = shown; shown += 48; addCards(current, from); } }, {rootMargin:"400px"}).observe($(".more-wrap"));

/* 3D eğilme — yumuşak takip */
const grid = $("#grid");
const tilts = new Map();
let tiltRaf = 0;
function tiltLoop(){
  tiltRaf = 0;
  for (const [c, t] of tilts){
    t.rx += (t.trx - t.rx) * .14; t.ry += (t.try - t.ry) * .14; t.s += (t.ts - t.s) * .14; t.y += (t.ty - t.y) * .14;
    c.firstInner.style.transform = `translate3d(0,${t.y.toFixed(2)}px,0) perspective(900px) rotateX(${t.rx.toFixed(2)}deg) rotateY(${t.ry.toFixed(2)}deg) scale(${t.s.toFixed(4)})`;
    const done = Math.abs(t.trx-t.rx)<.02 && Math.abs(t.try-t.ry)<.02 && Math.abs(t.ts-t.s)<.0005 && Math.abs(t.ty-t.y)<.05;
    if (done && !t.active){ c.firstInner.style.transform = ""; tilts.delete(c); }
  }
  if (tilts.size) tiltRaf = requestAnimationFrame(tiltLoop);
}
function tiltOf(c){
  let t = tilts.get(c);
  if (!t){ c.firstInner = c.querySelector(".card-inner"); t = {rx:0,ry:0,s:1,y:0,trx:0,try:0,ts:1,ty:0}; tilts.set(c, t); }
  if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltLoop);
  return t;
}
// fare kartta bekleyince ekran görüntüsü slayt önizlemesi (detay dosyası o an iner)
const previews = new WeakMap();
function startPreview(c){
  if (previews.has(c)) return;
  const g = byId.get(+c.dataset.id), pv = c.querySelector(".pv");
  let i = 0;
  const st = { t: setTimeout(function tick(){
    loadDetail(g).then(d => {
      if (!previews.has(c) || !d.n) return;
      pv.innerHTML = `<i class="fr" style="${shotCss(g, d, i, true)}"></i>`;
      c.classList.add("preview"); i = (i+1) % d.n;
      st.t = setTimeout(tick, 1300);
    }).catch(() => {});
  }, 900) };
  previews.set(c, st);
}
function stopPreview(c){ const st = previews.get(c); if (st){ clearTimeout(st.t); previews.delete(c); } c.classList.remove("preview"); }
if (finePointer){
  grid.addEventListener("mousemove", e => {
    const c = e.target.closest(".card"); if (!c || !c.classList.contains("in")) return;
    const r = c.getBoundingClientRect(), px = (e.clientX-r.left)/r.width, py = (e.clientY-r.top)/r.height;
    const t = tiltOf(c); t.active = true;
    t.try = (px-.5) * 22; t.trx = (.5-py) * 22; t.ts = 1.07; t.ty = -14;
    c.style.setProperty("--gx", px*100+"%"); c.style.setProperty("--gy", py*100+"%");
    startPreview(c);
  });
  grid.addEventListener("mouseout", e => {
    const c = e.target.closest(".card"); if (!c || c.contains(e.relatedTarget)) return;
    const t = tiltOf(c); t.active = false; t.trx = t.try = 0; t.ts = 1; t.ty = 0;
    stopPreview(c);
  });
}
grid.addEventListener("click", e => {
  const c = e.target.closest(".card"); if (!c) return;
  const g = byId.get(+c.dataset.id);
  const fb = e.target.closest(".card-fav");
  if (fb){ toggleFav(g.id); if (favs.has(g.id)) burst(e.clientX, e.clientY); fb.classList.toggle("on", favs.has(g.id)); fb.classList.remove("pop"); void fb.offsetWidth; fb.classList.add("pop"); return; }
  stopPreview(c);
  openGame(g, c);
});

/* ---------- istek listesi + telefona bildirim (ntfy) ---------- */
const NTFY_TOPIC = "sv-11a0f0e66d630cdf";
function askName(){
  return new Promise(res => {
    const saved = store.get("sv_name", "");
    if (saved) return res(saved);
    const d = $("#nameDlg"), inp = $("#nameInp");
    d.classList.add("on"); setTimeout(() => inp.focus(), 300);
    const done = v => { d.classList.remove("on"); $("#nameForm").onsubmit = null; $("#nameSkip").onclick = null; res(v); };
    $("#nameForm").onsubmit = e => { e.preventDefault(); const v = inp.value.trim().slice(0, 40) || "Bir arkadaş"; store.set("sv_name", v); done(v); };
    $("#nameSkip").onclick = () => done("Bir arkadaş");
  });
}
async function sendWish(g){
  const who = await askName();
  const body = { topic: NTFY_TOPIC, title: `🎮 Yeni istek: ${g.name}`, message: `${who} bu oyunu istek listesine ekledi.${g.meta ? " (Metascore " + g.meta + ")" : ""}`, tags: ["video_game"], priority: 4 };
  try {
    const r = await fetch("https://ntfy.sh/", { method: "POST", body: JSON.stringify(body) });
    if (!r.ok) throw 0;
    toast("📨 İsteğin Samet'e iletildi");
  } catch {
    toast("Bildirim gönderilemedi — WhatsApp'tan yazabilirsin");
    const a = $("#waFloat"); a.href = waLink(`Merhaba! ${who} olarak istek listeme ekledim: ${g.name}`);
    a.classList.remove("nudge"); void a.offsetWidth; a.classList.add("nudge");
  }
}
function toggleFav(id){
  const adding = !favs.has(id);
  adding ? favs.add(id) : favs.delete(id);
  store.set("sv_favs", [...favs]); $("#favCount").textContent = favs.size;
  if (adding) sendWish(byId.get(id)); else toast("İstek listesinden çıkarıldı");
  if (favOnly) renderGrid();
  if (cur && cur.id === id) syncWishBtn();
}
function syncWishBtn(){ const b = $("#wishBtn"); if (!b || !cur) return; const on = favs.has(cur.id); b.classList.toggle("on", on); b.querySelector("b").textContent = on ? "İstek listende ✓" : "İstek listesine ekle"; }
$("#favCount").textContent = favs.size;
$("#favToggle").onclick = () => {
  favOnly = !favOnly; $("#favToggle").classList.toggle("on", favOnly);
  toast(favOnly ? "İstek listen gösteriliyor" : "Tüm oyunlar gösteriliyor");
  shown = 48; renderGrid(); $("#library").scrollIntoView({behavior:"smooth"});
};
$("#randomBtn").onclick = () => { const l = filtered(); if (l.length) openGame(l[Math.random()*l.length|0]); };

/* ---------- arama / sıralama ---------- */
let qT;
$("#search").addEventListener("input", e => { clearTimeout(qT); qT = setTimeout(() => { query = e.target.value.trim(); shown = 48; renderGrid(); if (query) $("#library").scrollIntoView({behavior:"smooth"}); }, 220); });
$("#sortSel").onchange = e => { sortBy = e.target.value; shown = 48; animatedRender(); };
$("#brandHome").onclick = e => { e.preventDefault(); if (modal.classList.contains("open")) closeModal(); scrollTo({top:0, behavior:"smooth"}); };

/* ---------- detay penceresi (?oyun=<id> linkiyle de açılır) ---------- */
const modal = $("#modal");
let cur = null, curD = null, shotIdx = 0, pushed = false;
function openGame(g, fromEl, push = true){
  if (!g) return; cur = g; curD = null; shotIdx = 0;
  const card = $("#modalCard");
  if (fromEl && fromEl.getBoundingClientRect){
    const r = fromEl.getBoundingClientRect(), small = innerWidth <= 600;
    const mw = small ? innerWidth : Math.min(1180, innerWidth*.94), left = (innerWidth - mw)/2, top = small ? 0 : innerHeight*.03;
    card.style.setProperty("--ox", (r.left + r.width/2 - left) + "px");
    card.style.setProperty("--oy", (r.top + r.height/2 - top) + "px");
  } else { card.style.setProperty("--ox","50%"); card.style.setProperty("--oy","50%"); }

  $("#mStage").innerHTML = ""; $("#mThumbs").innerHTML = "";
  $("#mPrev").style.display = $("#mNext").style.display = "none";
  $("#mCover").style.cssText = coverCss(g);
  $("#mGenres").innerHTML = g.genres.map(x => `<span class="tag">${esc(x)}</span>`).join("");
  $("#mTitle").textContent = g.name;
  $("#mSub").innerHTML = [g.meta ? `<span class="pill meta">Metascore ${g.meta}</span>` : "", g.year ? `<span>📅 ${g.year}</span>` : "", g.vid ? `<span class="pill vid">▶ Video var</span>` : ""].join("");
  $("#mDesc").textContent = "Yükleniyor…";
  $("#mFacts").innerHTML = "";
  renderSide(g, null);

  const wasOpen = modal.classList.contains("open");
  modal.classList.add("open"); modal.setAttribute("aria-hidden","false");
  document.body.classList.add("lock"); card.scrollTop = 0;
  clearTimeout(heroTimer);
  if (push){
    if (wasOpen && pushed) history.replaceState({ oyun: g.id }, "", `?oyun=${g.id}`);
    else { history.pushState({ oyun: g.id }, "", `?oyun=${g.id}`); pushed = true; }
  }
  document.title = `${g.name} • SametVault`;
  loadDetail(g).then(d => { if (cur === g) fillDetail(g, d); }).catch(() => { if (cur === g) $("#mDesc").textContent = "Bilgiler yüklenemedi. İnternet bağlantını kontrol et."; });
}
function fillDetail(g, d){
  curD = d;
  const ids = Array.from({length: d.n}, (_, i) => i);
  $("#mStage").innerHTML = ids.map(i => `<div class="sl ${i===0?"on":""}"><i class="fr" style="${shotCss(g, d, i, innerWidth < 700)}"></i></div>`).join("");
  $("#mThumbs").innerHTML = ids.map(i => `<button class="${i===0?"on":""}" style="transition-delay:${.1+i*.06}s" aria-label="Görsel ${i+1}"><i style="${shotCss(g, d, i, true)}"></i></button>`).join("");
  $$("#mThumbs button").forEach((b,i) => b.onclick = () => showShot(i));
  $("#mPrev").style.display = $("#mNext").style.display = d.n > 1 ? "" : "none";
  $("#mDesc").textContent = d.desc || "";
  $("#mFacts").innerHTML = [["Geliştirici", d.dev], ["Yayıncı", d.pub], ["Çıkış", d.date], ["Oyun ID", g.id]]
    .filter(f => f[1]).map(f => `<div class="fact"><small>${f[0]}</small>${esc(f[1])}</div>`).join("");
  if (d.date) $("#mSub").innerHTML = [g.meta ? `<span class="pill meta">Metascore ${g.meta}</span>` : "", `<span>📅 ${esc(d.date)}</span>`, d.dev ? `<span>🛠 ${esc(d.dev)}</span>` : "", g.vid ? `<span class="pill vid">▶ Video var</span>` : ""].join("");
  renderSide(g, d.v);
}
// "İndir" bölümü: oyun başına tek video linki (tıklayınca yeni sekmede açılır)
function renderSide(g, v){
  let host = ""; try { host = v ? new URL(v.u).hostname.replace(/^www\.|^m\./, "") : ""; } catch {}
  const where = !v ? "" : v.t === "yt" ? "YouTube'da açılır" : v.t === "vimeo" ? "Vimeo'da açılır" : v.t === "file" ? "Video dosyası açılır" : `${esc(host)} adresinde açılır`;
  const wa = `<a class="wa-mini" href="${esc(waLink(`Merhaba, SametVault'tan yazıyorum: ${g.name}`))}" target="_blank" rel="noopener noreferrer">${WA_SVG}<span>Bu oyun hakkında WhatsApp'tan yaz</span></a>`;
  $("#dlList").innerHTML = (v
    ? `<a class="dl-btn big" href="${esc(v.u)}" target="_blank" rel="noopener noreferrer" style="animation-delay:.45s"><span class="ic">▶</span><span><b>Videoyu izle</b><small>${where}</small></span><span class="arr">→</span></a>`
    : "")
    + `<button class="dl-btn wish" id="wishBtn" style="animation-delay:.55s"><span class="ic">♥</span><span><b>İstek listesine ekle</b><small>Samet'in telefonuna bildirim gider</small></span></button>` + wa;
  $("#wishBtn").onclick = e => { const was = favs.has(g.id); toggleFav(g.id); if (!was) burst(e.clientX, e.clientY); };
  syncWishBtn();
  $("#dlNote").innerHTML = "";
  $("#dlHead").textContent = (v || g.vid) ? "⬇ İndir" : "🎮 Bu oyunu istiyor musun?";
}
function showShot(i){
  const sl = $$("#mStage .sl"); if (sl.length < 2) return;
  const n = (i + sl.length) % sl.length; if (n === shotIdx) return;
  const old = sl[shotIdx]; old.classList.remove("on"); old.classList.add("leaving");
  setTimeout(() => old.classList.remove("leaving"), 950);
  shotIdx = n; sl[n].classList.remove("leaving"); sl[n].classList.add("on");
  const fl = $(".m-flash"); fl.classList.remove("go"); void fl.offsetWidth; fl.classList.add("go");
  $$("#mThumbs button").forEach((b,k) => b.classList.toggle("on", k === n));
}
function closeModal(fromPop){
  if (!modal.classList.contains("open")) return;
  modal.classList.remove("open"); modal.setAttribute("aria-hidden","true");
  document.body.classList.remove("lock");
  document.title = "SametVault Oyun Kütüphanesi";
  cur = null;
  heroTimer = setTimeout(() => showHero(heroIdx+1), 5000);
  if (fromPop) { pushed = false; return; }
  if (pushed) { pushed = false; history.back(); }
  else if (new URLSearchParams(location.search).has("oyun")) history.replaceState(null, "", location.pathname);
}
$("#mPrev").onclick = () => showShot(shotIdx-1);
$("#mNext").onclick = () => showShot(shotIdx+1);
modal.addEventListener("click", e => { if (e.target.closest("[data-close]")) closeModal(); });
addEventListener("keydown", e => {
  if (e.key === "/" && document.activeElement !== $("#search")){ e.preventDefault(); $("#search").focus(); }
  if (!modal.classList.contains("open")) return;
  if (e.key === "Escape") closeModal();
  if (e.key === "ArrowRight") showShot(shotIdx+1);
  if (e.key === "ArrowLeft") showShot(shotIdx-1);
});
addEventListener("popstate", () => {
  const pid = +new URLSearchParams(location.search).get("oyun");
  if (pid && byId.has(pid)) { pushed = false; openGame(byId.get(pid), null, false); }
  else closeModal(true);
});
setInterval(() => { if (modal.classList.contains("open") && !$(".m-hero").matches(":hover")) showShot(shotIdx+1); }, 5000);
{
  let sx = null; const mh = $(".m-hero");
  mh.addEventListener("touchstart", e => sx = e.touches[0].clientX, {passive:true});
  mh.addEventListener("touchend", e => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 40) showShot(shotIdx + (d<0?1:-1)); sx = null; });
}

/* ---------- efektler ---------- */
function burst(x, y){
  const sym = ["♥","❤","✦","♥","✧","♥"];
  for (let i=0;i<16;i++){
    const s = document.createElement("span"); s.className = "burst"; s.textContent = sym[i%sym.length];
    const a = Math.random()*Math.PI*2, d = 50 + Math.random()*80;
    s.style.left = x+"px"; s.style.top = y+"px";
    s.style.setProperty("--dx", Math.cos(a)*d+"px"); s.style.setProperty("--dy", Math.sin(a)*d+"px");
    s.style.setProperty("--rot", (Math.random()*120-60)+"deg");
    s.style.fontSize = (12+Math.random()*16)+"px";
    if (i%3===1) s.style.color = "var(--acc2)";
    document.body.appendChild(s); setTimeout(() => s.remove(), 950);
  }
}
document.addEventListener("pointerdown", e => {
  const b = e.target.closest(".btn,.chip,.nav-btn,.dl-btn"); if (!b) return;
  const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2;
  const rp = document.createElement("span"); rp.className = "ripple";
  rp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX-r.left}px;top:${e.clientY-r.top}px`;
  b.appendChild(rp); setTimeout(() => rp.remove(), 720);
});
if (finePointer){
  $$(".hero-btns .btn, .nav-btn, .wa-big").forEach(b => {
    b.addEventListener("mousemove", e => { const r = b.getBoundingClientRect(); b.style.translate = `${(e.clientX-r.left-r.width/2)*.25}px ${(e.clientY-r.top-r.height/2)*.35}px`; });
    b.addEventListener("mouseleave", () => b.style.translate = "");
  });
  const ring = document.createElement("div"); ring.className = "cursor-ring";
  const dot = document.createElement("div"); dot.className = "cursor-dot";
  document.body.append(ring, dot);
  let rx = innerWidth/2, ry = innerHeight/2, mx = rx, my = ry;
  addEventListener("mousemove", e => { mx = e.clientX; my = e.clientY; dot.style.left = mx+"px"; dot.style.top = my+"px"; });
  const rl = () => { rx += (mx-rx)*.18; ry += (my-ry)*.18; ring.style.left = rx+"px"; ring.style.top = ry+"px"; requestAnimationFrame(rl); };
  rl();
  document.addEventListener("mouseover", e => ring.classList.toggle("big", !!e.target.closest("a,button,.card,.fi,select,input")));
  addEventListener("mousedown", () => ring.classList.add("click"));
  addEventListener("mouseup", () => ring.classList.remove("click"));
}
const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add("in"); rv.unobserve(e.target); } }), {threshold:.2});
$$(".stat, .section-title, .footer, .contact-card").forEach(el => { if (!el.classList.contains("stat") && !el.classList.contains("section-title")) el.classList.add("reveal"); rv.observe(el); });

renderChips();
{
  let built = false;
  const build = () => { if (built) return; built = true; renderGrid(); buildMarquee(); };
  document.addEventListener("intro:done", () => (window.requestIdleCallback || setTimeout)(build, {timeout: 600}));
  setTimeout(build, 6000);
  if (introDone) build();
}
// ?oyun=<id> linkiyle gelindiyse o oyunu aç
{
  const pid = +new URLSearchParams(location.search).get("oyun");
  if (pid && byId.has(pid)) { history.replaceState({ oyun: pid }, "", `?oyun=${pid}`); openGame(byId.get(pid), null, false); }
}
}
}
