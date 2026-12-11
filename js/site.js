/* Landing Miến gà trên Polome (phương án B): giá theo Polome, chọn phân loại, nút mua, thanh dính, cuộn review, ảnh màn đầu tự đổi, chữ hiện dần.
   Trên polome.vn nút mua cho đúng phân loại vào giỏ rồi mở /gio-hang; nơi khác (bản xem thử) mở trang sản phẩm. */
{
  const ID = 1, URL_SP = 'https://polome.vn/san-pham/mien-ga-say-thang-hoa-masterchef-pham-tuan-hai',
    GIA = [435000, 780000, 390000], SO = [6, 12, 6],
    NGAN = ['1 thùng', '2 thùng', 'thùng hộp mới'], DAI = ['1 thùng · 6 hộp', '2 thùng · 12 hộp', 'Thùng 6 hộp mẫu mới'],
    that = /(^|\.)polome\.vn$/.test(location.hostname), tien = (n) => n.toLocaleString('vi-VN') + '₫';
  const MG = window.MG = { ID, URL_SP, GIA, SO, NGAN, DAI, tien, chon: 0, nghe: [],
    datChon(v, tu) {
      if (v === MG.chon && tu !== 'dau') return; MG.chon = v;
      document.querySelectorAll('[data-gia-chon]').forEach((e) => { e.textContent = tien(GIA[v]); });
      document.querySelectorAll('[data-ten-dai]').forEach((e) => { e.textContent = `${DAI[v]} · ${tien(GIA[v] / SO[v])} một hộp`; });
      document.querySelectorAll('[data-ten-chon]').forEach((e) => { e.textContent = NGAN[v]; });
      const r = document.querySelector(`#mua input[value="${v}"]`); if (r) r.checked = true;
      MG.nghe.forEach((f) => f !== tu && f(v));
    } };

  /* Nút mua: data-mua="0|1|2" hoặc "chon" (phân loại đang chọn) */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-mua]'); if (!a || !that) return; e.preventDefault();
    const v = a.dataset.mua === 'chon' ? MG.chon : +a.dataset.mua;
    try { const L = JSON.parse(localStorage.getItem('cart') || '[]'), co = L.find((x) => x.id == ID && x.v == v); if (co) co.q += 1; else L.push({ id: String(ID), v, q: 1 }); localStorage.setItem('cart', JSON.stringify(L)); location.href = '/gio-hang'; }
    catch { location.href = URL_SP; }
  });
  document.querySelectorAll('#mua input').forEach((r) => r.addEventListener('change', () => MG.datChon(+r.value)));

  /* Thanh dính: hiện khi màn đầu đã cuộn qua */
  const dinh = document.querySelector('#dinh'), man = document.querySelector('#man');
  if (dinh && man) new IntersectionObserver((L) => { const len = !L[0].isIntersecting; dinh.classList.toggle('len', len); dinh.inert = !len; }, { threshold: 0 }).observe(man);

  /* Cuộn ngang review bằng nút và phím mũi tên */
  document.querySelectorAll('[data-cuon]').forEach((b) => b.addEventListener('click', () => {
    const ul = b.closest('section').querySelector('.cuon'), li = ul.querySelector('li'); if (!li) return;
    ul.scrollBy({ left: +b.dataset.cuon * (li.getBoundingClientRect().width + 12), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }));
  document.querySelectorAll('.cuon').forEach((ul) => ul.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
    ul.closest('section').querySelector(`[data-cuon="${e.key === 'ArrowLeft' ? -1 : 1}"]`).click();
  }));

  /* Câu hỏi chờ shop trả lời: chỉ hiện ở bản xem thử, không bao giờ hiện trên polome.vn */
  if (!that) document.querySelectorAll('[data-hoi]').forEach((e) => { e.hidden = false; });

  MG.datChon(0, 'dau');
}
/* Màn đầu: ba ảnh chụp thật đổi mỗi 6 giây, có nút dừng và vạch chọn ảnh. Máy đặt giảm chuyển động thì đứng yên. */
{
  const anh = [...document.querySelectorAll('.hb .anh img')], cham = [...document.querySelectorAll('.hb .cham button')], nut = document.querySelector('#man .dung');
  let i = 0, dung = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nap = (j) => { const a = anh[j % anh.length]; if (a && a.dataset.src) { a.srcset = a.dataset.srcset; a.src = a.dataset.src; delete a.dataset.src; delete a.dataset.srcset; } };   // ảnh 2, 3 chỉ tải khi sắp tới lượt
  const hien = (x) => { i = x; nap(x); nap(x + 1); anh.forEach((a, j) => a.classList.toggle('on', j === x)); cham.forEach((c, j) => c.setAttribute('aria-current', j === x)); };
  addEventListener('load', () => setTimeout(() => nap(1), 3000), { once: true });
  cham.forEach((c, j) => c.addEventListener('click', () => hien(j)));
  nut.setAttribute('aria-pressed', dung);
  nut.addEventListener('click', () => { dung = !dung; nut.setAttribute('aria-pressed', dung); nut.setAttribute('aria-label', dung ? 'Cho ảnh tự đổi lại' : 'Dừng ảnh tự đổi'); });
  setInterval(() => { if (!dung && !document.hidden && !document.querySelector('#dinh.len')) hien((i + 1) % anh.length); }, 6000);
}
/* Chữ của bốn màn ảnh lớn hiện dần khi cuộn tới (CSS chỉ ẩn khi có class js) */
{
  document.documentElement.classList.add('js');
  const io = new IntersectionObserver((L) => L.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('thay'); io.unobserve(e.target); } }), { threshold: .25 });
  document.querySelectorAll('.tam').forEach((t) => io.observe(t));
}
