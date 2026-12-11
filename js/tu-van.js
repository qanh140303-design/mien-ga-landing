/* Form "để lại số" và đánh giá lấy trực tiếp từ Polome. File này giống nhau ở mọi landing đặt trên polome.vn.
   - Form #tu-van gửi số tới cổng "Gọi lại cho tôi" có sẵn của Polome: POST /api/cskh/callback { phone, productId, page }. data-sp trên form là mã sản phẩm khách đang xem.
   - <ul data-danh-gia="15,24">: thêm đánh giá đã duyệt trên Polome của các sản phẩm đó vào đầu danh sách. Chưa có đánh giá thì không thêm gì.
   - Ngoài polome.vn (bản xem thử) không gửi gì đi, và báo rõ cho người xem. */
(() => {
  const that = /(^|\.)polome\.vn$/.test(location.hostname), $ = (s, g = document) => g.querySelector(s), API = '/api/cskh', GIO = '8:00 đến 22:00'; document.documentElement.classList.toggle('xem-thu', !that);

  const f = $('#tu-van form'); if (f) {
    const o = f.elements.phone, loi = $('[role=alert]', f), nut = $('button', f), chu = nut.textContent, bao = (t) => { loi.textContent = t; loi.hidden = !t; o.setAttribute('aria-invalid', !!t); }, so = (v) => { const d = v.replace(/\D/g, ''); return d.startsWith('84') && d.length === 11 ? '0' + d.slice(2) : d; };
    o.addEventListener('input', () => { if (!loi.hidden) bao(''); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const phone = so(o.value); if (!/^0\d{9}$/.test(phone)) { bao('Số điện thoại cần đủ 10 số, bắt đầu bằng 0.'); o.focus(); return; }
      bao(''); nut.disabled = true; nut.textContent = 'Đang gửi…';
      try {
        let loiNhan = `Shop sẽ gọi số ${phone.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3')} trong giờ ${GIO}. Ngoài giờ, shop gọi vào sáng hôm sau.`;
        if (that) { const r = await fetch(API + '/callback', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, productId: f.dataset.sp || '', page: location.pathname }) }), j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw Error(j.msg || ''); if (j.msg) loiNhan = j.msg; }
        else { await new Promise((z) => setTimeout(z, 400)); loiNhan = 'Đây là bản xem thử nên số chưa được gửi đi. Khi trang chạy trên polome.vn, shop nhận số ngay trong mục gọi lại.'; }
        const x = $('#tu-van .xong'); $('p', x).textContent = loiNhan; f.hidden = true; x.hidden = false; $('h3', x).focus();
      } catch (er) { bao((er.message && !/fetch|network|load failed/i.test(er.message) ? er.message : 'Chưa gửi được.') + ' Bạn gọi 0393 266 266 giúp shop nhé.'); nut.disabled = false; nut.textContent = chu; }
    });
  }

  if (!that) document.querySelectorAll('[data-cho]').forEach((e) => { e.hidden = false; e.closest('section').hidden = false; });   // ô nhắc chỗ còn thiếu nội dung: chỉ hiện ở bản xem thử
  const ul = $('[data-danh-gia]'); if (ul && that) new IntersectionObserver((L, q) => {
    if (!L[0].isIntersecting) return; q.disconnect(); Promise.all(ul.dataset.danhGia.split(',').map((i) => fetch(`${API}/reviews?productId=${i}`, { credentials: 'same-origin' }).then((r) => r.json()).catch(() => ({ list: [] })))).then((K) => {
      const L2 = K.flatMap((k) => k.list || []).filter((r) => r.text && r.stars).sort((a, b) => b.createdAt - a.createdAt).slice(0, 12); if (!L2.length) return;
      ul.prepend(...L2.map((r) => { const li = document.createElement('li'), p = document.createElement('p'), s = document.createElement('span'), d = new Date(+r.createdAt); p.textContent = r.text; s.textContent = `${r.name}, ${d.toLocaleDateString('vi-VN')}. ${r.stars} sao${r.verified ? ', đã mua tại Polome' : ', trên Polome'}`; li.append(p, s); return li; }));
      const k = ul.closest('section'); k.hidden = false; const c = K.reduce((a, x) => a + (x.count || 0), 0), n = $('[data-polome]', k); if (n && c) { n.textContent = `${c} đánh giá trên Polome, trung bình ${(K.reduce((a, x) => a + (x.avg || 0) * (x.count || 0), 0) / c).toFixed(1).replace('.', ',')}/5.`; n.hidden = false; }
    });
  }, { rootMargin: '700px' }).observe(ul.closest('section').hidden ? ul.closest('section').previousElementSibling : ul);
})();
