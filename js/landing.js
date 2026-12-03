/* =====================================================================
   Landing đứng riêng "Miến gà sấy thăng hoa" – 2026-12-02
   - Hero: 6 cảnh video (clip Google Flow, nội suy lên 60 fps bằng ffmpeg) tua
     theo tiến độ cuộn, vẽ lên canvas, có quán tính theo thời gian thật. Lúc đầu
     và khi video chưa tua kịp thì vẽ sprite WebP nhỏ; trình duyệt không tua
     được video thì dùng sprite AVIF/WebP nét (xem "Nguồn hình cho hero").
   - Điện thoại: video 640×1138 đúng khổ 9:16, canvas tối đa 2× mật độ điểm,
     tải theo cảnh đang xem.
   - Cuối hero: video phóng to và mờ dần, tô miến nhìn từ trên zoom vào giữa,
     nhãn nguyên liệu bật ra, con dấu Masterchef đóng lên phiếu.
   - Mua: chọn số thùng, mở hộp "Đặt mua" (Zalo / gọi điện). Không gọi mạng
     ngoài, không backend.
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = innerWidth <= 760;

const FR = 0.84;                                               // 0–84% tiến độ: video; 84–100%: zoom vào tô miến
const BASE = MOBILE ? (location.hash.includes('sheet') ? 'img/mien-ga/frames-m/' : 'img/mien-ga/pack-m/') : 'img/mien-ga/frames/';   // #sheet: ép sprite sheet cũ để so sánh   // điện thoại: gói frame rời (pack), máy tính: sprite sheet
const ORDER = ['mien', 'nuoc', 'nam', 'ga', 'mang', 'ngo'];

/* Giá bán theo thùng 6 gói (theo web bán hàng ngày 2026-12-01) */
const GIA = [
  { label: '1 thùng · 6 gói', boxes: 6, price: 435000 },
  { label: '2 thùng · 12 gói', boxes: 12, price: 780000 },
];
const fmt = (n) => `${Number(n).toLocaleString('vi-VN')}đ`;

const mg = $('.mg');
const scene = $('.mg-scene');
const pin = $('.mg-pin');
const stageWrap = $('.mg-stage-wrap');
const cv = $('.mg-cv');
const ctx = cv.getContext('2d', { alpha: false, desynchronized: true });   // không kênh alpha + không đồng bộ: vẽ nhanh hơn trên điện thoại
const NEN = '#D2E6AE';   // màu nền tấm, tô trước khi vẽ frame (canvas không có alpha)
const dcv = $('.mg-depth');
const dctx = dcv.getContext('2d');
const card = $('.mg-card');
const glow = $('.mg-glow');
const topview = $('.mg-topview');
const topImg = $('.mg-topview img');
const figcap = $('.mg-topview figcaption');
const tags = $$('.mg-tag');
const cue = $('.mg-cue');
const load = $('.mg-load');
const caps = $$('.mg-fcap');
const fdots = $('.mg-fdots');
let dots = [];
/* Khay trò chơi trên điện thoại */
const intro = $('.mg-intro');
const game = { box: $('.mg-game'), slots: $('.mg-game-slots'), fill: $('.mg-game-fill'), name: $('.mg-game-name'), count: $('.mg-game-count'), cta: $('.mg-hero-cta'), el: [], got: -1, on: -2, state: '' };
const sticky = $('#mgSticky');
const dialog = $('#datHang');
const tagTilt = (i) => [-4, 3, -2, 4, -3][i % 5];

/* ---------- Bản sao khối mua + phiếu cho màn hẹp ---------- */
{
  const buy = $('.mg-pin .mg-buy'), rec = $('.mg-pin .mg-rec');
  const buyM = $('#mgBuyM'), recM = $('#mgRecM');
  if (buy && buyM) buyM.append(buy.cloneNode(true));
  if (rec && recM) {
    const c = rec.cloneNode(true);
    $$('[id]', c).forEach((el) => (el.id += '-m'));
    $$('[href^="#"]', c).forEach((el) => el.setAttribute('href', el.getAttribute('href') + '-m'));
    recM.append(c);
  }
}
const lines = $$('.mg-items li');
const stamps = $$('.mg-stamp');

/* ---------- Nguồn hình cho hero ----------
   V  (tầng nét): 6 video MP4 H.264 60 fps (img/mien-ga/video-m/ điện thoại, video/ máy tính; video.json),
      tua tới frame theo tiến độ cuộn. Nội suy chuyển động sẵn trong file nên cuộn chậm vẫn trôi.
   LO (tầng nhỏ): sprite WebP 20 fps, vài chục KB mỗi ảnh (frames-m-lo/, frames-lo/): hiện ngay lúc đầu,
      và là đường lùi khi video của cảnh đó chưa tua xong.
   HS (dự phòng): sprite AVIF/WebP 20 fps nét (frames-m/, frames/): chỉ tải khi trình duyệt không tua được video. */
const VBASE = MOBILE ? 'img/mien-ga/video-m/' : 'img/mien-ga/video/';
const WANT_VIDEO = /video/.test(location.search + location.hash);   // ?video: điện thoại cũng tua video (thử trên Safari thật; app Claude chặn video)
const LO = MOBILE ? 'img/mien-ga/frames-m-lo/' : 'img/mien-ga/frames-lo/';
const STILL = MOBILE ? 'img/mien-ga/still-m/' : 'img/mien-ga/still/';   // ảnh tĩnh nét gốc 1080 px, chỉ tải lúc dừng cuộn
async function docMeta(url) { try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch (e) { return null; } }
const avifOK = await new Promise((r) => { const im = new Image(); im.onload = () => r(im.width > 0); im.onerror = () => r(false); im.src = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A='; });
const [metaV, metaLo, metaHs, metaSt] = await Promise.all([MOBILE && !WANT_VIDEO ? null : docMeta(`${VBASE}video.json`),   // điện thoại không dùng video
  docMeta(`${LO}frames.json`), docMeta(`${BASE}frames.json`), docMeta(`${STILL}still.json`)]);
const mkSprite = (m, base, ext) => (m && m.sheet && Array.isArray(m.clips) ? { base, ext, fps: m.fps || 20, clips: m.clips, sh: { per: m.sheet.per, cols: m.sheet.cols, fw: m.width, fh: m.height }, map: new Map(), bm: new Map(), busy: new Set(), keep: new Set(), loaded: 0 } : null);
const LOT = mkSprite(metaLo, LO, 'webp');
const HST = mkSprite(metaHs, BASE, avifOK && metaHs && metaHs.avif !== false ? 'avif' : 'webp');
/* Gói frame (điện thoại): mỗi cảnh một file .bin = các frame AVIF/WebP nối liền, frames.json ghi kích thước từng frame.
   Tải theo luồng (frame nào nhận đủ byte là dùng được ngay), giải mã nền từng frame quanh vị trí cuộn bằng
   createImageBitmap(Blob) nên luồng chính không bị nghẽn như khi giải mã cả tấm sprite 12 frame. */
const PK = metaHs && metaHs.pack && Array.isArray(metaHs.clips) ? {
  base: BASE, fps: metaHs.fps || 30, clips: metaHs.clips,
  ext: '',   // 'avif' | 'anim' | 'webp', chọn bên dưới (pkFormats)
  buf: [], got: [], ready: [], done: [], off: [], fetching: new Set(), fb: new Map(), busy: new Set(), need: new Set(), lo: 0, hi: 0, lat: 40, bad: 0, loaded: 0,
} : null;
/* Định dạng gói, theo thứ tự ưu tiên: 'avif' = các frame AVIF nối liền (.avif.bin, nhẹ nhất);
   'anim' = một file WebP động hợp lệ mỗi cảnh (.anim.webp: nơi chỉ cho đăng định dạng ảnh quen thuộc, như artifact),
   trang tách chunk 'VP8 ' của từng frame rồi bọc lại thành WebP đơn; 'webp' = các frame WebP nối liền (.webp.bin) */
const pkFormats = () => (PK ? [avifOK && PK.clips.every((c) => Array.isArray(c.avif)) && 'avif', PK.clips.every((c) => c.anim && Array.isArray(c.anim.r)) && 'anim', PK.clips.every((c) => Array.isArray(c.webp)) && 'webp'].filter(Boolean) : []);
if (PK) PK.ext = pkFormats()[0] || '';
if (PK && location.hash.includes('anim') && pkFormats().includes('anim')) PK.ext = 'anim';   // #anim: thử định dạng WebP động (như trên artifact)
/* Điện thoại: luôn dùng sprite (iPhone/WebView không cho tua video khi chưa chạm, thử 2026-12-02 kẹt ở readyState 1;
   làm một đường chung cho mọi điện thoại để khỏi dò máy). Máy tính: video 60 fps, có chó canh lùi về sprite. */
const canVideo = (!MOBILE || WANT_VIDEO) && !location.hash.includes('sprite') && !!(metaV && Array.isArray(metaV.clips) && document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"'));
/* Mốc thời gian (frame chủ) theo video nếu có, không thì theo sprite nét, không thì sprite nhỏ */
const master = canVideo ? metaV : metaHs || metaLo;
const clips = master && Array.isArray(master.clips) ? master.clips : [];
const STATIC = !clips.length;
const FPS = STATIC ? 20 : master.fps || 20;
const XFN = clips.length > 1 ? Math.round(FPS * 0.5) : 0;   // số frame hoà mờ giữa hai cảnh (0,5 giây)
const TIERS = [];                                           // sprite đang được tải, theo thứ tự ưu tiên
if (LOT) TIERS.push(LOT);
if (!canVideo && HST) TIERS.push(HST);

/* Thứ tự cảnh: data-thu-tu="1,2,3,4,5,6" trên .mg (đã chốt), không có thì theo thứ tự file */
function docThuTu() {
  const o = mg.dataset.thuTu ? mg.dataset.thuTu.split(',').map((n) => Number(n) - 1) : null;
  const ok = Array.isArray(o) && o.length === clips.length && new Set(o).size === clips.length && o.every((i) => i >= 0 && i < clips.length);
  return ok ? o : clips.map((_, i) => i);
}
const order = docThuTu();
let N = 1, POS = [], segs = [];
function buildTL() {
  if (STATIC) { N = 1; segs = ORDER.map((k, i) => { const span = (FR - 0.08) / ORDER.length; return { k, a: 0.05 + i * span, b: 0.05 + (i + 1) * span }; }); return; }
  let p = 0; POS = [];
  order.forEach((ci, i) => { POS.push(p); p += clips[ci].count - (i < order.length - 1 ? XFN : 0); });
  N = p;
  segs = order.map((ci, i) => ({ k: clips[ci].k, a: (POS[i] / (N - 1)) * FR, b: ((POS[i] + clips[ci].count) / (N - 1)) * FR }));
  mg.style.setProperty('--mg-n', N);
  /* mỗi cảnh ≈ 1080 px cuộn trên điện thoại, 840 px máy tính, bất kể fps */
  mg.style.setProperty('--mg-px', `${(((MOBILE ? 1080 : 840) / 5) / FPS).toFixed(3)}px`);
  if (fdots) { fdots.innerHTML = segs.map(() => '<i></i>').join(''); dots = $$('i', fdots); }
  if (game.slots) { game.slots.innerHTML = segs.map((s) => `<span class="mg-slot" data-k="${s.k}"><img src="img/mien-ga/icon/${s.k}.webp" alt="" width="44" height="44" decoding="async"></span>`).join(''); game.el = $$('.mg-slot', game.slots); game.got = -1; game.on = -2; game.state = ''; }
}
buildTL();

/* ---------- Video từng cảnh: tua tới frame đang cần ---------- */
const vid = [];
const vbox = document.createElement('div');
vbox.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none';
document.body.append(vbox);
let hsKicked = false;
/* iOS WebView: video chỉ được chạy/tải sau một thao tác chạm. Lần chạm đầu tiên: play rồi pause ngay từng video đã tạo
   (trong cùng thao tác) để "mở khoá"; video tạo sau cũng được mở khoá ở lần chạm kế. */
let unlocked = false;
function moKhoa(v) {
  if (v.unlockDone || v.bad) return;
  const p = v.el.play();
  if (p && p.then) p.then(() => { v.unlockDone = true; v.el.pause(); if (!raf) raf = requestAnimationFrame(tick); }, () => { /* chưa được, thử lần chạm sau */ });
  else { v.unlockDone = true; v.el.pause(); }
}
for (const evn of ['touchend', 'pointerup', 'keydown']) addEventListener(evn, () => { unlocked = true; vid.forEach((v) => v && moKhoa(v)); }, { passive: true });
function dungVideo(ci, why) {        // video cảnh này không dùng được → chuyển sang sprite nét
  const v = vid[ci]; if (!v || v.bad) return;
  v.bad = true; console.warn('video cảnh', ci, 'lùi về sprite:', why);
  if (HST && !TIERS.includes(HST)) { TIERS.push(HST); pump(); }
  pumpPack();
  if (!raf) raf = requestAnimationFrame(tick);
}
function taoVideo(ci) {
  const el = document.createElement('video');
  el.muted = true; el.playsInline = true; el.setAttribute('playsinline', ''); el.setAttribute('muted', '');
  el.preload = 'auto'; el.disableRemotePlayback = true;
  const v = { el, seeking: false, ok: false, stall: 0, t0: 0, noPlay: false, want: 0 };
  /* đang chạy tới: tới đúng mốc thì dừng ngay theo từng frame video (không chờ vòng vẽ của trang) */
  const guard = () => { if (!el.paused && el.currentTime >= v.want - 0.004) el.pause(); if (!el.paused && el.requestVideoFrameCallback) el.requestVideoFrameCallback(guard); };
  el.addEventListener('play', () => { if (el.requestVideoFrameCallback) el.requestVideoFrameCallback(guard); });
  el.addEventListener('timeupdate', () => { if (!el.paused && el.currentTime >= v.want - 0.004) el.pause(); });
  el.addEventListener('playing', () => { v.ok = true; if (!raf) raf = requestAnimationFrame(tick); });
  el.addEventListener('seeked', () => { v.seeking = false; v.ok = true; v.stall = 0; if (!raf) raf = requestAnimationFrame(tick); });
  el.addEventListener('loadeddata', () => { if (!raf) raf = requestAnimationFrame(tick); });
  el.addEventListener('error', () => dungVideo(ci, 'lỗi tải'));
  el.src = `${VBASE}${clips[ci].file}`;
  vbox.append(el);
  vid[ci] = v;
  if (unlocked) moKhoa(v);
}
/* Đưa video cảnh ci tới giây tt; trả về true khi frame đang hiển thị dùng được.
   Cuộn xuôi và còn cách dưới 0,7 s: CHẠY video với tốc độ theo khoảng cách (chạy thì mượt, không tốn thời gian tua).
   Cuộn ngược hoặc nhảy xa: tua (currentTime), mỗi lúc một lệnh tua. */
function seekTo(ci, tt) {
  const v = vid[ci]; if (!v || v.bad) return false;
  const el = v.el;
  const d = tt - el.currentTime;
  v.want = tt;
  if (!v.noPlay && !v.seeking && el.readyState >= 2 && d > 0.012 && d < 0.7) {
    const rate = Math.min(3, Math.max(0.5, d * 7));   // cách 0,1 s → 0,7×; cách 0,43 s trở lên → 3×
    if (el.paused) { const p = el.play(); if (p && p.catch) p.catch(() => { if (v.unlockDone) v.noPlay = true; }); }
    if (Math.abs(el.playbackRate - rate) > 0.05) { try { el.playbackRate = rate; } catch (e) { /* trình duyệt giới hạn */ } }
    return v.ok;
  }
  if (!el.paused) el.pause();
  if (Math.abs(d) <= 0.012) return v.ok;
  if (v.seeking) {
    if (performance.now() - v.t0 > 2500) { v.seeking = false; if (++v.stall >= 3) { dungVideo(ci, 'tua quá chậm'); return false; } }
    else return v.ok;
  }
  if (el.readyState < 1) return false;
  if (Math.abs(d) > 0.6 / FPS) { v.seeking = true; v.t0 = performance.now(); try { el.currentTime = tt + 0.3 / FPS; }   /* lệch nhẹ về sau để trình giải mã lấy đúng frame, không lấy frame trước */ catch (e) { dungVideo(ci, 'không tua được'); return false; } }
  return v.ok;
}

/* ---------- Sprite: khoá "ci:s" trong map của từng tầng ---------- */
const sheetsOf = (T, ci) => Math.ceil(T.clips[ci].count / T.sh.per);
const srcOf = (T, ci, s) => `${T.base}${T.clips[ci].prefix}${String(s + 1).padStart(3, '0')}.${T.ext}`;
/* Tải một tấm sprite về dạng Blob (chưa giải mã). Giải mã làm sau, ở luồng nền, bằng createImageBitmap(Blob):
   vẽ thẳng <img> lên canvas bắt trình duyệt giải mã ngay trên luồng chính (đo: 100–190 ms mỗi tấm, nguyên nhân giật). */
const loadOne = (T, [ci, s]) => {
  const key = `${ci}:${s}`;
  if (T.map.has(key)) return Promise.resolve();
  return fetch(srcOf(T, ci, s)).then((r) => (r.ok ? r.blob() : null)).then((b) => { if (b) { T.map.set(key, b); T.loaded++; } }, () => {});
};
/* frame chủ i của cảnh ci → ô sprite của tầng T: {im, sx, sy, sw, sh} hoặc null */
function spriteCell(T, ci, i) {
  const j = Math.min(T.clips[ci].count - 1, Math.max(0, Math.floor((i * T.fps) / FPS)));
  const key = `${ci}:${Math.floor(j / T.sh.per)}`;
  const im = T.bm.get(key);
  if (!im) return null;
  const k = j % T.sh.per;
  return { im, sx: (k % T.sh.cols) * T.sh.fw, sy: Math.floor(k / T.sh.cols) * T.sh.fh, sw: T.sh.fw, sh: T.sh.fh };
}
/* Giữ bitmap (giải mã nền) cho tấm sprite đang vẽ và tấm kề, đóng các bitmap khác */
function warm(T, keys, max = 4) {
  if (!T || !('createImageBitmap' in window)) return;
  T.keep = new Set(keys.slice(0, max));
  for (const [k, b] of T.bm) if (!T.keep.has(k)) { T.bm.delete(k); try { b.close(); } catch (e) { /* bỏ qua */ } }
  for (const k of T.keep) {
    if (T.bm.has(k) || T.busy.has(k) || !T.map.has(k)) continue;
    T.busy.add(k);
    createImageBitmap(T.map.get(k)).then((b) => {
      T.busy.delete(k);
      if (T.keep.has(k)) { T.bm.set(k, b); lastDrawn = -1; if (!raf) raf = requestAnimationFrame(tick); } else b.close();
    }, () => {
      T.busy.delete(k);
      if (T.ext === 'avif') { T.ext = 'webp'; T.map.clear(); T.loaded = 0; pump(); }   // máy không giải mã được AVIF: tải lại bằng WebP
    });
  }
}
/* Các tấm sprite cần cho vị trí t (frame chủ): tấm đang vẽ, tấm kế theo chiều cuộn, tấm trước */
function sheetKeys(T, L, dir) {
  return L.flatMap(({ ci, local }) => {
    const s = Math.floor(((Math.floor(local) * T.fps) / FPS) / T.sh.per), n = sheetsOf(T, ci);
    return [s, s + dir, s - dir].filter((x) => x >= 0 && x < n).map((x) => `${ci}:${x}`);
  });
}
/* Tải sprite theo vị trí cuộn: tầng nhỏ trước, cảnh đang xem trước, 4 luồng; gọi lại (pump) khi thêm tầng */
const inflight = new Set();
let pumping = 0;
function want() {
  const t = clamp(current / FR) * (N - 1);
  let at = 0; order.forEach((ci, i) => { if (t >= POS[i]) at = i; });
  const seq = [...order.slice(at), ...order.slice(0, at)];
  for (const T of TIERS) for (let n = 0; n < seq.length; n++) {
    const ci = seq[n], total = sheetsOf(T, ci);
    const from = n === 0 ? Math.floor((((t - POS[at]) * T.fps) / FPS) / T.sh.per) : 0;
    for (let d = 0; d < total; d++) for (const s of [from + d, from - d]) {
      if (s < 0 || s >= total) continue;
      const key = `${T.base}${ci}:${s}`;
      if (!T.map.has(`${ci}:${s}`) && !inflight.has(key)) return [T, ci, s];
    }
  }
  return null;
}
/* Thứ tự tải để hero chạy sớm nhất trên mạng chậm:
   1) ảnh nhỏ của cảnh đầu (4 luồng, vài trăm KB)  2) video cảnh đầu, rồi từng video kế tiếp (một file một lúc, ảnh nhỏ
   còn lại chỉ 1 luồng để nhường băng thông)  3) hết video thì ảnh nhỏ còn lại chạy lại 4 luồng. */
let pumpMax = 4, videosStarted = false;
const firstSceneReady = () => !LOT || Array.from({ length: sheetsOf(LOT, order[0]) }, (_, s) => LOT.map.has(`${order[0]}:${s}`)).every(Boolean);
function pump() {
  if (STATIC) return;
  while (pumping < pumpMax) {
    if (!want()) return;   // hết việc: không tạo luồng (trước đây tạo rồi thoát ngay → lặp vô hạn, treo trang)
    pumping++;
    (async () => {
      for (;;) {
        if (pumping > pumpMax) break;
        const nx = want(); if (!nx) break;
        const key = `${nx[0].base}${nx[1]}:${nx[2]}`; inflight.add(key);
        await loadOne(nx[0], [nx[1], nx[2]]); inflight.delete(key);
        if (firstSceneReady()) { load.classList.add('off'); startVideos(); pumpPack(); }
        else load.textContent = `Đang tải… ${Math.round((LOT.loaded / sheetsOf(LOT, order[0])) * 100)}%`;
        if (!raf) raf = requestAnimationFrame(tick);
      }
      pumping--;
    })();
  }
}
function startVideos() {
  if (videosStarted || !canVideo) return;
  videosStarted = true;
  pumpMax = 1;
  const seq = order.slice();
  const next = () => {
    const ci = seq.shift();
    if (ci === undefined) { pumpMax = 4; pump(); return; }
    taoVideo(ci);
    const el = vid[ci].el; let done = false;
    const go = () => { if (!done) { done = true; next(); } };
    el.addEventListener('canplaythrough', go, { once: true });
    el.addEventListener('error', go, { once: true });
    setTimeout(go, 6000);
  };
  next();
  /* máy nào (WebView, trình duyệt lạ) không tải nổi dữ liệu video trong 5 giây: bỏ video, chuyển sang sprite nét */
  setTimeout(() => {
    if (vid.some((v) => v && v.el.readyState >= 2)) return;
    seq.length = 0;
    vid.forEach((v, ci) => v && dungVideo(ci, 'không tải được dữ liệu sau 5 giây'));
    if (!vid.some(Boolean) && HST && !TIERS.includes(HST)) { TIERS.push(HST); pumpMax = 4; pump(); }
  }, 5000);
}
function loadAll() {
  if (STATIC) { const im = new Image(); im.onload = () => { STATIC_IM = im; draw(true); }; im.src = 'img/mien-ga/kv-base.webp'; return; }
  load.hidden = false;
  if (!LOT) startVideos();
  pump();
  if (firstSceneReady()) { startVideos(); pumpPack(); }
}
let STATIC_IM = null;

/* ---------- Gói frame: tải theo luồng + giải mã nền từng frame ---------- */
const pkCount = (ci) => PK.clips[ci].count;
function pkOff(ci) {                        // mốc byte [đầu, cuối) của từng frame trong file gói (theo định dạng đang dùng)
  if (PK.off[ci]) return PK.off[ci];
  const c = PK.clips[ci], st = [], en = [];
  if (PK.ext === 'anim') for (const [o, n] of c.anim.r) { st.push(o); en.push(o + n); }
  else { let o = 0; for (const n of c[PK.ext]) { st.push(o); o += n; en.push(o); } }
  return (PK.off[ci] = { st, en, total: en[en.length - 1] });
}
function pkFrames(ci) {                     // số frame đã nhận đủ byte (frame nằm theo thứ tự trong file)
  const { en } = pkOff(ci), g = PK.got[ci] || 0; let n = PK.ready[ci] || 0;
  while (n < pkCount(ci) && en[n] <= g) n++;
  PK.ready[ci] = n; return n;
}
const pkUrl = (ci) => `${PK.base}${PK.ext === 'anim' ? PK.clips[ci].anim.file : `${PK.clips[ci].file}.${PK.ext}.bin`}`;
const RIFF = (n) => new Uint8Array([82, 73, 70, 70, (n + 4) & 255, ((n + 4) >> 8) & 255, ((n + 4) >> 16) & 255, ((n + 4) >>> 24) & 255, 87, 69, 66, 80]);   // 'RIFF' <cỡ> 'WEBP'
function pkBlob(ci, j) {
  const { st, en } = pkOff(ci), part = PK.buf[ci].subarray(st[j], en[j]);
  return PK.ext === 'anim' ? new Blob([RIFF(part.length), part], { type: 'image/webp' }) : new Blob([part], { type: `image/${PK.ext}` });
}
/* Định dạng đang dùng không được (thiếu file, máy không giải mã được): chuyển sang định dạng kế, tải lại từ đầu */
function pkFallback() {
  const fm = pkFormats(), nx = fm[fm.indexOf(PK.ext) + 1];
  if (!nx) return false;
  PK.ext = nx; PK.buf = []; PK.got = []; PK.ready = []; PK.done = []; PK.off = []; PK.fetching.clear(); PK.bad = 0; PK.loaded = 0;
  for (const [, b] of PK.fb) { try { b.close(); } catch (e) { /* bỏ qua */ } }
  PK.fb.clear(); PK.gen = (PK.gen || 0) + 1; pumpPack();
  return true;
}
async function fetchPack(ci) {
  if (PK.fetching.has(ci) || PK.done[ci]) return;
  PK.fetching.add(ci);
  const { total } = pkOff(ci), gen = PK.gen || 0;
  const u8 = PK.buf[ci] || (PK.buf[ci] = new Uint8Array(total));
  let got = PK.got[ci] || 0;
  try {
    const r = await fetch(pkUrl(ci), got ? { headers: { Range: `bytes=${got}-` } } : {});
    if (r.status === 404 || r.status === 403) { PK.fetching.delete(ci); if (!pkFallback()) PK.done[ci] = true; return; }   // không có gói định dạng này
    if (!r.ok) throw new Error(String(r.status));
    if (got && r.status !== 206) got = 0;   // máy chủ không hỗ trợ Range: nhận lại từ đầu
    const take = (chunk) => {
      if ((PK.gen || 0) !== gen) return;   // đã đổi định dạng giữa chừng
      const n = Math.min(chunk.length, total - got);
      if (n > 0) u8.set(chunk.subarray(0, n), got);
      got += n; PK.got[ci] = got;
      const before = PK.ready[ci] || 0, now = pkFrames(ci);
      if (now !== before) { PK.loaded += now - before; if (!raf) raf = requestAnimationFrame(tick); }   // chỉ gọi vẽ khi có thêm frame trọn vẹn
    };
    if (r.body && r.body.getReader) { const rd = r.body.getReader(); for (;;) { const { value, done } = await rd.read(); if (done) break; take(value); } }
    else take(new Uint8Array(await r.arrayBuffer()));
    if ((PK.gen || 0) !== gen) { PK.fetching.delete(ci); return; }
    PK.done[ci] = got >= total;
  } catch (e) { setTimeout(pumpPack, 3000); }   // mạng lỗi: thử lại sau
  PK.fetching.delete(ci); pumpPack();
}
/* Cảnh nào tải trước: cảnh đang xem (hoặc sắp dừng tới), rồi theo thứ tự; tối đa 2 luồng, luồng 2 chỉ để cảnh đang xem không phải chờ */
const pkOn = () => PK && !STATIC && (!canVideo || vid.some((v) => v && v.bad));   // có video chạy được thì không cần gói frame
function pumpPack() {
  if (!pkOn()) return;
  const t = clamp(aimT() / FR) * (N - 1);
  let at = 0; order.forEach((ci, i) => { if (t >= POS[i]) at = i; });
  const seq = [...order.slice(at), ...order.slice(0, at)].filter((ci) => !PK.done[ci]);
  if (!seq.length) return;
  if (PK.fetching.size === 0 || (PK.fetching.size === 1 && !PK.fetching.has(seq[0]))) fetchPack(seq[0]);
}
const aimT = () => (Math.abs(target - current) * (N - 1) > 8 ? target : current);   // vuốt mạnh: nhắm tới chỗ sẽ dừng
/* Frame nét gần nhất (lệch tối đa 3 frame = 0,1 giây phim, không thấy khi đang vuốt) thay cho ảnh nhỏ bị vỡ */
const K = (ci, j) => ci * 1024 + j;
const pkI = (local) => Math.floor((local * PK.fps) / FPS);   // frame chủ → frame trong gói   // khoá số cho frame j của cảnh ci (nhanh hơn chuỗi "ci:j" ở máy yếu)
function pkGet(ci, i) { for (const d of [0, 1, -1, 2, -2, 3, -3]) { const b = i + d >= 0 ? PK.fb.get(K(ci, i + d)) : null; if (b) return b; } return null; }
function pkPump() {
  if (!pkOn()) return;
  ST.pumps++;
  const tOf = (p) => clamp(p / FR) * (N - 1);
  const gK = (k) => POS[order.indexOf(k >> 10)] + ((k & 1023) * FPS) / PK.fps;   // vị trí trên dòng thời gian của khoá k
  const tc = tOf(current), tt = tOf(target), dir = tt >= tc ? 1 : -1, moving = Math.abs(tt - tc) > 0.5;
  /* Vùng giữ bitmap: từ vị trí đang hiện tới chỗ sẽ dừng, cộng 10 frame phía trước, 5 frame phía sau */
  PK.lo = Math.min(tc, tt) - (dir > 0 ? 5 : 10); PK.hi = Math.max(tc, tt) + (dir > 0 ? 10 : 5);
  const inRange = (k) => { const g = gK(k); return g >= PK.lo - 1 && g <= PK.hi + 1; };
  for (const [k, b] of PK.fb) if (!inRange(k)) { PK.fb.delete(k); try { b.close(); } catch (e) { /* bỏ qua */ } }
  if (PK.fb.size > 24) {   // quá 24 bitmap (≈72 MB ở 648×1152): bỏ cái nằm sau xa nhất
    const ks = [...PK.fb.keys()].sort((a, b) => dir * (gK(a) - gK(b)));
    while (PK.fb.size > 24) { const k = ks.shift(); try { PK.fb.get(k).close(); } catch (e) { /* bỏ qua */ } PK.fb.delete(k); }
  }
  /* Hàng đợi giải mã. Một bitmap dùng được cho ±3 frame (pkGet), nên chỉ giải mã cách quãng: bỏ frame đã có bitmap
     (hoặc đang giải mã) trong ±2. Đang chạy thì nhắm các frame sẽ hiện SAU độ trễ giải mã (đo thật, PK.lat),
     vì frame đang hiện thì giải mã xong đã bị lướt qua. */
  const q = [], taken = new Set();
  const R = Math.min(2, Math.round(Math.abs(tt - tc) / 10));   // vuốt chậm: từng frame; vuốt nhanh: cách quãng
  const covered = (ci, j) => { for (let d = -R; d <= R; d++) { const k = K(ci, j + d); if (PK.fb.has(k) || PK.busy.has(k) || taken.has(k)) return true; } return false; };
  const push = (g) => {
    for (const { ci, local } of layers(clamp(g, 0, N - 1))) {
      const j = pkI(local);
      if (j < pkCount(ci) && j < pkFrames(ci) && !covered(ci, j)) { const k = K(ci, j); taken.add(k); q.push([ci, j, k]); }
    }
  };
  if (moving) {
    const kk = MOBILE ? 0.12 : 0.14, skip = Math.ceil(PK.lat / 16.7);
    let c = current;
    for (let n = 1; n <= 30; n++) { c += (target - c) * kk; if (n >= skip) push(tOf(c)); }
    push(tt); for (let d = 4; d <= 12; d += 4) push(tt + dir * d);   // chỗ dừng và phía trước (ngón tay thường kéo tiếp)
  } else {
    push(tc);   // đứng yên: frame đang hiện, rồi hai phía để lần vuốt tới bắt đầu nét
    for (let d = 1; d <= 10; d++) { push(tc + d); if (d <= 5) push(tc - d); }
  }
  for (const [ci, j, k] of q) {
    if (PK.busy.size >= 3) break;
    const blob = pkBlob(ci, j);
    PK.busy.add(k); ST.dec++; const t0 = performance.now();
    createImageBitmap(blob).then((b) => {
      const ms = performance.now() - t0;
      PK.busy.delete(k); ST.ok++; ST.ms += ms; PK.lat = PK.lat * 0.8 + ms * 0.2;   // độ trễ giải mã thực tế (trung bình trượt)
      if (inRange(k)) { PK.fb.set(k, b); ST.acc++; } else b.close();   // vị trí đã đi qua: bỏ
      if (PK.need.has(k)) { lastDrawn = -1; if (!raf) raf = requestAnimationFrame(tick); }   // chỉ vẽ lại khi đúng frame đang cần
      pkPump();   // giải mã tiếp (kể cả lúc đứng yên, khi tick không chạy)
    }, () => {
      PK.busy.delete(k); PK.bad++; setTimeout(pkPump, 50);
      if (PK.bad >= 3) pkFallback();   // máy không giải mã được định dạng này: đổi sang định dạng kế
    });
  }
}

/* ---------- Ảnh tĩnh nét lúc dừng cuộn ----------
   Dừng cuộn: ghim tiến độ về frame gần nhất có ảnh tĩnh (lệch ≤ 3 frame ở 60 fps, không nhìn thấy),
   tải đúng một ảnh AVIF 1080 px (~100 KB) rồi phủ lên canvas. Cuộn tiếp thì ẩn ngay. */
const sharp = document.createElement('img');
sharp.className = 'mg-sharp'; sharp.alt = ''; sharp.decoding = 'async';
card.append(sharp);
let sharpErr = '', sharpUrl = '', sharpReady = '', sharpWant = '', sharpObj = '', sharpBm = null;
/* Hiện ảnh nét: lớp <img> phủ lên (đủ 1080 px) và vẽ luôn vào canvas (bảo hiểm khi WebView xếp lớp khác) */
function showSharp() {
  if (sharpReady !== sharpWant || !sharpBm) return;
  sharp.classList.add('on');
  blit(cv, ctx, sharpBm, 0, 0, sharpBm.width, sharpBm.height, 1); lastDrawn = -1;
  veDbg();
}
/* Tải ảnh tĩnh một lần dạng Blob, giải mã nền (createImageBitmap) rồi mới gắn vào <img>: không giải mã trên luồng chính */
function loadSharp(url) {
  if (sharpUrl === url) return;
  sharpUrl = url;
  fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then(async (blob) => {
    if (sharpUrl !== url) return;
    const b = await createImageBitmap(blob);
    if (sharpUrl !== url) { b.close(); return; }
    if (sharpBm) sharpBm.close();
    sharpBm = b;
    if (sharpObj) URL.revokeObjectURL(sharpObj);
    sharpObj = URL.createObjectURL(blob); sharp.src = sharpObj;
    try { await sharp.decode(); } catch (e) { /* vẫn hiện được qua canvas */ }
    if (sharpUrl !== url) return;
    sharpReady = url; sharpErr = '';
    showSharp();
  }).catch(() => { sharpErr = url; if (sharpUrl === url) sharpUrl = ''; veDbg(); });
}
function sharpOff() { sharpWant = ''; sharp.classList.remove('on'); }
/* Ảnh tĩnh của frame mà cuộn sắp dừng tới: tải trước (không hiện) khi còn cách ≤ 3 frame, để lúc dừng là nét ngay */
function stillUrl(prog) {
  if (STATIC || !metaSt || !Array.isArray(metaSt.clips) || prog >= FR) return null;
  const t = clamp(prog / FR) * (N - 1);
  const L = layers(t); if (L.length !== 1) return null;
  const { ci, local } = L[0]; const sc = metaSt.clips[ci]; if (!sc) return null;
  const step = FPS / (metaSt.fps || 10);
  const j = Math.max(0, Math.min(sc.count - 1, Math.round((local - 1) / step)));   // ảnh tĩnh k khớp sprite frame k*step + 1 (đo PSNR 2026-12-02)
  return { ci, j, step, url: `${metaSt.base || STILL}${sc.prefix}${String(j + 1).padStart(3, '0')}.${metaSt.ext || 'avif'}` };
}
function preRest() { const r = stillUrl(target); if (r) loadSharp(r.url); }
function onRest() {
  if (!STATIC && metaSt && current < FR) {
    const L = layers(clamp(current / FR) * (N - 1));
    if (L.length === 2) {   // dừng giữa đoạn hoà hai cảnh (không có ảnh tĩnh): trôi nhẹ về cảnh gần hơn rồi mới hiện ảnh nét
      const st = POS[order.indexOf(L[1].ci)];
      target = ((L[1].local < XFN / 2 ? st - 1 : st + XFN) / (N - 1)) * FR;
      if (!raf) raf = requestAnimationFrame(tick);
      return;
    }
  }
  const r = stillUrl(current); if (!r) return;
  const { ci, j, step, url } = r;
  const snapped = Math.min(clips[ci].count - 1, j * step + 1);
  const { local } = layers(clamp(current / FR) * (N - 1))[0];
  if (Math.abs(snapped - local) > 0.01) { current = target = ((POS[order.indexOf(ci)] + snapped) / (N - 1)) * FR; lastDrawn = -1; draw(true); updateUI(); }
  sharpWant = url; loadSharp(url); showSharp();
}

/* ---------- Vẽ ---------- */
let target = 0, current = 0, raf = 0, lastDrawn = -1;
let tiltX = 0, tiltY = 0;
function fit() {
  const r = cv.getBoundingClientRect();
  /* Điện thoại: canvas vừa đúng độ phân giải frame (phủ kín khung, ≈1:1), không lớn hơn: ít điểm ảnh phải vẽ, nét như nhau */
  const dpr = PK && metaHs.width ? clamp(Math.max(metaHs.width / r.width, metaHs.height / r.height), 1, Math.min(devicePixelRatio || 1, 2)) : Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
  dcv.width = 48; dcv.height = 60;
  ctx.fillStyle = NEN; ctx.fillRect(0, 0, cv.width, cv.height);
  lastDrawn = -1; draw(true);
}
function blit(c, g, im, sx, sy, sw, sh, alpha) {
  const W = c.width, H = c.height, s = Math.max(W / sw, H / sh);
  const w = sw * s, h = sh * s;
  g.globalAlpha = alpha; g.drawImage(im, sx, sy, sw, sh, (W - w) / 2, (H - h) / 2, w, h); g.globalAlpha = 1;
}
/* Vẽ frame chủ (số thực) của cảnh ci: video nếu đã tua tới, không thì sprite nét, không thì sprite nhỏ (có hoà mờ frame kề) */
function hasSrc(ci, local) {
  if (STATIC || canVideo) return true;
  const i = Math.floor(local);
  if (PK && pkGet(ci, pkI(local))) return true;
  return [HST, LOT].some((T) => T && TIERS.includes(T) && spriteCell(T, ci, i));
}
function drawLayer(c, g, ci, local, alpha) {
  if (STATIC) { if (STATIC_IM) blit(c, g, STATIC_IM, 0, 0, STATIC_IM.naturalWidth, STATIC_IM.naturalHeight, alpha); return; }
  const i = Math.floor(local);
  if (canVideo && seekTo(ci, Math.min(clips[ci].count - 1, local) / FPS)) { const el = vid[ci].el; blit(c, g, el, 0, 0, el.videoWidth, el.videoHeight, alpha); return; }
  if (PK) {
    const pos = (local * PK.fps) / FPS, pi = Math.floor(pos), exact = PK.fb.get(K(ci, pi)), a = exact || pkGet(ci, pi);
    if (a && c === cv && alpha === 1) {   // đo: khung thực sự hiện có đi lùi khi đang cuộn xuôi không
      let shown = pi; for (const d of [0, 1, -1, 2, -2, 3, -3]) if (PK.fb.get(K(ci, pi + d)) === a) { shown = pi + d; break; }
      const g = ci * 1024 + shown;
      if (target > current) { if (ST.lastShow >= 0 && g < ST.lastShow) ST.back++; else if (g === ST.lastShow) ST.same++; else ST.fwd++; }
      ST.lastShow = g;
    }
    if (a) {
      if (exact) ST.pk++; else ST.pkNear++;
      /* hoà ảnh nét gần nhất phía trước (ai ≤ pos) với ảnh nét gần nhất phía sau (bi > pos) theo khoảng cách,
         để hình đổi dần ở mọi lần làm mới như bản cũ (không giữ một khung rồi nhảy); cách nhau quá 6 frame thì thôi hoà */
      let lo = null, li = 0, hi = null, hj = 0;
      for (let d = 0; d <= 5 && !lo; d++) { const x = pi - d >= 0 ? PK.fb.get(K(ci, pi - d)) : null; if (x) { lo = x; li = pi - d; } }
      for (let d = 1; d <= 6 && !hi; d++) { const x = PK.fb.get(K(ci, pi + d)); if (x) { hi = x; hj = pi + d; } }
      if (lo && hi && hj - li <= 6) {
        blit(c, g, lo, 0, 0, lo.width, lo.height, alpha);
        const f = (pos - li) / (hj - li);
        if (f > 0.02) blit(c, g, hi, 0, 0, hi.width, hi.height, alpha * f);
      } else blit(c, g, a, 0, 0, a.width, a.height, alpha);
      return;
    }
  }
  for (const T of [HST, LOT]) {
    if (!T || !TIERS.includes(T)) continue;
    const a = spriteCell(T, ci, i);
    if (!a) continue;
    if (c === cv) { if (T === LOT) ST.lo++; else ST.hi++; }
    blit(c, g, a.im, a.sx, a.sy, a.sw, a.sh, alpha);
    const f = (local * T.fps) / FPS - Math.floor((local * T.fps) / FPS);
    const b = f > 0.03 ? spriteCell(T, ci, i + Math.ceil(FPS / T.fps)) : null;
    if (b && (b.sx !== a.sx || b.sy !== a.sy || b.im !== a.im)) blit(c, g, b.im, b.sx, b.sy, b.sw, b.sh, alpha * f);
    return;
  }
}
function layers(t) {
  if (STATIC) return [{ ci: 0, local: 0, alpha: 1 }];
  const out = [];
  order.forEach((ci, i) => {
    const st = POS[i], cnt = clips[ci].count;
    if (t >= st && t < st + cnt) out.push({ ci, local: t - st, alpha: i > 0 && t < st + XFN ? clamp((t - st + 1) / (XFN + 1)) : 1 });
  });
  return out;
}
let lastDepth = -1;
function draw(force) {
  const t = clamp(current / FR) * (N - 1);
  if (!force && Math.abs(t - lastDrawn) < 0.02) return;
  lastDrawn = t;
  const L = layers(t);
  if (!L.length) return;
  const dir = target >= current ? 1 : -1;
  if (HST && TIERS.includes(HST)) warm(HST, sheetKeys(HST, L, dir), 4);
  if (LOT) warm(LOT, sheetKeys(LOT, L, dir), 6);
  if (PK) { PK.need.clear(); for (const { ci, local } of L) { const i = pkI(local); PK.need.add(K(ci, i)); PK.need.add(K(ci, i + 1)); } }
  if (!L.every(({ ci, local }) => hasSrc(ci, local))) { lastDrawn = -1; return; }   // chưa có ảnh: giữ khung cũ, không nháy nền trống
  ctx.fillStyle = NEN; ctx.fillRect(0, 0, cv.width, cv.height);
  for (const { ci, local, alpha } of L) drawLayer(cv, ctx, ci, local, alpha);
  if (MOBILE) return;   // điện thoại không có lớp sâu (video đã phủ kín)
  const m = L[L.length - 1], j = Math.floor(m.local / 3);
  if (j !== lastDepth) { lastDepth = j; dctx.fillStyle = NEN; dctx.fillRect(0, 0, dcv.width, dcv.height); drawLayer(dcv, dctx, m.ci, m.local, 1); }
}

/* Chú thích + ✓ phiếu theo mốc cảnh; cuối hero: video phóng to mờ dần, tô miến zoom vào giữa */
const dbg = document.createElement('div');
dbg.style.cssText = 'position:fixed;right:6px;bottom:calc(6px + env(safe-area-inset-bottom));z-index:99;font:10px/1.2 monospace;background:rgba(0,0,0,.55);color:#fff;padding:3px 6px;border-radius:6px;pointer-events:none;white-space:pre';
if (location.hash.includes('debug')) document.body.append(dbg);
/* Chạm 3 lần vào tiêu đề hero để bật/tắt dòng chẩn đoán (điện thoại không sửa được #debug trên link) */
{ let taps = 0, tT = 0; const h1 = document.querySelector('.mg-intro h1') || document.querySelector('h1');
  h1 && h1.addEventListener('click', () => { const now = performance.now(); taps = now - tT < 600 ? taps + 1 : 1; tT = now; if (taps >= 3) { taps = 0; dbg.isConnected ? dbg.remove() : document.body.append(dbg); veDbg(); } }); }
function veDbg() {
  if (!dbg.isConnected) return;
  const t = clamp(current / FR) * (N - 1); let at = 0; order.forEach((ci, i) => { if (t >= POS[i]) at = i; });
  const ci = order[at], v = vid[ci];
  const vs = !canVideo ? 'video:không' : !v ? 'video:chưa tạo' : `video:rs${v.el.readyState} ${v.bad ? 'HỎNG' : v.ok ? 'OK' : 'chờ'}${v.noPlay ? ' noPlay' : ''}${v.el.paused ? '' : ' ▶'}${v.unlockDone ? ' mở' : ' khoá'}`;
  dbg.textContent = `${vs} | ảnh nét:${sharp.classList.contains('on') ? 'ON' : 'off'}${sharpErr ? ' LỖI ' + sharpErr.split('/').pop() : ''} ${sharpUrl.split('/').pop()} avif:${avifOK ? 1 : 0} | lo:${LOT ? LOT.loaded : '-'} hi:${PK ? `gói ${PK.loaded}f ${PK.fb.size}bm ${PK.ext}` : HST ? HST.loaded + '/' + HST.ext : '-'} | ${MOBILE ? 'ĐT' : 'PC'} ${innerWidth}×${innerHeight} dpr${devicePixelRatio} ${(navigator.userAgent.match(/iPhone OS [\d_]+|Android [\d.]+|CriOS|Safari/g) || []).join(' ')}`;
}
/* Ghi style chỉ khi giá trị đổi: mỗi lần ghi bắt trình duyệt tính lại style cho cả cây con */
const ST = { back: 0, same: 0, fwd: 0, lastShow: -1, pk: 0, pkNear: 0, hi: 0, lo: 0, dec: 0, ok: 0, acc: 0, ms: 0, ticks: 0, pumps: 0 };   // đếm khung theo nguồn vẽ (chẩn đoán)
const sty = (el, k, v) => { const c = el.__s || (el.__s = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } };
let lastE = -1;
function capText(k) { const c = caps.find((x) => x.dataset.k === k); return c ? [c.querySelector('b').textContent, c.querySelector('small').textContent] : [k, '']; }
function updateGame() {
  if (!game.box || !game.el.length) return;
  let got = 0, on = -1;
  segs.forEach((s, i) => { const len = s.b - s.a; if (current >= s.a + len * 0.45) got = i + 1; if (current >= s.a && current < s.b) on = i; });
  const done = current >= FR - 0.004, started = target > 0.004 || current > 0.004;
  sty(game.fill, 'transform', `scaleX(${clamp(current / (FR - 0.004)).toFixed(3)})`);
  if (got !== game.got) {
    game.el.forEach((el, i) => el.classList.toggle('got', i < got));
    if (got > game.got && game.got >= 0) {   // vừa "nhặt" được: ô nảy lên, số đếm nhảy, rung nhẹ (Android)
      const el = game.el[got - 1]; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      game.count.classList.remove('bump'); void game.count.offsetWidth; game.count.classList.add('bump');
      try { navigator.vibrate && navigator.vibrate(12); } catch (e) { /* bỏ qua */ }
    }
    game.count.firstElementChild.textContent = String(got);
    game.got = got;
  }
  if (on !== game.on) { game.el.forEach((el, i) => el.classList.toggle('on', i === on && i >= got)); game.on = on; }
  const state = done ? 'done' : !started ? 'start' : `k${on}`;
  if (state !== game.state) {
    game.state = state;
    game.box.classList.toggle('started', started);
    game.box.classList.toggle('done', done);
    mg.classList.toggle('playing', started && !done);   // đang chơi: ẩn dòng nhỏ phía trên cho lộ video
    if (done) {
      game.name.textContent = 'Xong! Tô miến của bạn đây';
      if (game.cta) { game.cta.classList.remove('go'); void game.cta.offsetWidth; game.cta.classList.add('go'); }
    } else if (!started) {
      game.name.textContent = 'Vuốt lên để thả nguyên liệu';
    } else if (on >= 0) {
      game.name.textContent = capText(segs[on].k)[0];
    }
  }
}
function updateUI() {
  veDbg();
  if (MOBILE) updateGame();
  segs.forEach((s, i) => { if (dots[i]) { dots[i].classList.toggle('on', current >= s.a && current < s.b); dots[i].classList.toggle('done', current >= s.b); } });
  for (const s of segs) {
    const len = s.b - s.a;
    const on = current >= s.a + len * 0.15 && current <= s.b - len * 0.12;
    const tick = current >= s.a + len * 0.45;
    for (const c of caps) if (c.dataset.k === s.k) c.classList.toggle('on', on);
    for (const l of lines) if (l.dataset.k === s.k) l.classList.toggle('on', tick);
  }
  const e = clamp((current - FR) / (1 - FR));
  const vel = MOBILE ? 0 : clamp((target - current) * 90, -6, 6);   // điện thoại: không nghiêng theo tốc độ (đỡ tính lại lớp 3D mỗi khung)
  const z = easeOutCubic(e);
  const fade = 1 - z;
  if (MOBILE && e === 0 && lastE === 0) return;   // đang ở phần video: phần zoom tô miến không đổi, khỏi ghi
  lastE = e;
  sty(card, 'transform', MOBILE && e === 0 ? 'none' : `rotateX(${((tiltX - vel) * fade).toFixed(2)}deg) rotateY(${(tiltY * fade).toFixed(2)}deg) scale(${(1 + z * 0.35).toFixed(3)}) translateY(${(-z * 6).toFixed(2)}%)`);
  sty(card, 'opacity', String(1 - clamp((e - 0.18) / 0.42)));
  sty(glow, 'opacity', String(clamp((e - 0.1) / 0.3) * 0.9));
  if (MOBILE && intro) sty(intro, 'opacity', String(1 - clamp((e - 0.12) / 0.25)));   // màn cuối: nhường chỗ cho tô miến
  sty(glow, 'transform', `scale(${(0.6 + 0.6 * z).toFixed(3)})`);
  const t = easeOutCubic(clamp((e - 0.12) / 0.6));
  sty(topview, 'opacity', String(clamp((e - 0.14) / 0.22)));
  sty(topview, 'transform', `translate(-50%, -50%) scale(${(0.55 + 0.45 * t).toFixed(3)}) translateY(${(40 * (1 - t)).toFixed(1)}px) rotate(${(-5 + 5 * t).toFixed(2)}deg)`);
  sty(topImg, 'transform', `scale(${(1.22 - 0.22 * easeOutCubic(clamp((e - 0.2) / 0.8))).toFixed(3)})`);   // ảnh tô tự lùi dần: cảm giác máy quay tiến vào
  topview.classList.toggle('live', e > 0.9);
  tags.forEach((tg, i) => {
    const tt = easeOutBack(clamp((e - 0.55 - i * 0.06) / 0.25));
    sty(tg, 'opacity', String(clamp(tt * 2)));
    sty(tg, 'transform', `scale(${(0.5 + 0.5 * tt).toFixed(3)}) rotate(${tagTilt(i)}deg)`);
  });
  sty(figcap, 'opacity', String(clamp((e - 0.7) / 0.2)));
  for (const s of stamps) s.classList.toggle('on', e > 0.65);
}
let lastT = 0;
function tick(ts) {
  raf = 0; ST.ticks++;
  const dt = lastT ? Math.min(100, ts - lastT) : 16.7; lastT = ts;
  const k = 1 - Math.pow(MOBILE ? 0.88 : 0.86, dt / 16.7);   // quán tính ngắn để hình bám tay (video chạy đã mượt sẵn)
  const diff = target - current;
  const settled = Math.abs(diff) < 0.0005;
  if (settled) { current = target; lastT = 0; } else { current += diff * k; raf = requestAnimationFrame(tick); }
  let playing = vid.some((v) => v && !v.bad && !v.el.paused);
  if (settled && playing) { vid.forEach((v) => { if (v && !v.el.paused) v.el.pause(); }); playing = false; }   // tới nơi: dừng video, không để treo
  if (PK) { pkPump(); pumpPack(); }
  draw(playing); updateUI();
  if (playing && !raf) raf = requestAnimationFrame(tick);   // video đang chạy tới: vẽ tiếp từng frame
  if (settled) onRest(); else if (Math.abs(diff) < 3 / N) preRest();
  /* video đang tua dở thì vẽ lại khi xong ('seeked' gọi tick), không cần vòng lặp */
}
let maxScroll = 1;
function onScroll() {
  const r = scene.getBoundingClientRect();
  const nt = clamp(-r.top / maxScroll);
  if (Math.abs(nt - target) > 1e-4) sharpOff();
  target = nt;
  cue.classList.toggle('off', target > 0.03);
  if (sticky) sticky.classList.toggle('on', scrollY > scene.offsetHeight - innerHeight * 0.4 && !dialog.open);
  if (!raf) raf = requestAnimationFrame(tick);
}
function onPointer(ev) {
  if (ev.pointerType && ev.pointerType !== 'mouse') return;
  const r = stageWrap.getBoundingClientRect();
  tiltY = ((ev.clientX - r.left) / r.width - 0.5) * 10;
  tiltX = -((ev.clientY - r.top) / r.height - 0.5) * 7;
  if (!raf) raf = requestAnimationFrame(tick);
}
function onLeave() { tiltX = tiltY = 0; if (!raf) raf = requestAnimationFrame(tick); }
function measure() { maxScroll = Math.max(1, scene.offsetHeight - pin.offsetHeight); }

function start() {
  measure();
  if (reduce) {
    target = current = 1;
    cue.classList.add('off');
    fit(); updateUI();
    return;
  }
  fit(); updateUI(); loadAll();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { measure(); fit(); onScroll(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onScroll(); });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stageWrap.addEventListener('pointermove', onPointer);
    stageWrap.addEventListener('pointerleave', onLeave);
  }
  onScroll();
}

/* ---------- Nhãn trên tô ↔ dòng trên phiếu ---------- */
const mark = (k, on) => { for (const l of lines) if (l.dataset.k === k) l.classList.toggle('hl', on); for (const tg of tags) if (tg.dataset.k === k) tg.classList.toggle('hl', on); };
tags.forEach((tg) => {
  tg.addEventListener('mouseenter', () => mark(tg.dataset.k, true));
  tg.addEventListener('mouseleave', () => mark(tg.dataset.k, false));
  tg.addEventListener('click', () => { const on = !tg.classList.contains('hl'); tags.forEach((o) => mark(o.dataset.k, false)); mark(tg.dataset.k, on); });
});

/* ---------- Giá, phân loại, đặt mua ---------- */
let variant = 0;
function refreshPrice() {
  const v = GIA[variant];
  $$('[data-price]').forEach((el) => (el.textContent = fmt(v.price)));
  $$('[data-unit]').forEach((el) => (el.textContent = fmt(Math.round(v.price / v.boxes))));
  $$('[data-label]').forEach((el) => (el.textContent = v.label));
  $$('[data-n]').forEach((c) => { const on = Number(c.dataset.n) === variant; c.classList.toggle('is-active', on); c.setAttribute('aria-pressed', String(on)); });
}
let toastEl, toastT;
function toast(msg) {
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'mg-toast'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600);
}
document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-n]');
  if (chip) { variant = Number(chip.dataset.n); refreshPrice(); return; }
  if (e.target.closest('.js-buy')) {
    refreshPrice();
    if (typeof dialog.showModal === 'function') { dialog.showModal(); sticky && sticky.classList.remove('on'); }
    else $('#mua').scrollIntoView({ behavior: 'smooth' });
    return;
  }
  const act = e.target.closest('.js-zalo, .js-goi');
  if (act && act.getAttribute('href') === '#') { e.preventDefault(); toast(`Bản xem thử: chưa gắn ${act.dataset.canNoiDung}.`); }
});
dialog.addEventListener('close', onScroll);

/* ---------- Các khối dưới hero hiện dần khi cuộn tới ---------- */
function reveal() {
  const items = $$('.mg-ngon__item, .mg-pha li, .mg-that li, .mg-camket li, .mg-mua__box');
  if (reduce || !('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('in')); return; }
  mg.classList.add('js');
  const io = new IntersectionObserver((ens) => ens.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
  items.forEach((el) => io.observe(el));
}

refreshPrice(); start(); reveal();
/* chẩn đoán khi cần: __mg() trong console */
window.__mg = () => ({ canVideo, FPS, N, current, target, st: ST, tc: +(clamp(current / FR) * (N - 1)).toFixed(1), tt: +(clamp(target / FR) * (N - 1)).toFixed(1), L: layers(clamp(current / FR) * (N - 1)).map((l) => `${l.ci}:${l.local.toFixed(1)}`).join(' '), fbk: PK ? [...PK.fb.keys()].map((k) => `${k >> 10}:${k & 1023}`).join(' ') : '', busy: PK ? [...PK.busy].map((k) => `${k >> 10}:${k & 1023}`).join(' ') : '', sharp: { want: sharpWant.split('/').pop(), ready: sharpReady.split('/').pop(), url: sharpUrl.split('/').pop(), err: sharpErr, on: sharp.classList.contains('on') }, pk: PK && { ext: PK.ext, frames: PK.loaded, bm: PK.fb.size, done: PK.done.filter(Boolean).length }, tiers: TIERS.map((T) => T.base), vid: vid.map((v) => v && { seeking: v.seeking, ok: v.ok, stall: v.stall, bad: v.bad, t: v.el.currentTime, rs: v.el.readyState }) });
