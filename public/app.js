// KAYAC oylama - istemci mantigi
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const galleryEl = $('gallery');
  const leaderboardEl = $('leaderboard');
  const emptyHintEl = $('emptyHint');
  const totalVotesEl = $('totalVotes');
  const voteStatusEl = $('voteStatus');

  let state = { images: [], hasVoted: false, votedFor: null, totalVotes: 0 };

  // HTML kacis (XSS korumasi)
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function toast(msg, isError) {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast show' + (isError ? ' error' : '');
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.className = 'toast'; }, 3200);
  }

  // ---------- Render ----------
  function render() {
    const imgs = state.images.slice();
    const total = imgs.reduce((a, b) => a + (b.votes || 0), 0);
    totalVotesEl.textContent = total + ' oy';

    voteStatusEl.textContent = state.hasVoted ? '✓ Oyunu kullandın' : 'Bir görsele oy ver';

    // Siralama (canli)
    emptyHintEl.hidden = imgs.length > 0;
    leaderboardEl.innerHTML = imgs.map((img, i) => {
      const mine = state.votedFor === img.id ? ' mine' : '';
      return `
        <li class="lb-item${mine}" data-id="${img.id}">
          <span class="lb-rank">${i + 1}</span>
          <img class="lb-thumb" src="/uploads/${esc(img.filename)}" alt="" loading="lazy" />
          <span class="lb-meta">
            <span class="lb-name">${esc(img.name)}</span>
            <span class="lb-school">${esc(img.school)}</span>
          </span>
          <span class="lb-votes">${img.votes} <small>oy</small></span>
        </li>`;
    }).join('');

    // Galeri
    galleryEl.innerHTML = imgs.map((img) => {
      const mine = state.votedFor === img.id;
      let btn;
      if (state.hasVoted) {
        btn = mine
          ? `<button class="btn-vote voted" disabled>✓ Oyun</button>`
          : `<button class="btn-vote" disabled>Oy verildi</button>`;
      } else {
        btn = `<button class="btn-vote" data-vote="${img.id}">Oy Ver</button>`;
      }
      return `
        <div class="tile${mine ? ' mine' : ''}">
          <img class="tile-img" src="/uploads/${esc(img.filename)}" alt="${esc(img.name)} görseli"
               loading="lazy" data-full="/uploads/${esc(img.filename)}" />
          <div class="tile-body">
            <span class="tile-name">${esc(img.name)}</span>
            <span class="tile-school">${esc(img.school)}</span>
            <div class="tile-foot">
              <span class="tile-votes">${img.votes} oy</span>
              ${btn}
            </div>
          </div>
        </div>`;
    }).join('');
  }

  // ---------- Oylama ----------
  async function vote(imageId) {
    try {
      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageId }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.votedFor) { state.hasVoted = true; state.votedFor = data.votedFor; render(); }
        toast(data.error || 'Oy verilemedi.', true);
        return;
      }
      state.hasVoted = true;
      state.votedFor = data.votedFor;
      // Yerel olarak +1 (SSE zaten guncel halini gonderecek)
      const img = state.images.find((x) => x.id === data.votedFor);
      if (img) img.votes += 1;
      sortImages();
      render();
      toast('Oyun kaydedildi! Teşekkürler 🦂');
    } catch (e) {
      toast('Bağlantı hatası.', true);
    }
  }

  function sortImages() {
    state.images.sort((a, b) => b.votes - a.votes || a.id - b.id);
  }

  galleryEl.addEventListener('click', (e) => {
    const voteBtn = e.target.closest('[data-vote]');
    if (voteBtn) { vote(parseInt(voteBtn.dataset.vote, 10)); return; }
    const img = e.target.closest('.tile-img');
    if (img) openLightbox(img.dataset.full);
  });

  function openLightbox(src) {
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.innerHTML = `<img src="${src}" alt="" />`;
    box.addEventListener('click', () => box.remove());
    document.body.appendChild(box);
  }

  // ---------- Yukleme ----------
  const form = $('uploadForm');
  const fileInput = $('image');
  const fileDrop = $('fileDrop');
  const fileLabel = $('fileLabel');
  const preview = $('preview');
  const uploadBtn = $('uploadBtn');
  const uploadMsg = $('uploadMsg');

  fileInput.addEventListener('change', () => showPreview(fileInput.files[0]));

  ['dragover', 'dragenter'].forEach((ev) =>
    fileDrop.addEventListener(ev, (e) => { e.preventDefault(); fileDrop.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((ev) =>
    fileDrop.addEventListener(ev, (e) => { e.preventDefault(); fileDrop.classList.remove('drag'); }));
  fileDrop.addEventListener('drop', (e) => {
    const f = e.dataTransfer.files[0];
    if (f) { fileInput.files = e.dataTransfer.files; showPreview(f); }
  });

  function showPreview(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { setMsg('Görsel 8 MB sınırını aşıyor.', 'error'); return; }
    fileLabel.textContent = file.name;
    const url = URL.createObjectURL(file);
    preview.src = url;
    preview.hidden = false;
  }

  function setMsg(text, type) {
    uploadMsg.textContent = text;
    uploadMsg.className = 'form-msg' + (type ? ' ' + type : '');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setMsg('');
    const name = $('name').value.trim();
    const school = $('school').value.trim();
    if (name.length < 2) return setMsg('Lütfen geçerli bir isim gir.', 'error');
    if (school.length < 2) return setMsg('Lütfen okul adını gir.', 'error');
    if (!fileInput.files[0]) return setMsg('Lütfen bir görsel seç.', 'error');

    const fd = new FormData();
    fd.append('name', name);
    fd.append('school', school);
    fd.append('image', fileInput.files[0]);

    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Yükleniyor…';
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) { setMsg(data.error || 'Yükleme başarısız.', 'error'); }
      else {
        setMsg('Görselin yüklendi! 🎉', 'ok');
        form.reset();
        preview.hidden = true;
        fileLabel.textContent = 'Görsel seç veya buraya sürükle';
        toast('Görsel yarışmaya eklendi!');
      }
    } catch (err) {
      setMsg('Bağlantı hatası, tekrar dene.', 'error');
    } finally {
      uploadBtn.disabled = false;
      uploadBtn.textContent = 'Yükle';
    }
  });

  // ---------- Baslangic durumu + canli akis ----------
  async function loadState() {
    try {
      const res = await fetch('/api/state');
      const data = await res.json();
      state.images = data.images || [];
      state.hasVoted = data.hasVoted;
      state.votedFor = data.votedFor;
      sortImages();
      render();
    } catch (e) { /* SSE yine de deneyecek */ }
  }

  function connectSSE() {
    const es = new EventSource('/api/events');
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.images) {
          state.images = data.images;
          sortImages();
          render();
        }
      } catch (_) {}
    };
    es.onerror = () => { /* tarayici otomatik yeniden baglanir */ };
  }

  loadState();
  connectSSE();
})();
