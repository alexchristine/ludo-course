// Lightbox for feedback screenshots and certificate images
const lb = document.getElementById('lb');
document.querySelectorAll('.zoom').forEach(b => b.addEventListener('click', () => {
  if (!lb || !lb.showModal) { window.open(b.dataset.src, '_blank'); return; }
  lb.querySelector('img').src = b.dataset.src;
  lb.showModal();
}));
if (lb) lb.addEventListener('click', e => { if (e.target === lb || e.target.tagName === 'IMG') lb.close(); });

// Copy certificate link
document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => {
  const t = b.textContent;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Đã sao chép'; }
  catch { prompt('Sao chép đường dẫn:', b.dataset.copy); }
  setTimeout(() => { b.textContent = t; }, 1800);
}));

// Certificate search
const q = document.getElementById('q');
if (q) {
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  const items = [...document.querySelectorAll('#list li')].map(li => [li, norm(li.dataset.q)]);
  const empty = document.getElementById('empty');
  const run = () => {
    const v = norm(q.value.trim());
    let n = 0;
    items.forEach(([li, t]) => { const ok = !v || t.includes(v); li.hidden = !ok; if (ok) n++; });
    empty.hidden = n > 0;
  };
  q.addEventListener('input', run);
  const p = new URLSearchParams(location.search).get('q');
  if (p) { q.value = p; run(); }
}

// Feedback filter by cohort
document.querySelectorAll('.chip').forEach(ch => ch.addEventListener('click', () => {
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === ch));
  const k = ch.dataset.k;
  document.querySelectorAll('.q').forEach(q => { q.hidden = k !== 'all' && q.dataset.k !== k; });
}));
