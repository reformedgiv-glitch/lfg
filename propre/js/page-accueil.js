/**
 * LA FERME DES GARRATES — Page d'accueil
 * =======================================
 */

'use strict';

document.addEventListener('DOMContentLoaded', async () => {

  try { await DB.init(); } catch(e) { console.warn('DB init:', e); }
  Utils.initBurger();
  Utils.observerAnimations();
  Auth.init();

  // ── Actualités ───────────────────────────────────
  const grid = document.getElementById('news-grid');
  if (grid) {
    try {
      const news = (await DB.getNews(true)).slice(0, 6);
      if (!news.length) {
        grid.innerHTML = '<p class="news-vide">Aucune actualité pour le moment. Revenez bientôt !</p>';
      } else {
        grid.innerHTML = news.map(n => `
          <article class="card news-card anim" data-id="${n.id}">
            <div class="card__img">
              ${n.image
                ? `<img src="${n.image}" alt="${n.titre}" loading="lazy">`
                : `<div class="ph"><span>📷</span><small>Photo à venir</small></div>`}
            </div>
            <div class="card__body news-card__body">
              <div class="news-card__meta">
                <span class="badge badge--vert">${n.categorie || 'Actualité'}</span>
                <time datetime="${n.date}">${Utils.dateHumaine(n.date)}</time>
              </div>
              <h3>${n.titre}</h3>
              <p>${n.resume}</p>
              <button class="lire-plus" data-id="${n.id}">Lire la suite →</button>
            </div>
          </article>`).join('');

        Utils.observerAnimations();

        grid.querySelectorAll('.lire-plus').forEach(btn => {
          btn.addEventListener('click', async () => {
            const all  = await DB.getNews();
            const item = all.find(n => n.id === btn.dataset.id);
            if (item) ouvrirModal(item);
          });
        });
      }
    } catch (err) {
      console.error('Chargement news:', err);
      grid.innerHTML = '<p class="news-vide">Impossible de charger les actualités.</p>';
    }
  }

  // ── Modal news ───────────────────────────────────
  const modalEl    = document.getElementById('modal-news');
  const modalClose = document.getElementById('modal-news-close');

  function ouvrirModal(news) {
    document.getElementById('modal-news-titre').textContent     = news.titre;
    document.getElementById('modal-news-date').textContent      = Utils.dateHumaine(news.date);
    document.getElementById('modal-news-categorie').textContent = news.categorie || 'Actualité';
    document.getElementById('modal-news-contenu').textContent   = news.contenu;
    const img = document.getElementById('modal-news-img');
    if (news.image) { img.src = news.image; img.style.display = 'block'; }
    else              img.style.display = 'none';
    modalEl.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function fermerModal() {
    modalEl?.classList.remove('open');
    document.body.style.overflow = '';
  }

  modalClose?.addEventListener('click', fermerModal);
  modalEl?.addEventListener('click', e => { if (e.target === modalEl) fermerModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fermerModal(); });
});
