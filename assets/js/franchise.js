/* ============================================================
   SQ MARKET — СТРАНИЦА «ФРАНШИЗА»
   ------------------------------------------------------------
   Всё, что зависит от числа открытых магазинов, считается в одном
   месте — функция stage(opened). Её результат раздаётся первому
   экрану, чеку и блоку «Год сопровождения», поэтому при смене
   ступени они не могут разойтись между собой.

   Откуда берётся число открытых магазинов (по старшинству):
   1) ?opened=N в адресе — только для проверки;
   2) Google-таблица менеджера (panel.url), ответ кэшируется;
   3) запасное число opened из franchise-data.js.
   ============================================================ */

window.SQFranchise = (function () {
  const { $, $$, on, esc } = window.SQCore;
  const D = window.SQ_FR;

  /* ---------- Иконки, которых нет в общем наборе ---------- */
  const svg = (p) =>
    `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  Object.assign(window.SQIcons.set, {
    store: svg('<path d="M3.5 9.5 5 4.5h14l1.5 5"/><path d="M3.5 9.5c0 1.4 1.1 2.5 2.5 2.5s2.5-1.1 2.5-2.5c0 1.4 1.1 2.5 2.5 2.5h2c1.4 0 2.5-1.1 2.5-2.5 0 1.4 1.1 2.5 2.5 2.5s2.5-1.1 2.5-2.5"/><path d="M5 12v8.5h14V12M10 20.5v-5h4v5"/>'),
    bowl: svg('<path d="M3 11.5h18a9 9 0 0 1-18 0Z"/><path d="M8.5 20.3h7"/><path d="m14 11.5 6.5-8M11 11.5l5.5-7"/>'),
    truck: svg('<path d="M2.5 6.5h11v10h-11z"/><path d="M13.5 9.5h4l3 3.5v3.5h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
    key: svg('<circle cx="8" cy="15.5" r="4.5"/><path d="m11.3 12.2 8.7-8.7M16.5 7l2.5 2.5M14 9.5l2 2"/>'),
    chip: svg('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9.5 9.5h5v5h-5zM9 2.5V6M15 2.5V6M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5"/>'),
    ruble: svg('<circle cx="12" cy="12" r="9"/><path d="M8.5 9h7M8.5 12h7M12 12v6"/>'),
  });
  const ico = (n) => window.SQIcons.get(n);
  const btn = (label, href, mod, attrs) => window.SQRender.btn(label, href, mod, attrs);

  /* ============================================================
     ЧИСЛА И СЛОВА
     ============================================================ */
  const NB = "\u00a0";
  const groups = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const money = (n) => groups(n) + NB + "₸";
  const mln = (n) => {
    const v = n / 1e6;
    return (Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ","));
  };
  const short = (n) => mln(n) + NB + "млн" + NB + "₸";

  function plural(n, one, few, many) {
    const t10 = n % 10, t100 = n % 100;
    if (t10 === 1 && t100 !== 11) return one;
    if (t10 >= 2 && t10 <= 4 && (t100 < 12 || t100 > 14)) return few;
    return many;
  }
  // «11-го» (с какого), «30-й» (по какой)
  const fromN = (n) => n + "-го";

  /* ---------- Типографика: предлоги и тире не висят в конце строки ---------- */
  const SHORT = /(^|[\s(«])(в|во|с|со|к|ко|и|а|но|на|по|о|об|от|до|из|за|у|не|без|для|при|под|над)\s+/gi;
  function nb(text) {
    return String(text == null ? "" : text)
      .replace(SHORT, (m, p, w) => p + w + NB)
      .replace(SHORT, (m, p, w) => p + w + NB)          // второй проход — для «и в», «а с»
      .replace(/\s+—/g, NB + "—")
      .replace(/SQ\s+(Market|MARKET|PLOV)/g, "SQ" + NB + "$1");
  }
  /* Последнее слово не остаётся в строке одно */
  const tail = (text) => nb(text).replace(/ (\S+)$/, NB + "$1");
  /* Текст в HTML: экранирование + «11-го» не рвётся по дефису */
  const html = (text) => esc(nb(text)).replace(/(\d+-(?:го|й))/g, '<span class="nw">$1</span>');

  /* Для заголовков с построчной анимацией: склеенные слова — в одном span,
     иначе разбивка на строки снова их разорвёт */
  function heading(el, text) {
    el.innerHTML = nb(text)
      .split(" ")
      .map((t) => (t.includes(NB) ? `<span class="nw">${esc(t.replace(/\u00a0/g, " "))}</span>` : esc(t)))
      .join(" ");
  }

  /* ============================================================
     ЭТАП: всё, что зависит от числа открытых магазинов
     ============================================================ */
  function stage(opened) {
    const tiers = D.tiers;
    const next = opened + 1;                                   // номер следующего открытия
    const idx = tiers.findIndex((t) => next >= t.from && next <= t.to);
    const tier = idx >= 0 ? tiers[idx] : null;
    const last = tiers[tiers.length - 1];
    return {
      opened,
      next,
      idx,                      // -1 — все ступени пройдены (после 100-го)
      tier,
      fee: tier ? tier.fee : null,
      left: tier ? tier.to - opened : 0,
      size: tier ? tier.to - tier.from + 1 : 0,
      soldOut: !tier && opened >= last.to,
      freeYear: opened < D.royalty.firstCount,   // первый год без роялти ещё действует
      freeLeft: Math.max(0, D.royalty.firstCount - opened),
    };
  }

  /* ============================================================
     WHATSAPP — общий текст + выбранный сценарий
     ============================================================ */
  const state = { scenario: "", cta: "", s: null };

  function scenarioTitle(id) {
    const s = D.form.scenarios.find((x) => x.id === id);
    return s ? s.title : "";
  }

  function waUrl() {
    let text = D.whatsapp.text;
    if (state.scenario) text += "\nСценарий: " + scenarioTitle(state.scenario);
    return `https://wa.me/${D.whatsapp.phoneRaw}?text=${encodeURIComponent(text)}`;
  }

  function syncWa() {
    const url = waUrl();
    $$("[data-wa]").forEach((a) => { a.href = url; });
  }

  /* ============================================================
     АНАЛИТИКА: Метрика / GA4 / dataLayer — что подключено
     ============================================================ */
  const Analytics = (function () {
    const a = D.analytics || {};
    window.dataLayer = window.dataLayer || [];

    function load() {
      if (a.ym) {
        /* Стандартный код счётчика Яндекс Метрики */
        (function (m, e, t, r, i, k, s) {
          m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
          m[i].l = 1 * new Date();
          k = e.createElement(t); s = e.getElementsByTagName(t)[0];
          k.async = 1; k.src = r; s.parentNode.insertBefore(k, s);
        })(window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");
        window.ym(Number(a.ym), "init", { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: true });
      }
      if (a.ga) {
        const s = document.createElement("script");
        s.async = true;
        s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(a.ga);
        document.head.appendChild(s);
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag("js", new Date());
        window.gtag("config", a.ga);
      }
    }

    function track(name, params = {}) {
      window.dataLayer.push(Object.assign({ event: name }, params));
      try { if (a.ym && window.ym) window.ym(Number(a.ym), "reachGoal", name, params); } catch (e) { /* без аналитики сайт работает */ }
      try { if (a.ga && window.gtag) window.gtag("event", name, params); } catch (e) { /* то же */ }
    }

    return { load, track };
  })();

  /* ============================================================
     ИСТОЧНИК ПЕРЕХОДА — запоминаем первый вход за сессию
     ============================================================ */
  const Source = (function () {
    const KEY = "sq-fr-source";
    let src = null;
    try { src = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { /* приватный режим */ }
    if (!src) {
      const q = new URLSearchParams(location.search);
      src = {
        utm_source: q.get("utm_source") || "",
        utm_medium: q.get("utm_medium") || "",
        utm_campaign: q.get("utm_campaign") || "",
        utm_content: q.get("utm_content") || "",
        utm_term: q.get("utm_term") || "",
        referrer: document.referrer || "",
        landing: location.href.split("#")[0],
      };
      try { sessionStorage.setItem(KEY, JSON.stringify(src)); } catch (e) { /* игнорируем */ }
    }
    return src;
  })();

  /* ============================================================
     1. ПЕРВЫЙ ЭКРАН
     ============================================================ */
  function heroStatic() {
    const h = D.hero;
    $("#fr-hero-label").textContent = h.label;
    heading($("#fr-hero-title"), h.title);
    $("#fr-hero-lead").textContent = nb(h.lead);
    $("#fr-hero-img").src = h.image;
    $("#fr-hero-cta").innerHTML =
      btn(D.form.submit, "#form", "btn--accent btn--lg", 'data-cta="hero"') +
      `<a class="btn btn--glass btn--lg" href="#" data-wa="hero" target="_blank" rel="noopener" data-magnetic>
         <span class="btn__fill"></span>
         <span class="btn__slot"><span>Написать в WhatsApp</span><span aria-hidden="true">Написать в WhatsApp</span></span>
         <span class="btn__ico">${ico("whatsapp")}${ico("whatsapp")}</span>
       </a>`;
  }

  /* «12–18 месяцев» и подстановка чисел в тексты вида «за {from}–{to} месяцев» */
  const pay = D.payback;
  const payText = () => `${pay.from}–${pay.to}${NB}месяцев`;
  const payFill = (t) => String(t || "").replace("{from}", pay.from).replace("{to}", pay.to);

  // «Осталось 3 места из 10» с полоской
  const places = (left, size) => `
    <div class="fr-offer__meter" role="img" aria-label="Занято ${size - left} из ${size} мест">
      <i style="--p:${Math.round(((size - left) / size) * 100)}%"></i>
    </div>
    <p class="fr-offer__left"><b>Осталось ${left} ${plural(left, "место", "места", "мест")}</b> из ${size}</p>`;

  function heroOffer(s) {
    const e = D.hero.earn || {};
    const row = (value, text) => `<li><b>${value}</b><span>${esc(nb(text))}</span></li>`;
    const rows = [];
    if (e.value) rows.push(row(payText(), "окупаемость магазина"));
    rows.push(s.fee != null
      ? row(esc(short(s.fee)), "разовый взнос")
      : row('<a href="#form" data-cta="hero-offer">Запросить условия</a>', "взнос для новых магазинов"));
    if (s.freeYear) rows.push(row("0" + NB + "₸", "год сопровождения"));

    // Сумма и всё, что после неё, держатся в одной строке
    const [hookA, hookB = ""] = (e.hook || `${e.kicker} {value}`).split("{value}");
    $("#fr-hero-hook").innerHTML = e.value
      ? `${esc(nb(hookA))}<span class="nw">${esc(e.value)}${esc(nb(hookB))}</span>`
      : `Окупаемость <span class="nw">${payText()}</span>`;

    $("#fr-offer").innerHTML = `
      <p class="fr-offer__kicker"><span class="fr-dot" aria-hidden="true"></span><span>${esc(nb(e.kicker || "Франшиза SQ Market"))}</span></p>
      <p class="fr-offer__fee">${e.value
        ? `<b>${esc(e.value)}</b><span>${esc(nb(e.unit || ""))}</span>`
        : `<b>${payText()}</b><span>окупаемость магазина</span>`}</p>
      <ul class="fr-offer__rows">${rows.join("")}</ul>
      ${e.value && e.note ? `<p class="fr-offer__note">${esc(nb(e.note))}</p>` : ""}`;
  }

  /* ============================================================
     1в. НАШИ ПРЕИМУЩЕСТВА — четыре карточки
     Необязательные строки (badge, more, tag, menu, led) можно удалить
     из franchise-data.js — карточка соберётся без них.
     ============================================================ */
  // Неоновые вывески с витрины магазина: цветная трубка + светлая сердцевина
  const tube = (color, ...paths) =>
    paths.map((p) => `<path d="${p}" stroke="${color}" stroke-width="4.4"/><path d="${p}" stroke="#fff" stroke-width="1.3" opacity=".85"/>`).join("");
  const neon = (cls, body) =>
    `<svg class="fr-neon ${cls}" viewBox="0 0 120 128" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  const NEON = {
    ramen: () => neon("fr-neon--ramen",
      tube("#7fd0ff", "M27 13 72 40", "M20 22 66 48") +
      tube("#ff9a1f", "M44 61c-5-9 4-11 1-20-2-8 8-9 8-1 0 8-4 11-1 21", "M60 61c-5-9 4-11 1-20-2-8 8-9 8-1 0 8-4 11-1 21", "M76 61c-3-7 3-9 1-15") +
      tube("#ff3b3b", "M17 61h86", "M22 61c2 21 18 32 38 32s36-11 38-32", "M47 93l-3 8h32l-3-8") +
      '<text x="60" y="122" text-anchor="middle" fill="#ff5a4f">РАМЕН</text>'),
    coffee: () => neon("fr-neon--coffee",
      tube("#ffe9b0", "M47 35c-6-7 6-11 0-21", "M60 35c-6-7 6-13 0-24", "M73 35c-6-7 6-11 0-21",
        "M30 45h60c0 25-9 40-30 40S30 70 30 45Z", "M90 51c17-3 17 24-5 23", "M21 92c13 8 65 8 78 0") +
      '<text x="60" y="122" text-anchor="middle" fill="#ffe9b0">COFFEE</text>'),
  };

  function advantages() {
    const a = D.advantages;
    const sec = $("#advantages");
    if (!sec) return;
    if (!a) { sec.hidden = true; return; }
    $("#fr-adv-label").textContent = a.label || "";
    heading($("#fr-adv-title"), a.title);
    $("#fr-adv-lead").textContent = nb(a.lead || "");

    const photo = (src, alt, w, h) =>
      `<div class="fr-ac__photo"><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" width="${w}" height="${h}"></div>`;
    const cards = [];

    if (a.format) {
      const f = a.format;
      cards.push(`
        <article class="fr-ac fr-ac--format" data-reveal>
          ${f.badge ? `<p class="fr-badge"><span class="fr-dot" aria-hidden="true"></span>${esc(nb(f.badge))}</p>` : ""}
          <p class="fr-sum">${(f.sum || []).map((w, i) => `
            <span class="fr-sum__row" style="--i:${i}">${i ? "<em>+</em>" : ""}<b>${esc(w.text)}</b>${w.image
              ? `<i class="fr-sum__pill"><img src="${esc(w.image)}" alt="" loading="lazy" decoding="async" width="360" height="180"></i>` : ""}</span>`).join(" ")}
          </p>
          <div class="fr-ac__body">
            <h3>${esc(nb(f.title))}</h3>
            <p>${esc(nb([f.text, f.more].filter(Boolean).join(" ")))}</p>
          </div>
        </article>`);
    }

    if (a.foodcourt) {
      const f = a.foodcourt;
      const line = `<span lang="ko">${esc(f.led || "")}</span><i>${esc(f.ledText || "")}</i>`;
      cards.push(`
        <article class="fr-ac fr-ac--food" data-reveal style="--d:90ms">
          ${f.led ? `<div class="fr-led" aria-hidden="true"><div class="fr-led__track">${line.repeat(8)}</div></div><div class="fr-lamp" aria-hidden="true"></div>` : ""}
          <div class="fr-ac__body">
            <div><h3>${esc(nb(f.title))}</h3><p>${esc(nb(f.text))}</p></div>
            ${NEON.ramen()}
          </div>
          <ol class="fr-steps">${(f.steps || []).map((st, i) => `
            <li class="fr-step" style="--i:${i}">
              <div class="fr-step__img"><img src="${esc(st.image)}" alt="" loading="lazy" decoding="async" width="720" height="900"></div>
              <span class="fr-step__n" aria-hidden="true">${i + 1}</span>
              <p class="fr-step__cap"><b>${esc(nb(st.title))}</b><span>${esc(nb(st.text || ""))}</span></p>
            </li>`).join("")}
          </ol>
        </article>`);
    }

    if (a.cafe) {
      const c = a.cafe;
      cards.push(`
        <article class="fr-ac fr-ac--cafe" data-reveal>
          <div class="fr-ac__body">
            <div class="fr-ac__top">${NEON.coffee()}${c.tag ? `<span class="fr-ac__tag">${esc(nb(c.tag))}</span>` : ""}</div>
            <h3>${esc(nb(c.title))}</h3>
            <p>${esc(nb(c.text))}</p>
            ${c.menu && c.menu.length ? `<dl class="fr-menu">${c.menu.map((m) => `
              <div><dt>${esc(nb(m.name))}</dt><dd>${m.items.map((x, i) => `<span class="nw">${esc(i ? x : x[0].toUpperCase() + x.slice(1))}</span>`).join(", ")}</dd></div>`).join("")}</dl>` : ""}
          </div>
          ${c.image ? photo(c.image, "Зона со столиками в SQ Market", 528, 840) : ""}
        </article>`);
    }

    if (a.rooms) {
      const r = a.rooms;
      cards.push(`
        <article class="fr-ac fr-ac--rooms" data-reveal style="--d:90ms">
          ${r.image ? photo(r.image, "Двери туалета и намазханы в зале магазина", 1120, 960) : ""}
          <div class="fr-ac__body"><h3>${esc(nb(r.title))}</h3><p>${esc(nb(r.text))}</p></div>
        </article>`);
    }
    $("#fr-adv").innerHTML = cards.join("");

    // световое пятно за курсором
    if (window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      $$(".fr-ac").forEach((card) => on(card, "pointermove", (e) => {
        const b = card.getBoundingClientRect();
        card.style.setProperty("--sx", (e.clientX - b.left).toFixed(0) + "px");
        card.style.setProperty("--sy", (e.clientY - b.top).toFixed(0) + "px");
      }));
    }
  }

  /* ============================================================
     2. ПОЛОСА ФАКТОВ, ФОРМАТ И УСЛОВИЯ СЕТИ
     ============================================================ */
  function strip() {
    const box = $("#fr-strip");
    if (!box || !D.strip) return;
    box.style.setProperty("--n", D.strip.length);
    box.innerHTML = D.strip
      .map((it, i) => `
        <div class="fr-fact" data-reveal style="--d:${i * 60}ms">
          <span class="fr-fact__ico">${ico(it.icon)}</span>
          <div><b>${esc(nb(it.value))}</b><span>${esc(nb(it.text))}</span></div>
        </div>`)
      .join("");
  }

  const n2 = (i) => String(i + 1).padStart(2, "0");

  /* «Витрина»: на компьютере фото стоит на месте и меняется, пока читаешь
     пункты справа; на телефоне у каждого пункта своё фото. */
  function format() {
    const f = D.format;
    const items = f.items;
    $("#fr-format-label").textContent = f.label;
    heading($("#fr-format-title"), f.title);
    $("#fr-format").innerHTML = `
      <div class="fr-show__stage" aria-hidden="true">
        <div class="fr-show__frame">
          ${items.map((it, i) => `
            <img class="fr-show__img ${i === 0 ? "is-on" : ""}" src="${esc(it.image)}" alt="" loading="lazy" decoding="async" width="960" height="1280">`).join("")}
          <div class="fr-show__meta">
            <span class="fr-show__tag" id="fr-show-tag">${esc(items[0].tag || "")}</span>
            <span class="fr-show__count"><b id="fr-show-n">01</b><i>/ ${n2(items.length - 1)}</i></span>
          </div>
          <div class="fr-show__bar"><i id="fr-show-bar" style="--p:${100 / items.length}%"></i></div>
        </div>
      </div>
      <ol class="fr-show__list">
        ${items.map((it, i) => `
          <li class="fr-item ${i === 0 ? "is-on" : ""}" data-item="${i}" data-reveal>
            <div class="fr-item__media">
              <img src="${esc(it.image)}" alt="${esc(it.title)}" loading="lazy" decoding="async" width="960" height="1280" style="object-position:${esc(it.pos || "50% 50%")}">
              ${it.tag ? `<span class="fr-card__tag">${esc(it.tag)}</span>` : ""}
            </div>
            <span class="fr-item__n" aria-hidden="true">${n2(i)}</span>
            <div class="fr-item__body">
              <h3><span class="fr-card__ico">${ico(it.icon)}</span><span>${esc(nb(it.title))}</span></h3>
              <p>${esc(nb(it.text))}</p>
              ${it.chips ? `<ul class="fr-chips">${it.chips.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
            </div>
          </li>`).join("")}
      </ol>
      ${f.note ? `<p class="fr-show__note">${esc(nb(f.note))}</p>` : ""}`;
  }

  /* Какой пункт сейчас у середины экрана — тот и на фото */
  function bindShowcase() {
    const root = $("#fr-format");
    const items = $$(".fr-item", root);
    const imgs = $$(".fr-show__img", root);
    if (!items.length || !("IntersectionObserver" in window)) return;
    let cur = 0;

    function activate(i) {
      if (i === cur) return;
      cur = i;
      items.forEach((el, k) => el.classList.toggle("is-on", k === i));
      imgs.forEach((el, k) => el.classList.toggle("is-on", k === i));
      const tag = $("#fr-show-tag");
      tag.textContent = D.format.items[i].tag || "";
      tag.classList.remove("is-swap");
      void tag.offsetWidth;                         // перезапуск анимации подписи
      tag.classList.add("is-swap");
      $("#fr-show-n").textContent = n2(i);
      $("#fr-show-bar").style.setProperty("--p", ((i + 1) / items.length) * 100 + "%");
    }

    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) activate(Number(e.target.dataset.item)); }),
      { rootMargin: "-46% 0px -46% 0px", threshold: 0 }
    );
    items.forEach((el) => obs.observe(el));
  }

  /* ============================================================
     2б. ГАЛЕРЕЯ И БЕГУЩАЯ СТРОКА
     ============================================================ */
  const thumb = (src) => src.replace(/\.jpg$/i, "-m.jpg");

  function gallery() {
    const g = D.gallery;
    const sec = $("#fr-gallery");
    if (!sec) return;
    if (!g || !g.items || !g.items.length) { sec.hidden = true; return; }
    $("#fr-gal-label").textContent = g.label;
    heading($("#fr-gal-title"), g.title);
    $("#fr-gal-hint").textContent = g.hint || "";
    $("#fr-gal-rail").innerHTML = g.items
      .map((it, i) => `
        <button class="fr-shot" type="button" data-shot="${i}" data-reveal style="--d:${Math.min(i, 5) * 70}ms" aria-label="Открыть фото: ${esc(it.cap)}">
          <img src="${esc(thumb(it.src))}" alt="${esc(it.cap)}" loading="lazy" decoding="async" width="600" height="800" draggable="false">
          <span class="fr-shot__cap"><i aria-hidden="true">${n2(i)}</i>${esc(it.cap)}</span>
        </button>`)
      .join("");
  }

  function bindGallery() {
    const rail = $("#fr-gal-rail");
    const g = D.gallery;
    if (!rail || !g || !g.items) return;
    const list = g.items.map((it) => ({ full: it.src, cap: it.cap }));
    const prev = $('[data-gal="-1"]');
    const next = $('[data-gal="1"]');

    // стрелки
    const step = () => {
      const card = $(".fr-shot", rail);
      return card ? (card.getBoundingClientRect().width + 16) * 2 : 400;
    };
    const mark = () => {
      const max = rail.scrollWidth - rail.clientWidth - 2;
      if (prev) prev.disabled = rail.scrollLeft <= 2;
      if (next) next.disabled = rail.scrollLeft >= max;
    };
    on(prev, "click", () => rail.scrollBy({ left: -step(), behavior: "smooth" }));
    on(next, "click", () => rail.scrollBy({ left: step(), behavior: "smooth" }));
    on(rail, "scroll", mark, { passive: true });
    on(window, "resize", mark);
    mark();

    // перетаскивание мышью; на телефоне лента листается пальцем сама
    let down = false, dragged = false, x0 = 0, left0 = 0;
    on(rail, "pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; dragged = false; x0 = e.clientX; left0 = rail.scrollLeft;
    });
    on(window, "pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (!dragged && Math.abs(dx) > 6) { dragged = true; rail.classList.add("is-drag"); }
      if (dragged) rail.scrollLeft = left0 - dx;
    });
    const up = () => {
      if (!down) return;
      down = false;
      rail.classList.remove("is-drag");
      setTimeout(() => { dragged = false; }, 0);      // клик после перетаскивания фото не открывает
    };
    on(window, "pointerup", up);
    on(window, "pointercancel", up);

    on(rail, "click", (e) => {
      const shot = e.target.closest("[data-shot]");
      if (!shot || dragged) return;
      Analytics.track("gallery_open", { index: Number(shot.dataset.shot) + 1 });
      window.SQLightbox.open(list, Number(shot.dataset.shot));
    });
  }

  function ticker() {
    const box = $("#fr-ticker");
    if (!box) return;
    if (!D.ticker || !D.ticker.length) { box.parentElement.hidden = true; return; }
    box.innerHTML = D.ticker.map((t) => `<span class="ticker__item">${esc(t)}</span>`).join("");
  }

  /* ============================================================
     3. ВЫГОДА: чек за взнос, ценники мастеров, «сами или с нами»
     ============================================================ */
  function feesStatic() {
    const f = D.fees;
    $("#fr-fees-label").textContent = f.label;
    $("#fr-fees-lead").textContent = nb(f.lead);
  }

  /* Работа мастеров: сколько берут на рынке, сколько у нас и какая разница.
     Экономию считаем от нижней границы рынка */
  const range = (a, b) => (a === b ? mln(a) : `${mln(a)}–${mln(b)}`) + NB + "млн" + NB + "₸";
  function works() {
    const rows = ((D.fees.prices && D.fees.prices.rows) || []).filter((x) => x.market && x.ours);
    const sum = (pick) => rows.reduce((acc, x) => acc + pick(x), 0);
    const from = sum((x) => x.market[0]);
    const to = sum((x) => x.market[1]);
    const ours = sum((x) => x.ours);
    return { rows, from, to, ours, save: Math.max(0, from - ours) };
  }

  function fees(s) {
    const f = D.fees;
    const r = f.receipt;
    const c = f.compare;
    const w = works();
    // «Платите 3, экономите от 7» — только пока экономия больше взноса
    const gain = s.fee != null && w.save > s.fee;
    heading($("#fr-fees-title"), gain
      ? f.title.replace("{fee}", short(s.fee)).replace("{save}", short(w.save))
      : f.titlePlain);

    const receipt = `
      <div class="fr-receipt">
        <div class="fr-receipt__out">
          <div class="fr-receipt__paper">
            <p class="fr-receipt__brand">SQ MARKET</p>
            <p class="fr-receipt__sub">${esc(r.title)}</p>
            <ul class="fr-receipt__rows">${r.rows.map((x) => `
              <li><div><b>${esc(nb(x.name))}</b><span>${esc(nb(x.text))}</span></div><i>${esc(r.mark)}</i></li>`).join("")}
            </ul>
            <p class="fr-receipt__total"><span>Итого</span>${s.fee != null
              ? `<b>${money(s.fee)}</b>`
              : '<a href="#form" data-cta="fees-ask">Запросить условия</a>'}</p>
            ${s.freeYear && r.foot ? `<p class="fr-receipt__foot">${esc(nb(r.foot))}</p>` : ""}
            ${r.note ? `<p class="fr-receipt__note">${esc(nb(r.note))}</p>` : ""}
            <div class="fr-receipt__code" aria-hidden="true"></div>
          </div>
        </div>
      </div>`;

    // Ценники: рыночная цена зачёркнута, наша крупно
    const tags = w.rows.length ? `
      <div class="fr-tags">
        <h3 class="fr-tags__rail">${esc(nb(f.prices.title))}</h3>
        <ul class="fr-tags__row">${w.rows.map((x, i) => `
          <li class="fr-tag" style="--i:${i}" data-in>
            <div class="fr-tag__paper">
              <div class="fr-tag__what"><b>${esc(nb(x.name))}</b><span>${esc(nb(x.text || ""))}</span></div>
              <div class="fr-tag__price">
                <p class="fr-tag__old"><span>${esc(nb(f.prices.market))}</span> <s>${esc(range(x.market[0], x.market[1]))}</s></p>
                <p class="fr-tag__new"><span class="sr-only">у наших мастеров </span>${esc(mln(x.ours))}<small>${NB}млн${NB}₸</small></p>
              </div>
              <i class="fr-tag__code" aria-hidden="true"></i>
            </div>
          </li>`).join("")}
        </ul>
      </div>` : "";

    const v = f.saving;
    const saving = w.save > 0 && v ? `
      <div class="fr-save">
        <p class="fr-save__sum"><b>от${NB}${esc(short(w.save))}</b><span>${esc(nb(v.unit))}</span></p>
        <div class="fr-save__calc">
          <dl>
            <div><dt>${esc(nb(v.market))}</dt><dd>${esc(range(w.from, w.to))}</dd></div>
            <div><dt>${esc(nb(v.ours))}</dt><dd>${esc(short(w.ours))}</dd></div>
          </dl>
          ${v.more ? `<p>${esc(nb(v.more))}</p>` : ""}
        </div>
      </div>` : "";

    const versus = `
      <div class="fr-vs" role="table" aria-label="Открытие магазина: сами или с SQ Market">
        <div class="fr-vs__row fr-vs__row--head" role="row">
          <span role="columnheader"><span class="sr-only">Что сравниваем</span></span>
          <span role="columnheader">${ico("close")}${esc(nb(c.self))}</span>
          <span role="columnheader">${ico("check")}${esc(nb(c.with))}</span>
        </div>
        ${c.rows.map((x) => `
        <div class="fr-vs__row" role="row">
          <b role="rowheader">${esc(nb(x.name))}</b>
          <span class="fr-vs__self" role="cell">${ico("close")}<span>${esc(tail(x.self))}</span></span>
          <span class="fr-vs__with" role="cell">${ico("check")}<span>${esc(tail(x.with))}</span></span>
        </div>`).join("")}
      </div>`;

    const cta = `
      <div class="fr-fees__cta">
        ${btn("Обсудить открытие", "#form", "btn--accent btn--lg", 'data-cta="fees" data-scenario="new"')}
        ${s.tier ? `<div class="fr-places"><p>${html(`Взнос ${short(s.fee)} для ${s.idx === 0 ? "первых " + s.tier.to : "ближайших " + s.size} магазинов`)}</p>${places(s.left, s.size)}</div>` : ""}
      </div>`;

    $("#fr-fees").innerHTML = `${receipt}<div class="fr-deal__side">${tags}${saving}${versus}</div>${cta}`;
  }

  /* ============================================================
     4. ОКУПАЕМОСТЬ: календарь на 24 месяца
     Рисуем только то, что знаем: срок возврата вложений.
     ============================================================ */
  function budgetStatic() {
    const b = D.budget;
    $("#fr-budget-label").textContent = b.label;
    heading($("#fr-budget-title"), payFill(b.title));
    $("#fr-budget-lead").textContent = nb(b.lead || "");

    const month = (m) => {
      const kind = m < pay.from ? "is-before" : m <= pay.to ? "is-pay" : "is-after";
      const mark = m === pay.from || m === pay.to ? m : "";
      return `<i class="fr-m ${kind}" style="--i:${m}">${mark}</i>`;
    };
    const year = (k) => `
      <div class="fr-pay__year"><span>${esc(b.years[k])}</span>${Array.from({ length: 12 }, (_, i) => month(k * 12 + i + 1)).join("")}</div>`;
    const need = b.need;

    $("#fr-budget-calc").innerHTML = `
      <div class="fr-pay__cal" role="img" aria-label="${esc(payFill("Календарь на два года: вложения возвращаются с {from}-го по {to}-й месяц работы"))}">
        ${b.years.map((_, k) => year(k)).join("")}
      </div>
      <ol class="fr-pay__steps">${b.steps.map((x, i) => `
        <li class="is-${["before", "pay", "after"][i]}"><b>${html(payFill(x.name))}</b><span>${esc(nb(x.text))}</span></li>`).join("")}
      </ol>
      <div class="fr-need">
        <h3>${esc(nb(need.title))}</h3>
        <ul>${need.items.map((x) => `
          <li>${ico(x.icon)}<div><b>${esc(nb(x.name))}</b><span>${esc(nb(x.text))}</span></div></li>`).join("")}
        </ul>
        <p>${esc(nb(need.sum).replace(/(\d+) (млн|м²)/g, "$1" + NB + "$2").replace("млн ₸", "млн" + NB + "₸"))}</p>
      </div>`;

    const e = b.existing;
    $("#fr-budget-existing").innerHTML = `
      <div class="fr-exist">
        <div class="fr-exist__media"><img src="${esc(e.image)}" alt="" loading="lazy" width="1400" height="1400"></div>
        <div class="fr-exist__body">
          <span class="fr-card__ico">${ico("store")}</span>
          <h3>${esc(nb(e.title))}</h3>
          <p>${esc(nb(e.text))}</p>
          ${btn(e.button, "#form", "btn--accent", 'data-cta="budget-existing" data-scenario="existing"')}
        </div>
      </div>`;
  }

  /* ============================================================
     5. ГОД СОПРОВОЖДЕНИЯ — 0 ₸
     Ноль сложен из двенадцати месяцев.
     ============================================================ */
  function royalty(s) {
    const r = D.royalty;
    const box = $("#fr-royalty");
    if (!s.freeYear) {
      const c = r.closed;
      box.innerHTML = `
        <div class="fr-zero fr-zero--closed">
          <div class="fr-zero__body"><h2>${esc(nb(c.title))}</h2><p>${esc(nb(c.text))}</p></div>
          ${btn(c.button, "#form", "btn--accent", 'data-cta="royalty"')}
        </div>`;
      return;
    }
    const arc = (i) => {
      const a0 = ((i * 30 + 3.5 - 90) * Math.PI) / 180, a1 = ((i * 30 + 26.5 - 90) * Math.PI) / 180, R = 74;
      const pt = (a) => `${(100 + R * Math.cos(a)).toFixed(2)} ${(100 + R * Math.sin(a)).toFixed(2)}`;
      return `<path style="--i:${i}" d="M${pt(a0)}A${R} ${R} 0 0 1 ${pt(a1)}"/>`;
    };
    box.innerHTML = `
      <div class="fr-zero">
        <div class="fr-zero__fig" role="img" aria-label="0 ₸">
          <svg viewBox="0 0 200 200" fill="none" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => arc(i)).join("")}
            <text x="100" y="98" text-anchor="middle">12</text><text class="is-small" x="100" y="120" text-anchor="middle">месяцев</text>
          </svg><b aria-hidden="true">₸</b>
        </div>
        <div class="fr-zero__body">
          <p class="fr-zero__tag">Для первых ${r.firstCount} магазинов · осталось ${s.freeLeft} ${plural(s.freeLeft, "место", "места", "мест")}</p>
          <h2>${esc(nb(r.title))}</h2>
          <p>${esc(nb(r.text))}</p>
          <p class="fr-zero__ask">${esc(nb(r.ask))}</p>
          ${btn(r.button, "#form", "btn--primary btn--lg", 'data-cta="royalty"')}
        </div>
      </div>`;
  }

  /* ============================================================
     6. ОТЗЫВ — показываем только согласованный
     ============================================================ */
  function review(rv) {
    const sec = $("#review");
    if (!rv || !rv.enabled || !String(rv.quote || "").trim() || !String(rv.name || "").trim()) {
      sec.hidden = true;
      return;
    }
    const role = rv.roleText || (rv.role === "customer" ? "Покупатель SQ Market" : "Партнёр SQ Market");
    const placeLabel = rv.role === "customer" ? "Магазин" : "Точка";
    $("#fr-review").innerHTML = `
      <span class="fr-review__mark" aria-hidden="true">“</span>
      <blockquote><p>${esc(nb(rv.quote))}</p></blockquote>
      <figcaption>
        <b>${esc(rv.name)}</b>
        <span>${esc(role)}${rv.place ? ` · ${placeLabel}: ${esc(rv.place)}` : ""}</span>
      </figcaption>`;
    sec.hidden = false;
  }

  /* ============================================================
     7. ЗАЯВКА
     ============================================================ */
  const DRAFT = "sq-fr-draft";

  function formStatic() {
    const f = D.form;
    $("#fr-form-label").textContent = f.label;
    heading($("#fr-form-title"), f.title);
    $("#fr-form-lead").textContent = nb(f.lead);
    $("#fr-consent-text").textContent = f.consent;
    $("#fr-submit-a").textContent = f.submit;
    $("#fr-submit-b").textContent = f.submit;

    $("#fr-scen").innerHTML = f.scenarios
      .map((sc) => `
        <div class="fr-scen__card" data-scen-card="${sc.id}">
          <span class="fr-card__ico">${ico(sc.icon)}</span>
          <div>
            <h3>${esc(nb(sc.title))}</h3>
            <p>${esc(nb(sc.text))}</p>
          </div>
          ${btn(sc.button, "#form-start", "btn--primary btn--sm", `data-cta="scenario-${sc.id}" data-scenario="${sc.id}"`)}
        </div>`)
      .join("");

    $("#fr-seg-opts").innerHTML = f.scenarios
      .map((sc) => `
        <label class="fr-seg__opt">
          <input type="radio" name="scenario" value="${sc.id}" required>
          <span>${ico(sc.icon)}${esc(sc.title)}</span>
        </label>`)
      .join("");

    $("#fr-contacts").innerHTML = `
      <a class="info-line" href="#" data-wa="form-side" target="_blank" rel="noopener">
        <span class="info-line__ico">${ico("whatsapp")}</span>
        <span><b>Написать в WhatsApp</b><span>Ответим на вопросы в переписке</span></span>
      </a>
      <a class="info-line" href="#" data-phone-line>
        <span class="info-line__ico">${ico("phone")}</span>
        <span><b data-phone-text></b><span>Звонок менеджеру франшизы</span></span>
      </a>`;
  }

  function setScenario(id, { focus = false } = {}) {
    state.scenario = id || "";
    $$('input[name="scenario"]').forEach((r) => { r.checked = r.value === id; });
    $$("[data-scen-card]").forEach((c) => c.classList.toggle("is-picked", c.dataset.scenCard === id));
    const seg = $("#fr-seg");
    if (id) { seg.classList.remove("is-error"); $("#fr-seg-err").textContent = ""; }
    syncWa();
    saveDraft();
    if (focus) setTimeout(() => { const n = $("#f-name"); if (n) n.focus({ preventScroll: true }); }, 650);
  }

  /* Телефон в виде +7 (7XX) XXX-XX-XX.
     Если в поле уже стоит «+», код страны набран. Без «+» — номер вставили
     или подставил браузер: 8 7XX… и 7 7XX… — полный номер, иначе это
     10 цифр без кода страны (777 111 22 33). */
  function phoneDigits(v) {
    const s = String(v).trim();
    let d = s.replace(/\D/g, "");
    if (!d) return "";
    if (!s.startsWith("+")) {
      if (d[0] === "8") d = "7" + d.slice(1);
      else if (!(d.length === 11 && d[0] === "7")) d = "7" + d;
    }
    if (d.length >= 2 && d[1] === "8") d = "7" + d.slice(2);    // «+7 8 701…» — восьмёрку набрали по привычке
    // код страны набрали второй раз: «+7 7 7XX…» (у казахстанских номеров код оператора начинается с 7)
    if (d.length === 12 && d.startsWith("777")) d = d.slice(1);
    return d;
  }
  function formatPhone(v) {
    const d = phoneDigits(v).slice(0, 11);
    if (!d) return "";
    const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
    // скобку и дефисы ставим только перед следующей группой — иначе стереть их нельзя
    let out = "+" + d[0];
    if (p[0]) out += " (" + p[0];
    if (p[1]) out += ") " + p[1];
    if (p[2]) out += "-" + p[2];
    if (p[3]) out += "-" + p[3];
    return out;
  }

  function saveDraft() {
    const f = $("#fr-form");
    if (!f) return;
    const d = {
      scenario: state.scenario,
      name: f.name.value, phone: f.phone.value,
      district: f.district.value, area: f.area.value,
      consent: f.consent.checked,
    };
    try { sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch (e) { /* игнорируем */ }
  }

  function loadDraft() {
    let d = null;
    try { d = JSON.parse(sessionStorage.getItem(DRAFT) || "null"); } catch (e) { /* игнорируем */ }
    if (!d) return;
    const f = $("#fr-form");
    ["name", "phone", "district", "area"].forEach((k) => { if (d[k]) f[k].value = d[k]; });
    f.consent.checked = !!d.consent;
    if (d.scenario) setScenario(d.scenario);
  }

  function setFieldError(input, msg) {
    const field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("is-error", !!msg);
    const err = $(".field__err", field);
    if (err) err.textContent = msg || "";
  }

  function validate() {
    const f = $("#fr-form");
    let first = null;
    const mark = (el, msg) => { if (msg && !first) first = el; };

    // сценарий
    const segMsg = state.scenario ? "" : "Выберите вариант";
    $("#fr-seg").classList.toggle("is-error", !!segMsg);
    $("#fr-seg-err").textContent = segMsg;
    mark($('input[name="scenario"]'), segMsg);

    // имя
    const nameMsg = f.name.value.trim().length < 2 ? "Напишите, как к вам обращаться" : "";
    setFieldError(f.name, nameMsg); mark(f.name, nameMsg);

    // телефон: 11 цифр, казахстанский или российский номер
    const d = phoneDigits(f.phone.value);
    const phoneMsg = !f.phone.value.trim() ? "Укажите телефон"
      : (d.length !== 11 || d[0] !== "7") ? "Проверьте номер: +7 и 10 цифр" : "";
    setFieldError(f.phone, phoneMsg); mark(f.phone, phoneMsg);

    // площадь — необязательна, но если есть, то числом
    const area = f.area.value.trim();
    const areaMsg = area && !/^\d{1,5}$/.test(area) ? "Только число, например 120" : "";
    setFieldError(f.area, areaMsg); mark(f.area, areaMsg);

    // согласие
    const cMsg = f.consent.checked ? "" : "Нужно согласие, чтобы мы могли связаться с вами";
    $("#fr-consent-wrap").classList.toggle("is-error", !!cMsg);
    $("#fr-consent-err").textContent = cMsg;
    mark(f.consent, cMsg);

    if (first) first.focus();
    return !first;
  }

  function payload() {
    const f = $("#fr-form");
    const s = state.s;
    return Object.assign({
      scenario: scenarioTitle(state.scenario),
      scenario_id: state.scenario,
      name: f.name.value.trim(),
      phone: formatPhone(f.phone.value),
      district: f.district.value.trim(),
      area: f.area.value.trim(),
      consent: f.consent.checked ? "да" : "нет",
      cta: state.cta || "прямо к форме",
      fee_now: s && s.fee != null ? money(s.fee) : "по запросу",
      opening_no: s ? s.next : "",
      device: window.SQCore.isMobile() ? "телефон" : "компьютер",
      page: location.href.split("#")[0],
      sent_at: new Date().toISOString(),
    }, Source);
  }

  /* Текст заявки для WhatsApp — когда таблица ещё не подключена */
  function leadText(p) {
    return [
      D.whatsapp.text,
      "Сценарий: " + p.scenario,
      "Имя: " + p.name,
      "Телефон: " + p.phone,
      p.district ? "Район / ЖК: " + p.district : "",
      p.area ? "Площадь: " + p.area + " м²" : "",
    ].filter(Boolean).join("\n");
  }

  function setBusy(on) {
    const b = $("#fr-submit");
    b.disabled = on;
    b.classList.toggle("is-busy", on);
    const label = on ? "Отправляем…" : D.form.submit;
    $("#fr-submit-a").textContent = label;
    $("#fr-submit-b").textContent = label;
  }

  function showError() {
    const box = $("#fr-form-error");
    const e = D.form.error;
    box.innerHTML = `
      <b>${esc(e.title)}</b>
      <p>${esc(e.text)}</p>
      <div class="row">
        <button class="btn btn--primary btn--sm" type="submit" data-magnetic>
          <span class="btn__fill"></span>
          <span class="btn__slot"><span>Отправить ещё раз</span><span aria-hidden="true">Отправить ещё раз</span></span>
        </button>
        <a class="btn btn--ghost btn--sm" href="${waUrl()}" data-wa="form-error" target="_blank" rel="noopener" data-magnetic>
          <span class="btn__fill"></span>
          <span class="btn__slot"><span>Написать в WhatsApp</span><span aria-hidden="true">Написать в WhatsApp</span></span>
        </a>
      </div>`;
    box.hidden = false;
  }

  function showDone({ viaWa = false, waLink = "" } = {}) {
    const ok = D.form.success;
    const done = $("#fr-done");
    done.innerHTML = viaWa
      ? `<span class="fr-done__ico">${ico("whatsapp")}</span>
         <h3>Осталось нажать «Отправить» в WhatsApp</h3>
         <p>Мы собрали заявку в сообщение. Если чат не открылся — нажмите кнопку ниже.</p>
         <div class="row">${btn("Открыть WhatsApp", waLink, "btn--accent", 'target="_blank" rel="noopener"')}</div>`
      : `<span class="fr-done__ico">${ico("check")}</span>
         <h3>${esc(ok.title)}</h3>
         <p>${esc(ok.text)}</p>
         <div class="row">
           <a class="btn btn--ghost btn--sm" href="#" data-wa="form-done" target="_blank" rel="noopener" data-magnetic>
             <span class="btn__fill"></span>
             <span class="btn__slot"><span>Написать в WhatsApp</span><span aria-hidden="true">Написать в WhatsApp</span></span>
           </a>
           <button class="fr-done__again" type="button" data-again>Отправить ещё одну заявку</button>
         </div>`;
    $("#fr-form").hidden = true;
    done.hidden = false;
    syncWa();
    window.SQUI.refresh();
    window.SQCore.scrollToId("form");
  }

  async function submit(e) {
    e.preventDefault();
    const f = $("#fr-form");
    $("#fr-form-error").hidden = true;
    if (!validate()) return;

    // бот заполнил скрытое поле — делаем вид, что всё хорошо
    if (f.company.value) { showDone(); return; }

    const p = payload();
    const url = (D.panel && D.panel.url) || "";

    // Таблица ещё не подключена — заявка уходит в WhatsApp готовым текстом
    if (!url) {
      const link = `https://wa.me/${D.whatsapp.phoneRaw}?text=${encodeURIComponent(leadText(p))}`;
      Analytics.track("whatsapp_click", { placement: "form-fallback", scenario: p.scenario_id });
      window.open(link, "_blank", "noopener");
      showDone({ viaWa: true, waLink: link });
      return;
    }

    setBusy(true);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      // text/plain — «простой» запрос без предварительной проверки CORS,
      // так его принимает Apps Script
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(Object.assign({ action: "lead" }, p)),
        signal: ctrl.signal,
        redirect: "follow",
      });
      clearTimeout(timer);
      const out = await res.json().catch(() => null);
      if (!res.ok || !out || !out.ok) throw new Error("bad response");

      Analytics.track("lead_submit", { scenario: p.scenario_id, cta: p.cta, fee: p.fee_now });
      try { sessionStorage.removeItem(DRAFT); } catch (err) { /* игнорируем */ }
      showDone();
    } catch (err) {
      Analytics.track("lead_error", { scenario: p.scenario_id });
      showError();
    } finally {
      setBusy(false);
    }
  }

  function bindForm() {
    const f = $("#fr-form");

    on(f, "submit", submit);
    on(f, "input", (e) => {
      if (e.target === f.phone) {
        const pos = f.phone.value.length;
        f.phone.value = formatPhone(f.phone.value);
        if (pos === 0) f.phone.value = "";
      }
      if (e.target === f.area) f.area.value = f.area.value.replace(/\D/g, "").slice(0, 5);
      if (e.target.closest(".field")) setFieldError(e.target, "");
      if (e.target === f.consent) { $("#fr-consent-wrap").classList.remove("is-error"); $("#fr-consent-err").textContent = ""; }
      saveDraft();
    });
    on(f, "change", (e) => {
      if (e.target.name === "scenario") setScenario(e.target.value);
      if (e.target === f.consent) { $("#fr-consent-wrap").classList.remove("is-error"); $("#fr-consent-err").textContent = ""; saveDraft(); }
    });
    on(f.phone, "focus", () => { if (!f.phone.value) f.phone.value = "+7 "; });
    on(f.phone, "blur", () => { if (f.phone.value.trim() === "+7") f.phone.value = ""; });

    on($("#fr-done"), "click", (e) => {
      if (!e.target.closest("[data-again]")) return;
      f.reset();
      setScenario(state.scenario);
      $("#fr-done").hidden = true;
      f.hidden = false;
    });
  }

  /* ============================================================
     8. КЛИКИ: источник кнопки, сценарий, WhatsApp
     ============================================================ */
  function bindClicks() {
    on(document, "click", (e) => {
      const wa = e.target.closest("[data-wa]");
      if (wa) {
        wa.href = waUrl();                        // на случай, если сценарий только что сменился
        Analytics.track("whatsapp_click", { placement: wa.dataset.wa || "", scenario: state.scenario });
        return;
      }

      const cta = e.target.closest("[data-cta]");
      if (cta) state.cta = cta.dataset.cta;

      const sc = e.target.closest("[data-scenario]");
      if (sc) setScenario(sc.dataset.scenario, { focus: true });

      // кнопки сценария ведут к форме, а не к шапке секции
      const a = e.target.closest('a[href="#form-start"]');
      if (a) {
        e.preventDefault();
        const target = window.SQCore.isMobile() ? "fr-seg" : "form";
        window.SQCore.scrollToId(target);
      }
    });
  }

  /* ============================================================
     8б. ПЕРВЫЙ ЭКРАН ЗА МЫШЬЮ и НИЖНЯЯ ПАНЕЛЬ НА ТЕЛЕФОНЕ
     ============================================================ */
  function heroMotion() {
    const hero = $(".fr-hero");
    if (!hero || !window.matchMedia) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      hero.style.setProperty("--mx", cx.toFixed(4));
      hero.style.setProperty("--my", cy.toFixed(4));
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    on(hero, "pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
      kick();
    });
    on(hero, "pointerleave", () => { tx = 0; ty = 0; kick(); });
  }

  function bindDock() {
    const dock = $("#fr-dock");
    if (!dock || !("IntersectionObserver" in window)) return;
    $("#fr-dock-wa").innerHTML = ico("whatsapp");
    $("#fr-dock-fee").textContent = "окупаемость " + payText();
    const seen = { hero: true, form: false, foot: false };
    const sync = () => {
      const show = !seen.hero && !seen.form && !seen.foot;
      dock.classList.toggle("is-shown", show);
      document.body.classList.toggle("has-dock", show);
    };
    const watch = (el, key, margin) => {
      if (!el) return;
      new IntersectionObserver((en) => { seen[key] = en[0].isIntersecting; sync(); }, { rootMargin: margin || "0px" }).observe(el);
    };
    watch($(".fr-hero"), "hero");
    watch($(".fr-apply__main"), "form", "0px 0px -20% 0px");
    watch($(".site-footer"), "foot");
  }

  /* ============================================================
     9. ДАННЫЕ ПАНЕЛИ (Google-таблица)
     ============================================================ */
  const CACHE = "sq-fr-panel";

  function testOverride() {
    const v = new URLSearchParams(location.search).get("opened");
    if (v === null || !/^\d{1,4}$/.test(v)) return null;
    return parseInt(v, 10);
  }

  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE) || "null"); } catch (e) { return null; }
  }

  async function fetchPanel() {
    const url = D.panel && D.panel.url;
    if (!url) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), D.panel.timeoutMs || 6000);
    try {
      const res = await fetch(url + (url.includes("?") ? "&" : "?") + "action=config&t=" + Date.now(), {
        signal: ctrl.signal, redirect: "follow",
      });
      const out = await res.json();
      if (!out || !out.ok || typeof out.opened !== "number") return null;
      try { localStorage.setItem(CACHE, JSON.stringify({ opened: out.opened, review: out.review || null, t: Date.now() })); } catch (e) { /* игнорируем */ }
      return out;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /* ============================================================
     ПРИМЕНИТЬ ЧИСЛО ОТКРЫТЫХ МАГАЗИНОВ КО ВСЕМ БЛОКАМ
     ============================================================ */
  function apply(opened) {
    const n = Math.max(0, Math.floor(Number(opened) || 0));
    if (state.s && state.s.opened === n) return;
    const s = stage(n);
    state.s = s;
    heroOffer(s);
    fees(s);
    royalty(s);
    document.documentElement.dataset.frStage = s.idx;
    window.SQUI.refresh();
    // карточка стоит у нижнего края первого экрана — показываем её сразу, не дожидаясь прокрутки
    $("#fr-offer").classList.add("is-in");
  }

  return {
    stage,
    apply,
    async init() {
      heroStatic();
      strip();
      advantages();
      format();
      bindShowcase();
      gallery();
      bindGallery();
      ticker();
      heroMotion();
      bindDock();
      feesStatic();
      budgetStatic();
      formStatic();
      bindForm();
      bindClicks();
      loadDraft();

      const override = testOverride();
      const cache = readCache();
      apply(override != null ? override : cache && typeof cache.opened === "number" ? cache.opened : D.opened);
      review(cache && cache.review ? cache.review : D.review);
      syncWa();

      $$("[data-phone-line]").forEach((a) => (a.href = "tel:+" + window.SQ.config.phoneRaw));
      $$("[data-phone-text]").forEach((b) => (b.textContent = window.SQ.config.phone));

      Analytics.load();

      // Свежие данные из таблицы менеджера
      const remote = await fetchPanel();
      if (remote) {
        if (override == null) apply(remote.opened);
        review(remote.review || D.review);
        window.SQUI.refresh();
      }
    },
  };
})();

/* ============================================================
   ЗАПУСК СТРАНИЦЫ
   ============================================================ */
(function () {
  function boot() {
    window.SQ_NAV = window.SQ_FR.nav;   // своё меню вместо разделов главной
    if (window.SQ_FR.draft) document.querySelector(".site-header .brand").dataset.draft = window.SQ_FR.draft;

    window.SQCore.init();
    window.SQFranchise.init();

    // телефон и футер — как на остальных страницах
    const c = window.SQ.config;
    window.SQCore.$$("[data-phone]").forEach((el) => {
      el.textContent = c.phone;
      if (el.tagName === "A") el.href = "tel:+" + c.phoneRaw;
    });
    const nav = document.getElementById("footer-nav");
    if (nav) nav.innerHTML = window.SQ_FR.nav.map((n) => `<li><a href="#${n.id}">${n.label}</a></li>`).join("");
    window.SQCore.$$("#year").forEach((el) => (el.textContent = new Date().getFullYear()));

    window.SQUI.init();
    window.SQNav.init();

    if (location.hash.length > 1) {
      setTimeout(() => window.SQCore.scrollToId(location.hash.slice(1)), 400);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
