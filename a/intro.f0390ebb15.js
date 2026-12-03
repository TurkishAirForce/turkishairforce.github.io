/* SametVault — sinematik açılış (her yeni ziyarette bir kez) */
if (document.documentElement.classList.contains("intro-seen")) {
  // aynı oturumda tekrar açıldı: açılışı atla, site hemen görünsün
  document.getElementById("loader").classList.add("gone");
  window.SV_INTRO_DONE = true;
  window.introPreload = () => {};
} else {
const L = document.getElementById("loader"), cv = document.getElementById("introCanvas");
const x = cv.getContext("2d");
const DPR = Math.min(2, window.devicePixelRatio || 1);
let W, H, running = true, phase = "in";
const rs = () => { W = innerWidth; H = innerHeight; cv.width = W*DPR; cv.height = H*DPR; x.setTransform(DPR,0,0,DPR,0,0); };
rs(); addEventListener("resize", rs);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLS = ["124,92,255", "0,229,255", "255,61,129", "200,210,255"];

// ışık çizgileri: kenarlardan logoya doğru akar
let streaks = [], sparks = [];
function addStreak(){
  const a = Math.random()*Math.PI*2, d = Math.hypot(W, H)*.6;
  const lb = document.getElementById("introLogo").getBoundingClientRect(), ea = lb.width/2 + 50, eb = lb.height/2 + 70;
  const stop = (ea*eb) / Math.hypot(eb*Math.cos(a), ea*Math.sin(a));
  streaks.push({ a, d, stop, sp: 4 + Math.random()*7, len: 40 + Math.random()*120, c: COLS[Math.random()*COLS.length|0], w: .6 + Math.random()*1.4 });
}
function burst(){
  for (let i=0;i<220;i++){
    const a = Math.random()*Math.PI*2, sp = 2 + Math.random()*16;
    sparks.push({ x: W/2, y: H/2, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, life: 50 + Math.random()*50, max: 100, c: COLS[Math.random()*COLS.length|0], r: .8 + Math.random()*2.2 });
  }
}
function frame(){
  if (!running) return;
  x.clearRect(0,0,W,H);
  const lr = document.getElementById("introLogo").getBoundingClientRect(), cx = lr.left + lr.width/2, cy = lr.top + lr.height/2;
  if (phase === "in" && streaks.length < 70) for (let i=0;i<3;i++) addStreak();
  x.globalCompositeOperation = "lighter";
  for (let i = streaks.length-1; i >= 0; i--){
    const s = streaks[i];
    s.d -= s.sp; s.sp *= 1.025;
    if (s.d < s.stop){ streaks.splice(i,1); continue; }
    const x1 = cx + Math.cos(s.a)*s.d, y1 = cy + Math.sin(s.a)*s.d;
    const x2 = cx + Math.cos(s.a)*(s.d + s.len), y2 = cy + Math.sin(s.a)*(s.d + s.len);
    const g = x.createLinearGradient(x1, y1, x2, y2);
    const fade = Math.min(1, (s.d - s.stop) / 160);
    g.addColorStop(0, `rgba(${s.c},${.9*fade})`); g.addColorStop(1, `rgba(${s.c},0)`);
    x.strokeStyle = g; x.lineWidth = s.w; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
  }
  for (let i = sparks.length-1; i >= 0; i--){
    const p = sparks[i];
    p.x += p.vx; p.y += p.vy; p.vx *= .96; p.vy *= .96; p.life--;
    if (p.life <= 0){ sparks.splice(i,1); continue; }
    const t = p.life / p.max;
    x.fillStyle = `rgba(${p.c},${t})`;
    x.beginPath(); x.arc(p.x, p.y, p.r*(.5+t), 0, 7); x.fill();
    x.strokeStyle = `rgba(${p.c},${t*.5})`; x.lineWidth = p.r*.8;
    x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx*3, p.y - p.vy*3); x.stroke();
  }
  x.globalCompositeOperation = "source-over";
  requestAnimationFrame(frame);
}

/* gerçek yükleme ilerlemesi */
const fill = document.getElementById("loaderFill"), pct = document.getElementById("loaderPct");
let loaded = 0, total = 1, assetsReady = false;
window.introPreload = urls => {
  total = Math.max(1, urls.length);
  if (!urls.length){ assetsReady = true; upd(); return; }
  urls.forEach(u => { const im = new Image(); im.onload = im.onerror = () => { loaded++; upd(); if (loaded >= total) assetsReady = true; }; im.src = u; });
};
function upd(){ const p = Math.min(100, Math.round(loaded/total*100)); fill.style.width = p + "%"; pct.textContent = p + "%"; }

let finished = false;
function finish(){
  if (finished) return; finished = true;
  fill.style.width = "100%"; pct.textContent = "100%";
  phase = "out"; streaks = [];
  setTimeout(() => {
    burst();
    L.classList.add("open");
    try { sessionStorage.setItem("sv_intro", "1"); } catch (e) {}
    setTimeout(() => { window.SV_INTRO_DONE = true; document.dispatchEvent(new Event("intro:done")); }, 450);
    setTimeout(() => { L.classList.add("gone"); running = false; }, 1500);
  }, reduce ? 0 : 250);
}
document.getElementById("introSkip").onclick = finish;

if (reduce){ setTimeout(finish, 200); }
else {
  frame();
  const t0 = performance.now();
  // animasyon en az 2,4 sn oynar; resimler yavaşsa en fazla 5 sn bekler
  const tryFinish = () => { if ((assetsReady && performance.now() - t0 > 2400) || performance.now() - t0 > 5000) finish(); else setTimeout(tryFinish, 120); };
  setTimeout(tryFinish, 2400);
}
}
