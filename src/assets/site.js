// Chuyển động lấy từ ludo-motion.js (chuyển thể ui-motion-kit), nạp tại đây để không phải sửa từng trang.
// Không nạp được thì trang vẫn chạy như cũ, không có chuyển động.
(() => {
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = '/assets/ludo-motion.css';
  document.head.appendChild(css);
  const js = document.createElement('script');
  js.src = '/assets/ludo-motion.js';
  js.onload = () => init(window.LudoMotion);
  js.onerror = () => init(null);
  document.head.appendChild(js);
})();

function init(M) {

// Lightbox for feedback screenshots and certificate images (bật lên kiểu ScalePop)
const lb = document.getElementById('lb');
if (lb) lb.classList.add('lm-pop');
const pop = lb && lb.showModal && M ? M.popDialog(lb, lb.querySelector('img')) : null;
document.querySelectorAll('.zoom').forEach(b => b.addEventListener('click', () => {
  if (!lb || !lb.showModal) { window.open(b.dataset.src, '_blank'); return; }
  lb.querySelector('img').src = b.dataset.src;
  pop ? pop.open() : lb.showModal();
}));
if (lb) lb.addEventListener('click', e => {
  if (e.target === lb || e.target.tagName === 'IMG' || e.target.closest('form')) {
    e.preventDefault();
    pop ? pop.close() : lb.close();
  }
});

// Copy certificate link: dấu tích tự vẽ + "Đã sao chép"
document.querySelectorAll('[data-copy]').forEach(b => {
  if (M) { M.copyButton(b, () => b.dataset.copy); return; }
  b.addEventListener('click', async () => {
    const t = b.textContent;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Đã sao chép'; }
    catch { prompt('Sao chép đường dẫn:', b.dataset.copy); }
    setTimeout(() => { b.textContent = t; }, 1800);
  });
});

// Nút lún nhẹ khi nhấn, bật lại bằng lò xo
if (M) document.querySelectorAll('.btn:not([data-copy]), .chip').forEach(b => M.pressScale(b, 0.04));

// Certificate search
const q = document.getElementById('q');
if (q) {
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  const items = [...document.querySelectorAll('#list li')].map(li => [li, norm(li.dataset.q)]);
  const empty = document.getElementById('empty');
  let timer = 0, wasEmpty = false, first = true;
  const run = () => {
    const v = norm(q.value.trim());
    let n = 0;
    items.forEach(([li, t]) => {
      const ok = !v || t.includes(v);
      const was = li.hidden;
      li.hidden = !ok;
      if (ok) { n++; if (M && was && !first) M.enter(li, Math.min(0.15, n * 0.02), 6); }
    });
    clearTimeout(timer);
    if (n) { empty.hidden = true; wasEmpty = false; }
    else if (!wasEmpty) {
      // chờ người gõ dừng tay rồi mới báo "không tìm thấy"
      timer = setTimeout(() => { empty.hidden = false; wasEmpty = true; if (M) M.noResults(empty); }, first ? 0 : 300);
    }
    first = false;
  };
  q.addEventListener('input', run);
  const p = new URLSearchParams(location.search).get('q');
  if (p) q.value = p;
  run();
}

// Feedback filter by cohort: khối mực trượt tới khoá đang chọn, thẻ mới hiện ra nhẹ nhàng
document.querySelectorAll('.chips').forEach(group => {
  const chips = [...group.querySelectorAll('.chip')];
  const cards = [...group.parentNode.querySelectorAll('.q')];
  chips.forEach(c => c.setAttribute('aria-pressed', c.classList.contains('on')));
  const move = M ? M.pill(group, b => b.classList.contains('on')) : null;
  chips.forEach(ch => ch.addEventListener('click', () => {
    chips.forEach(c => { c.classList.toggle('on', c === ch); c.setAttribute('aria-pressed', c === ch); });
    if (move) move();
    const k = ch.dataset.k;
    let n = 0;
    cards.forEach(card => {
      const was = card.hidden;
      card.hidden = k !== 'all' && card.dataset.k !== k;
      if (!card.hidden && M) M.enter(card, Math.min(0.24, 0.04 * n++), was ? 10 : 4);
    });
  }));
});
}
