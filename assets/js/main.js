/* Charm of Flowers — interakce
   Bez závislostí. Vše podstatné funguje i bez JS, script přidává komfort:
   menu, lightbox, FAQ, formulář, katalog z JSON, chat. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- rok v patičce ---- */
  var rok = document.getElementById('rok');
  if (rok) rok.textContent = new Date().getFullYear();

  /* ---- mobilní menu ---- */
  var burger = document.getElementById('burger');
  var nav = document.getElementById('nav');

  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        nav.classList.remove('is-open');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---- stín hlavičky ---- */
  var head = document.querySelector('.site-head');
  var onScroll = function () {
    if (head) head.classList.toggle('is-stuck', window.scrollY > 8);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- aktivní položka navigace (jen kotvy na téže stránce) ---- */
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  var sections = links
    .map(function (a) { return document.querySelector(a.getAttribute('href')); })
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) {
          a.classList.toggle('is-here', a.getAttribute('href') === '#' + en.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ---- chat ---- */
  var chatFab = document.getElementById('chatFab');
  var chatPanel = document.getElementById('chatPanel');
  if (chatFab && chatPanel) {
    var chatSet = function (open) {
      chatPanel.hidden = !open;
      chatFab.setAttribute('aria-expanded', String(open));
    };
    chatFab.addEventListener('click', function () { chatSet(chatPanel.hidden); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !chatPanel.hidden) { chatSet(false); chatFab.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (!chatPanel.hidden && !e.target.closest('.chat')) chatSet(false);
    });

    /* ---- živý chat (Smartsupp) ----
       Skript se stahuje AŽ na kliknutí. Do té doby web neukládá žádné
       cookie třetí strany, takže nepotřebuje lištu souhlasu — návštěvník
       si chat vyžádá sám. Vlastní bublina Smartsuppu je skrytá
       (hideWidget), aby v rohu nebyly dvě. */
    var liveBtn = document.getElementById('liveChat');
    if (liveBtn) {
      var SS_KEY = '0f089ed21494eb556856f382d2873d177853118b';
      var ssLoaded = false, ssDead = false;

      var loadSmartsupp = function () {
        window._smartsupp = window._smartsupp || {};
        window._smartsupp.key = SS_KEY;
        window._smartsupp.hideWidget = true;
        window._smartsupp.color = '#102713';
        window._smartsupp.privacyNoticeEnabled = true;

        (function (d) {
          var s, c, o = window.smartsupp = function () { o._.push(arguments); };
          o._ = [];
          s = d.getElementsByTagName('script')[0];
          c = d.createElement('script');
          c.type = 'text/javascript'; c.charset = 'utf-8'; c.async = true;
          c.src = 'https://www.smartsuppchat.com/loader.js?';
          s.parentNode.insertBefore(c, s);
        })(document);

        window.smartsupp('language', document.documentElement.lang === 'uk' ? 'uk' : 'cs');
        /* Až návštěvník chat zavře, schováme i bublinu Smartsuppu —
           jinak by sedla přesně na naši a naše kanály by byly nedostupné. */
        window.smartsupp('on', 'messenger_close', function () { window.smartsupp('chat:hide'); });
      };
      var openChat = function () {
        window.smartsupp('chat:show');
        window.smartsupp('chat:open');
        chatSet(false);
      };
      /* Účet Smartsuppu může být zablokovaný nebo klíč neplatný (stalo se:
         server vracel 403 account_blocked) — tlačítko by pak klikalo do
         prázdna. Ověříme konfiguraci dřív, než skript vůbec stáhneme;
         při chybě tlačítko schováme a necháme Instagram a Messenger. */
      var chatDown = function () {
        ssDead = true;
        liveBtn.classList.remove('is-loading');
        liveBtn.hidden = true;
        var n = document.createElement('p');
        n.className = 'chat__sub chat__down';
        n.textContent = document.documentElement.lang === 'uk'
          ? 'Живий чат тимчасово недоступний — напишіть нам в Instagram або Messenger.'
          : 'Živý chat je dočasně nedostupný — napište nám na Instagram nebo Messenger.';
        liveBtn.parentNode.insertBefore(n, liveBtn);
      };

      liveBtn.addEventListener('click', function () {
        if (ssDead) return;
        if (ssLoaded) { openChat(); return; }
        ssLoaded = true;
        liveBtn.classList.add('is-loading');
        fetch('https://bootstrap.smartsuppchat.com/widget/' + SS_KEY + '.json')
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
          .then(function () {
            loadSmartsupp();
            setTimeout(function () { liveBtn.classList.remove('is-loading'); }, 2500);
            openChat();
          })
          .catch(chatDown);
      });
    }
  }

  /* ---- katalog z JSON ----
     Data (položky i filtry) žijí v assets/data/katalog.json,
     upravují se v admin.html. Tady se jen skládá HTML. */
  var katEl = document.getElementById('kat');
  var filtersEl = document.getElementById('filters');
  if (katEl && katEl.getAttribute('data-src')) {
    var katData = null;
    var active = { cena: 'all', prilezitost: 'all' };

    var lang = function () { return document.documentElement.lang === 'uk' ? 'uk' : 'cs'; };
    var esc = function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };

    var TAGS = { season: 'tagSeason', wedding: 'tagWedding', box: 'tagBox', decor: 'tagDecor' };
    /* překlady mimo slovník i18n — malé UI katalogu */
    var UI = {
      cs: { all: 'Vše', cta: 'Chci tuhle', want: 'Mám zájem o: ', empty: 'Tomuhle filtru zatím nic neodpovídá — zkuste jiný, nebo <a href="./#kontakt">nám napište</a>.',
            avSklad: 'Skladem', avPre: 'Na objednávku ~3 dny' },
      uk: { all: 'Усі', cta: 'Хочу цей', want: 'Мене цікавить: ', empty: 'Під цей фільтр поки нічого не підходить — спробуйте інший або <a href="./#kontakt">напишіть нам</a>.',
            avSklad: 'В наявності', avPre: 'Під замовлення ~3 дні' }
    };
    var TAG_TX = {
      tagSeason: { cs: 'Sezónní', uk: 'Сезонний' },
      tagWedding: { cs: 'Svatební', uk: 'Весільний' },
      tagBox: { cs: 'Box', uk: 'Коробка' },
      tagDecor: { cs: 'Výzdoba', uk: 'Оформлення' }
    };

    var matches = function (item) {
      if (item.always) return true;
      var okCena = active.cena === 'all' || item.tier === active.cena;
      var okOcc = active.prilezitost === 'all' ||
        (item.occasions || []).indexOf(active.prilezitost) !== -1;
      return okCena && okOcc;
    };

    var renderChips = function () {
      if (!filtersEl || !katData) return;
      var L = lang();
      ['cena', 'prilezitost'].forEach(function (group) {
        var box = filtersEl.querySelector('[data-group="' + group + '"]');
        if (!box) return;
        var mk = function (id, label) {
          var on = active[group] === id;
          return '<button class="chip' + (on ? ' is-on' : '') + '" type="button" data-f="' + esc(id) + '" aria-pressed="' + on + '">' + esc(label) + '</button>';
        };
        var html = mk('all', UI[L].all);
        (katData.filters[group] || []).forEach(function (f) { html += mk(f.id, f[L] || f.cs); });
        box.innerHTML = html;
      });
    };

    var renderCards = function () {
      if (!katData) return;
      var L = lang();
      var html = '';
      var shown = 0;
      katData.items.forEach(function (it, i) {
        if (it.visible === false) return;
        var vis = matches(it);
        if (vis) shown++;
        var name = (it.name && (it.name[L] || it.name.cs)) || '';
        var flowers = (it.flowers && (it.flowers[L] || it.flowers.cs)) || '';
        var desc = (it.desc && (it.desc[L] || it.desc.cs)) || '';
        var price = (it.price && (it.price[L] || it.price.cs)) || '';
        var alt = (it.alt && (it.alt[L] || it.alt.cs)) || '';
        var tagKey = TAGS[it.tag];
        var tag = tagKey ? '<span class="kat-item__tag">' + esc(TAG_TX[tagKey][L]) + '</span>' : '';
        var cta = './?kytice=' + encodeURIComponent(name) + '#kontakt';
        var av = (it.avail === 'sklad' || it.avail === 'pre3') ? it.avail : '';

        var photo;
        if (it.img) {
          photo =
            (function () {
              var b = esc(it.img);
              var W = it.w || 1000;
              var sizes = '(max-width: 620px) 46vw, (max-width: 1000px) 45vw, 280px';
              var has480 = W > 500;
              var wsrc = has480 ? b + '-480.webp 480w, ' + b + '.webp ' + W + 'w' : b + '.webp';
              var jsrc = has480 ? ' srcset="' + b + '-480.jpg 480w, ' + b + '.jpg ' + W + 'w" sizes="' + sizes + '"' : '';
              return '<figure class="kat-item__photo">' + tag +
                '<picture><source type="image/webp" srcset="' + wsrc + '"' + (has480 ? ' sizes="' + sizes + '"' : '') + '>' +
                '<img src="' + b + '.jpg"' + jsrc +
                (it.w ? ' width="' + it.w + '" height="' + it.h + '"' : '') +
                ' loading="lazy" decoding="async" alt="' + esc(alt) + '"></picture></figure>';
            })();
        } else {
          photo =
            '<div class="kat-item__photo kat-item__orn" aria-hidden="true">' +
            '<svg class="orn" focusable="false"><use href="#orn-tulip"/></svg></div>';
        }

        /* fotka i nazev vedou na detail; tmava karta bez fotky rovnou do formulare —
           hover-lift jinak sliboval klik, ktery na 97 % plochy nebyl */
        var href = (it.img && it.id) ? 'kytice?id=' + encodeURIComponent(it.id) : esc(cta);
        html +=
          '<article class="kat-item' + (it.img ? '' : ' kat-item--fl') + (vis ? '' : ' is-hidden') + '" data-i="' + i + '">' +
          (href ? '<a class="kat-item__link" href="' + href + '">' + photo + '</a>' : photo) +
          '<div class="kat-item__body">' +
          '<h3 class="kat-item__t">' + (href ? '<a href="' + href + '">' + esc(name) + '</a>' : esc(name)) + '</h3>' +
          '<p class="kat-item__f">' + esc(flowers) + '</p>' +
          (desc ? '<p class="kat-item__d">' + esc(desc) + '</p>' : '') +
          (av ? '<p class="kat-item__avail kat-item__avail--' + av + '">' + esc(av === 'sklad' ? UI[L].avSklad : UI[L].avPre) + '</p>' : '') +
          '<div class="kat-item__row">' +
          '<span class="kat-item__price">' + esc(price) + '</span>' +
          '<a class="kat-item__go" href="' + esc(cta) + '">' + esc(UI[L].cta) + '</a>' +
          '</div></div></article>';
      });
      /* text empty-stavu je nas vlastni retezec s odkazem, ne data */
      html += '<p class="kat-note kat-note--empty"' + (shown ? ' hidden' : '') + '>' + UI[L].empty + '</p>';
      katEl.innerHTML = html;
    };

    var renderAll = function () { renderChips(); renderCards(); };

    /* Filtrovani drive prestavelo celou mrizku pres innerHTML: fotky se
       nacitaly znovu a pod nimi probleskavala prazdna dlazdice. Karty
       uz pritom umi tridu is-hidden, takze staci prepnout ji — DOM
       zustava, fotky zustavaji nactene a nemizi ani fokus. */
    var applyFilter = function () {
      if (!katData) return;
      var shown = 0;
      katEl.querySelectorAll('.kat-item').forEach(function (el) {
        var it = katData.items[+el.getAttribute('data-i')];
        if (!it) return;
        var vis = matches(it);
        el.classList.toggle('is-hidden', !vis);
        if (vis) shown++;
      });
      var empty = katEl.querySelector('.kat-note--empty');
      if (empty) empty.hidden = shown > 0;
    };

    var syncChips = function () {
      if (!filtersEl) return;
      ['cena', 'prilezitost'].forEach(function (group) {
        var box = filtersEl.querySelector('[data-group="' + group + '"]');
        if (!box) return;
        box.querySelectorAll('.chip').forEach(function (ch) {
          var on = ch.getAttribute('data-f') === active[group];
          ch.classList.toggle('is-on', on);
          ch.setAttribute('aria-pressed', String(on));
        });
      });
    };

    if (filtersEl) {
      filtersEl.addEventListener('click', function (e) {
        var chip = e.target.closest('.chip');
        if (!chip) return;
        var group = chip.closest('[data-group]').getAttribute('data-group');
        var fid = chip.getAttribute('data-f');
        /* opetovny klik na aktivni chip = navrat na Vse */
        active[group] = (active[group] === fid && fid !== 'all') ? 'all' : fid;
        syncChips();
        applyFilter();
      });
    }

    document.addEventListener('langchange', renderAll);

    fetch(katEl.getAttribute('data-src'))
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { katData = d; renderAll(); })
      .catch(function () {
        katEl.innerHTML = '<p class="kat-note">Katalog se nepodařilo načíst. Aktuální nabídku najdete na ' +
          '<a href="https://www.instagram.com/charmofflowers.cz/">Instagramu</a>, ' +
          'nebo zavolejte +420 723 477 375.</p>';
      });
  }


  /* ---- detail kytice (kytice.html?id=…) ----
     Sklada se z tychz dat jako katalog, takze uprava v adminu se
     projevi i tady. "Podobne kytice" = stejna prilezitost nebo
     stejne cenove pasmo — odpoved na "co kdyz presne tahle neni". */
  var detailEl = document.getElementById('detail');
  if (detailEl && detailEl.getAttribute('data-src')) {
    var dLang = function () { return document.documentElement.lang === 'uk' ? 'uk' : 'cs'; };
    var dEsc = function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };
    var DUI = {
      cs: { back: '← Zpět do katalogu', occ: 'Hodí se na', similar: 'Podobné kytice',
            cta: 'Chci tuhle', call: 'Zavolat 723 477 375',
            share: 'Sdílet', copy: 'Zkopírovat odkaz', copied: 'Zkopírováno \u2713',
            avSklad: 'Skladem — po domluvě připravíme ještě dnes', avPre: 'Na předobjednávku — obvykle do 3 dnů',
            missTitle: 'Tuhle kytici jsme nenašli',
            missing: 'Nabídka se mění podle sezóny — v katalogu najdete, co vážeme právě teď.',
            toCatalog: 'Prohlédnout katalog',
            note: 'Každá kytice je originál — složení se mění podle sezóny a denní nabídky, fotka je ilustrační. Styl a barevnost vždy zachováme.' },
      uk: { back: '← Назад до каталогу', occ: 'Пасує на', similar: 'Схожі букети',
            cta: 'Хочу цей', call: 'Подзвонити 723 477 375',
            share: 'Поділитися', copy: 'Скопіювати посилання', copied: 'Скопійовано \u2713',
            avSklad: 'В наявності — за домовленістю приготуємо ще сьогодні', avPre: 'Під замовлення — зазвичай до 3 днів',
            missTitle: 'Цей букет ми не знайшли',
            missing: 'Пропозиція змінюється за сезоном — у каталозі знайдете те, що збираємо саме зараз.',
            toCatalog: 'Переглянути каталог',
            note: 'Кожен букет оригінальний — склад змінюється за сезоном і денною пропозицією, фото ілюстративне. Стиль і кольори завжди збережемо.' }
    };
    var dData = null;
    var dId = new URLSearchParams(location.search).get('id') || '';
    var dPick = function (o) { var L = dLang(); return (o && (o[L] || o.cs)) || ''; };

    var renderDetail = function () {
      if (!dData) return;
      var L = dLang(), T = DUI[L];
      var it = null;
      dData.items.forEach(function (x) { if (x.id === dId && x.visible !== false) it = x; });
      var simSec = document.getElementById('similarSec');
      if (!it || !it.img) {
        document.title = T.missTitle + ' — Charm of Flowers';
        detailEl.innerHTML =
          '<p class="detail__back"><a href="katalog">' + dEsc(T.back) + '</a></p>' +
          '<h1 class="detail__title">' + dEsc(T.missTitle) + '</h1>' +
          '<p class="detail__d">' + dEsc(T.missing) + '</p>' +
          '<div class="detail__cta"><a class="btn btn--solid" href="katalog">' + dEsc(T.toCatalog) + '</a></div>';
        simSec.hidden = true;
        return;
      }
      var name = dPick(it.name), flowers = dPick(it.flowers), desc = dPick(it.desc),
          price = dPick(it.price), alt = dPick(it.alt);
      document.title = name + ' — Charm of Flowers';
      var occNames = (it.occasions || []).map(function (id) {
        var hit = null;
        (dData.filters.prilezitost || []).forEach(function (f) { if (f.id === id) hit = f; });
        return hit ? (hit[L] || hit.cs) : null;
      }).filter(Boolean);
      var dAv = (it.avail === 'sklad' || it.avail === 'pre3') ? it.avail : '';
      var b = dEsc(it.img), W = it.w || 1120, has480 = W > 500;
      var sizes = '(max-width: 900px) 92vw, 46vw';
      var cta = './?kytice=' + encodeURIComponent(name) + '#kontakt';
      detailEl.innerHTML =
        '<p class="detail__back"><a href="katalog">' + dEsc(T.back) + '</a></p>' +
        '<div class="detail">' +
        '<figure class="detail__photo"><picture>' +
        '<source type="image/webp" srcset="' + (has480 ? b + '-480.webp 480w, ' : '') + b + '.webp ' + W + 'w" sizes="' + sizes + '">' +
        '<img src="' + b + '.jpg"' + (has480 ? ' srcset="' + b + '-480.jpg 480w, ' + b + '.jpg ' + W + 'w" sizes="' + sizes + '"' : '') +
        (it.w ? ' width="' + it.w + '" height="' + it.h + '"' : '') +
        ' alt="' + dEsc(alt) + '" decoding="async" fetchpriority="high"></picture></figure>' +
        '<div class="detail__info">' +
        '<h1 class="detail__title">' + dEsc(name) + '</h1>' +
        (flowers ? '<p class="detail__f">' + dEsc(flowers) + '</p>' : '') +
        (desc ? '<p class="detail__d">' + dEsc(desc) + '</p>' : '') +
        '<p class="detail__price">' + dEsc(price) + '</p>' +
        (dAv ? '<p class="detail__avail detail__avail--' + dAv + '">' + dEsc(dAv === 'sklad' ? T.avSklad : T.avPre) + '</p>' : '') +
        (occNames.length ? '<p class="detail__occ"><span class="detail__occ-l">' + dEsc(T.occ) + '</span>' + occNames.map(dEsc).join(' · ') + '</p>' : '') +
        '<div class="detail__cta">' +
        '<a class="btn btn--solid" href="' + dEsc(cta) + '">' + dEsc(T.cta) + '</a>' +
        '<a class="btn btn--outline" href="tel:+420723477375">' + dEsc(T.call) + '</a></div>' +
        '<p class="detail__share"><span class="detail__share-l">' + dEsc(T.share) + '</span>' +
        '<a href="https://wa.me/?text=' + encodeURIComponent(name + ' \u2014 ' + location.href) + '" target="_blank" rel="noopener">WhatsApp</a>' +
        '<span aria-hidden="true">\u00b7</span><button type="button" class="detail__copy">' + dEsc(T.copy) + '</button>' +
        '</p>' +
        '<p class="detail__note">' + dEsc(T.note) + '</p>' +
        '</div></div>';

      var sim = dData.items.filter(function (x) {
        if (x === it || x.visible === false || !x.img || !x.id) return false;
        var shared = (x.occasions || []).some(function (o) { return (it.occasions || []).indexOf(o) !== -1; });
        return shared || (x.tier && x.tier === it.tier);
      }).slice(0, 3);
      if (!sim.length) { simSec.hidden = true; return; }
      simSec.hidden = false;
      document.getElementById('similarTitle').textContent = T.similar;
      document.getElementById('similar').innerHTML = sim.map(function (x) {
        var n = dPick(x.name), p = dPick(x.price), a = dPick(x.alt);
        var xb = dEsc(x.img), xw = x.w || 1120, x480 = xw > 500;
        var xh = 'kytice?id=' + encodeURIComponent(x.id);
        return '<article class="kat-item">' +
          '<a class="kat-item__link" href="' + xh + '">' +
          '<figure class="kat-item__photo"><picture>' +
          '<source type="image/webp" srcset="' + (x480 ? xb + '-480.webp 480w, ' : '') + xb + '.webp ' + xw + 'w" sizes="(max-width: 620px) 46vw, 30vw">' +
          '<img src="' + xb + '.jpg" loading="lazy" decoding="async" alt="' + dEsc(a) + '"' + (x.w ? ' width="' + x.w + '" height="' + x.h + '"' : '') + '>' +
          '</picture></figure></a>' +
          '<div class="kat-item__body">' +
          '<h3 class="kat-item__t"><a href="' + xh + '">' + dEsc(n) + '</a></h3>' +
          '<div class="kat-item__row"><span class="kat-item__price">' + dEsc(p) + '</span></div>' +
          '</div></article>';
      }).join('');
    };

    fetch(detailEl.getAttribute('data-src'))
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { dData = d; renderDetail(); })
      .catch(function () {
        detailEl.innerHTML = '<p class="kat-note"><a href="katalog">Katalog</a></p>';
      });
    detailEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.detail__copy');
      if (!btn) return;
      var url = location.href;
      var done = function () {
        btn.textContent = DUI[dLang()].copied;
        setTimeout(function () { btn.textContent = DUI[dLang()].copy; }, 2000);
      };
      /* starsi prohlizece a kontexty bez focusu: neviditelna textarea */
      var fallback = function () {
        var ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { if (document.execCommand('copy')) done(); } catch (err) {}
        ta.remove();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, fallback);
      } else { fallback(); }
    });
    document.addEventListener('langchange', renderDetail);
  }

  /* ---- galerie z Instagramu ----
     assets/data/instagram.json plní denně GitHub Action; dokud
     neexistuje, zůstává statická galerie. Dlaždice vedou na posty. */
  var galGrid = document.getElementById('grid');
  if (galGrid) {
    var escIg = function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };
    fetch('assets/data/instagram.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.posts || !d.posts.length) return;
        var upd = document.getElementById('igUpd');
        if (upd && d.updated) {
          var dt = new Date(d.updated);
          var t = document.getElementById('igUpdDate');
          if (t && !isNaN(dt)) t.textContent = dt.getDate() + '. ' + (dt.getMonth() + 1) + '. ' + dt.getFullYear();
          upd.hidden = false;
        }
        galGrid.innerHTML = d.posts.slice(0, 6).map(function (p) {
          var b = escIg(p.img);
          var sz = '(max-width: 760px) 46vw, 31vw';
          var w = p.w || 0;
          var has480 = w > 500;
          var ws = has480 ? b + '-480.webp 480w, ' + b + '.webp ' + w + 'w' : b + '.webp';
          var js = has480 ? ' srcset="' + b + '-480.jpg 480w, ' + b + '.jpg ' + w + 'w" sizes="' + sz + '"' : '';
          return '<a class="shot shot--ig" href="' + escIg(p.permalink) + '" target="_blank" rel="noopener">' +
            '<picture><source type="image/webp" srcset="' + ws + '"' + (has480 ? ' sizes="' + sz + '"' : '') + '>' +
            '<img src="' + b + '.jpg"' + js + ' loading="lazy" decoding="async" alt="' + escIg(p.alt) + '"></picture></a>';
        }).join('');
      })
      .catch(function () { /* statická galerie zůstává */ });
  }

  /* ---- vybraná kytice z katalogu (?kytice=…) ----
     Místo textu ve vzkazu viditelný řádek nad formulářem + skryté pole,
     takže v e-mailu je kytice samostatná položka a stojí i v předmětu. */
  var form = document.getElementById('form');
  var wanted = new URLSearchParams(location.search).get('kytice');
  if (form && wanted) {
    var PICK_TX = {
      cs: { l: 'Vybraná kytice', x: 'Zrušit výběr' },
      uk: { l: 'Обраний букет', x: 'Скасувати вибір' }
    };
    var pickHid = document.createElement('input');
    pickHid.type = 'hidden'; pickHid.name = 'Kytice'; pickHid.value = wanted;
    form.appendChild(pickHid);
    var subjEl = form.querySelector('input[name="_subject"]');
    var subj0 = subjEl ? subjEl.value : '';
    if (subjEl) subjEl.value = 'Poptávka: ' + wanted + ' — web Charm of Flowers';

    var pick = document.createElement('p');
    pick.className = 'form__pick';
    var drawPick = function () {
      var L = document.documentElement.lang === 'uk' ? 'uk' : 'cs';
      pick.textContent = '';
      var l = document.createElement('span');
      l.className = 'form__pick-l'; l.textContent = PICK_TX[L].l;
      var st = document.createElement('strong'); st.textContent = wanted;
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'form__pick-x';
      x.setAttribute('aria-label', PICK_TX[L].x); x.title = PICK_TX[L].x;
      x.textContent = '\u2715';
      pick.appendChild(l); pick.appendChild(st); pick.appendChild(x);
    };
    drawPick();
    document.addEventListener('langchange', drawPick);
    pick.addEventListener('click', function (e) {
      if (!e.target.closest('.form__pick-x')) return;
      pick.remove(); pickHid.remove();
      if (subjEl) subjEl.value = subj0;
      document.removeEventListener('langchange', drawPick);
    });
    var note = form.querySelector('.form__note');
    if (note) { note.insertAdjacentElement('afterend', pick); }
    else { form.insertBefore(pick, form.firstChild); }

    var u2 = new URL(location.href);
    u2.searchParams.delete('kytice');
    history.replaceState(null, '', u2);
  }

  /* ---- potvrzení po odeslání formuláře (návrat z FormSubmit) ---- */
  var formOk = document.getElementById('formOk');
  if (formOk && new URLSearchParams(location.search).get('sent') === '1') {
    formOk.hidden = false;
    var u = new URL(location.href);
    u.searchParams.delete('sent');
    history.replaceState(null, '', u);
  }

  /* ---- mapa se načítá až na kliknutí (iframe Googlu váží ~1 MB) ---- */
  var mapLoad = document.getElementById('mapLoad');
  if (mapLoad) {
    mapLoad.addEventListener('click', function (e) {
      if (!e.target.closest('.map-load__b')) return;
      var f = document.createElement('iframe');
      f.title = document.documentElement.lang === 'uk'
        ? 'Мапа — Charm of Flowers, Pražská 38/43, Пльзень'
        : 'Mapa — Charm of Flowers, Pražská 38/43, Plzeň';
      f.src = 'https://maps.google.com/maps?q=Pra%C5%BEsk%C3%A1%2038%2F43%2C%20301%2000%20Plze%C5%88&z=16&output=embed';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      f.setAttribute('allowfullscreen', '');
      mapLoad.replaceWith(f);
    });
  }

  /* ---- dojezd na kotvu z adresy (#kontakt) ----
     i18n.js i blok výše volají history.replaceState kvůli ?lang / ?kytice
     a prohlížeč tím zruší svůj vlastní skok na kotvu. Doskočíme sami. */
  if (location.hash.length > 1) {
    var anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (anchor) {
      /* Dvoji lecba doskoku (mereno na produkci: scrollY drzel 0):
         1) po replaceState Chrome az do konce nacitani vraci stranku
            na ulozenou pozici 0 — restoraci vypiname;
         2) skaceme opakovane (rAF + 250/600/1200 ms + load), protoze
            liny obsah nad kotvou jeste posouva layout. Jakmile zacne
            scrollovat clovek, prestaneme mu do toho sahat. */
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      var userTook = false;
      var mark = function () { userTook = true; };
      window.addEventListener('wheel', mark, { once: true, passive: true });
      window.addEventListener('touchstart', mark, { once: true, passive: true });
      var jump = function () {
        if (userTook) return;
        window.scrollTo({ top: anchor.getBoundingClientRect().top + window.scrollY - 88, behavior: 'instant' });
      };
      requestAnimationFrame(jump);
      [250, 600, 1200].forEach(function (ms) { setTimeout(jump, ms); });
      window.addEventListener('load', function () { requestAnimationFrame(jump); }, { once: true });
    }
  }

  /* ---- FAQ: otevřená vždy jen jedna otázka ---- */
  var faq = document.getElementById('faq');
  if (faq) {
    faq.addEventListener('toggle', function (e) {
      if (!e.target.open) return;
      /* Zavření ostatních otázek ubere výšku nad tou otevřenou a ta
         uskočí pod prstem — na telefonu o 137 px. Držíme ji proto
         na místě: změříme, kde byla, a o rozdíl posuneme stránku. */
      var head = e.target.querySelector('summary') || e.target;
      var before = head.getBoundingClientRect().top;
      faq.querySelectorAll('details[open]').forEach(function (dd) {
        if (dd !== e.target) dd.open = false;
      });
      var shift = head.getBoundingClientRect().top - before;
      /* scrollBy tu neposouva (dedi plynule scroll-behavior a v nekterych
         prohlizecich se zahodi) — absolutni skok bez animace je spolehlivy */
      if (shift) window.scrollTo({ top: window.scrollY + shift, behavior: 'instant' });
    }, true);
  }

  /* ---- pozadí v pohybu se zastaví, jakmile zmizí z obrazovky ----
     světlo v tmavé sekci by jinak běželo pořád dokola i o deset
     obrazovek níž — zbytečně ubírá baterku na mobilu */
  var moving = document.querySelectorAll('.sec--green .sec__light');
  if (!reduce && moving.length && 'IntersectionObserver' in window) {
    var mo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        en.target.style.animationPlayState = en.isIntersecting ? 'running' : 'paused';
      });
    }, { rootMargin: '120px' });
    moving.forEach(function (el) { mo.observe(el); });
  }

  /* ---- odhalování bloků při scrollu ---- */
  var revealables = document.querySelectorAll(
    '.sec__head, .card, .tier, .pricelist, .shot, .review, .reviews__cta, ' +
    '.story__photo, .story__text, .faq__item, .form, .info, .contact__map, .step'
  );

  if (!reduce && 'IntersectionObserver' in window) {
    var shown = false;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en, i) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.style.transitionDelay = Math.min(i * 70, 350) + 'ms';
        el.classList.add('is-in');
        shown = true;
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

    revealables.forEach(function (el) {
      el.classList.add('rv');
      io.observe(el);
    });

    /* Pojistka: kdyby observer nikdy nespustil, obsah se odkryje sám. */
    setTimeout(function () {
      if (shown) return;
      io.disconnect();
      revealables.forEach(function (el) { el.classList.remove('rv'); });
    }, 2500);
  }

  /* ---- lightbox ---- */
  var lb = document.getElementById('lb');
  var lbImg = document.getElementById('lbImg');
  var lbCap = document.getElementById('lbCap');
  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot'));
  var opener = null;
  var at = 0;

  if (lb && lbImg && shots.length) {
    var show = function (i) {
      at = (i + shots.length) % shots.length;
      var src = shots[at].querySelector('img');
      lbImg.src = src.currentSrc || src.src;
      lbImg.alt = src.alt;
      lbCap.textContent = src.alt + ' (' + (at + 1) + ' / ' + shots.length + ')';
    };

    var open = function (i) {
      opener = document.activeElement;
      show(i);
      lb.hidden = false;
      document.body.style.overflow = 'hidden';
      void lb.offsetWidth;
      lb.classList.add('is-open');
      document.getElementById('lbX').focus();
    };

    var close = function () {
      lb.classList.remove('is-open');
      document.body.style.overflow = '';
      var done = function () { lb.hidden = true; lbImg.src = ''; };
      reduce ? done() : setTimeout(done, 300);
      if (opener) opener.focus();
    };

    shots.forEach(function (b, i) {
      b.addEventListener('click', function () { open(i); });
    });

    document.getElementById('lbX').addEventListener('click', close);
    document.getElementById('lbPrev').addEventListener('click', function () { show(at - 1); });
    document.getElementById('lbNext').addEventListener('click', function () { show(at + 1); });

    lb.addEventListener('click', function (e) {
      if (e.target === lb || e.target.classList.contains('lb__fig')) close();
    });

    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(at - 1);
      else if (e.key === 'ArrowRight') show(at + 1);
      else if (e.key === 'Tab') {
        var f = lb.querySelectorAll('button');
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }
})();
