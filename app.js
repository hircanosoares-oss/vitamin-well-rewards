/*
  Vitamin Well Rewards – klikbar prototype til brugertest (bachelorprojekt).
  Ikke en officiel Vitamin Well-løsning.

  Data gemmes kun i browserens localStorage på den enkelte telefon.
  Datamodellen følger samme tabeller som projektets ER-diagram:
  member, brand, product, registration, point_entry, reward, redemption, consent_event.
*/
(() => {
  "use strict";

  // ---------- Stamdata ----------
  const BRANDS = [
    { id: 1, name: "NOCCO" },
    { id: 2, name: "Barebells" },
    { id: 3, name: "Vitamin Well" },
    { id: 4, name: "NOBE" },
  ];

  // Produkter identificeres ved deres stregkode (EAN-13).
  // De to første er rigtige NOCCO-stregkoder (kilde: DTU Fødevareinstituttet 2025, bilag).
  // De fire 200-koder er fiktive testkoder (200-serien er reserveret til intern brug) og findes i testkoder.html.
  const PRODUCTS = [
    { ean: "7340131602593", brandId: 1, name: "NOCCO Blood Orange", points: 50 },
    { ean: "7340131605129", brandId: 1, name: "NOCCO Focus Grand Sour", points: 50 },
    { ean: "2004100000012", brandId: 1, name: "NOCCO testdåse", points: 50 },
    { ean: "2004200000028", brandId: 2, name: "Barebells testbar", points: 50 },
    { ean: "2004300000034", brandId: 3, name: "Vitamin Well testflaske", points: 40 },
    { ean: "2004400000040", brandId: 4, name: "NOBE testflaske", points: 40 },
  ];

  const REWARDS = [
    { id: 1, brandId: 3, name: "Gratis Vitamin Well", points: 400 },
    { id: 2, brandId: 4, name: "Gratis NOBE", points: 400 },
    { id: 3, brandId: 1, name: "Gratis NOCCO", points: 500 },
    { id: 4, brandId: 2, name: "Gratis Barebells", points: 500 },
  ];

  const WELCOME_BONUS = 100;
  const DAILY_LIMIT = 5;
  const SAME_PRODUCT_COOLDOWN_MS = 60 * 1000;
  const STORE_KEY = "vwr-prototype-v1";

  // ---------- Lager (localStorage) ----------
  let memoryFallback = null;
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return memoryFallback;
    }
  }
  function save(data) {
    memoryFallback = data;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch { /* privat tilstand: data bliver kun i hukommelsen */ }
  }
  function wipe() {
    memoryFallback = null;
    try { localStorage.removeItem(STORE_KEY); } catch { /* ignorer */ }
  }

  let db = load();
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const nowIso = () => new Date().toISOString();

  function newDb(name, marketing) {
    const memberId = uid();
    return {
      member: { id: memberId, name, adult: true, createdAt: nowIso(), goalRewardId: 3, testMode: false },
      consent_event: [{ id: uid(), marketing: !!marketing, at: nowIso() }],
      registration: [],
      redemption: [],
      point_entry: [{ id: uid(), delta: WELCOME_BONUS, reason: "Velkomstbonus", at: nowIso() }],
    };
  }

  const balance = () => db.point_entry.reduce((s, e) => s + e.delta, 0);
  const brandName = id => BRANDS.find(b => b.id === id)?.name ?? "";
  const rewardById = id => REWARDS.find(r => r.id === id);
  const lc = name => name.replace(/^Gratis /, "gratis ");
  const marketingConsent = () => db.consent_event.at(-1)?.marketing ?? false;

  // ---------- Forretningsregler ----------
  function registerScan(rawCode) {
    const code = String(rawCode).replace(/\D/g, "");
    const product = PRODUCTS.find(p => p.ean === code);
    if (!product) {
      return { ok: false, title: "Vi kender ikke den stregkode", text: "Kun NOCCO, Barebells, Vitamin Well og NOBE giver point. Tjek, at hele stregkoden er med, og prøv igen." };
    }
    const now = Date.now();
    const last = [...db.registration].reverse().find(r => r.ean === code);
    if (last && now - Date.parse(last.at) < SAME_PRODUCT_COOLDOWN_MS) {
      return { ok: false, title: "Allerede registreret", text: `${product.name} er lige blevet scannet. Vent et minut, hvis du har købt en til.` };
    }
    const today = new Date().toDateString();
    const todayCount = db.registration.filter(r => new Date(r.at).toDateString() === today).length;
    if (!db.member.testMode && todayCount >= DAILY_LIMIT) {
      return { ok: false, title: "Dagens grænse er nået", text: `Du kan scanne ${DAILY_LIMIT} produkter om dagen. Scan igen i morgen.` };
    }
    const reg = { id: uid(), ean: code, productName: product.name, brandId: product.brandId, at: nowIso() };
    db.registration.push(reg);
    db.point_entry.push({ id: uid(), delta: product.points, registrationId: reg.id, reason: product.name, at: reg.at });
    save(db);
    return { ok: true, product };
  }

  function redeem(rewardId) {
    const reward = rewardById(rewardId);
    if (!reward) return { ok: false, text: "Belønningen findes ikke." };
    if (balance() < reward.points) return { ok: false, text: `Du mangler ${reward.points - balance()} point.` };
    const coupon = "VW-" + Math.random().toString(36).slice(2, 6).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    const red = { id: uid(), rewardId, coupon, at: nowIso(), used: false };
    db.redemption.push(red);
    db.point_entry.push({ id: uid(), delta: -reward.points, redemptionId: red.id, reason: reward.name, at: red.at });
    save(db);
    return { ok: true, reward, coupon };
  }

  // ---------- Hjælpere til visning ----------
  const $ = id => document.getElementById(id);
  const fmtDate = iso => new Date(iso).toLocaleString("da-DK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const fmtDay = iso => new Date(iso).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" });

  function el(tag, props = {}, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const c of children) n.append(c);
    return n;
  }

  let toastTimer;
  function toast(text) {
    const t = $("toast");
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 2600);
  }

  function dialog(nodes, closeLabel = "OK") {
    const body = $("dialog-body");
    body.replaceChildren(...nodes);
    $("dialog-close").textContent = closeLabel;
    const d = $("dialog");
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
  }

  function miniCan(fill) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 120 200");
    svg.setAttribute("class", "reward-can");
    svg.setAttribute("aria-hidden", "true");
    const level = 190 - 172 * Math.min(fill, 1);
    const clipId = "c" + Math.random().toString(36).slice(2);
    const body = "M22 18h76l6 14v144l-6 14H22l-6-14V32z";
    svg.innerHTML =
      `<defs><clipPath id="${clipId}"><path d="${body}"/></clipPath></defs>` +
      `<path d="M28 10h64l6 8H22z" fill="#13213A"/>` +
      `<path d="${body}" fill="#fff"/>` +
      `<rect x="0" y="${level}" width="120" height="200" clip-path="url(#${clipId})" fill="${fill >= 1 ? "#F29E0C" : "#FFC53D"}"/>` +
      `<path d="${body}" fill="none" stroke="#13213A" stroke-width="6"/>`;
    return svg;
  }

  // ---------- Visninger ----------
  const VIEWS = ["start", "home", "scan", "rewards", "profile"];
  let current = null;

  function go(view) {
    if (!db && view !== "start") view = "start";
    if (current === "scan" && view !== "scan") stopCamera();
    current = view;
    for (const v of VIEWS) $("view-" + v).hidden = v !== view;
    $("tabs").hidden = view === "start";
    document.querySelectorAll("#tabs button").forEach(b => {
      if (b.dataset.go === view) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (view === "home") renderHome();
    if (view === "rewards") renderRewards();
    if (view === "profile") renderProfile();
    if (view === "scan") startCamera();
    window.scrollTo(0, 0);
  }

  function renderHome() {
    const pts = balance();
    const goal = rewardById(db.member.goalRewardId) ?? REWARDS[0];
    $("home-hello").textContent = `Hej ${db.member.name}`;
    $("home-points").textContent = pts;
    const p = Math.min(pts / goal.points, 1);
    const y = 190 - 172 * p;
    requestAnimationFrame(() => { $("liquid").style.transform = `translateY(${y}px)`; });
    document.querySelector(".can-meter").classList.toggle("full", p >= 1);
    $("meter-label").textContent = p >= 1
      ? `Du har nok til ${lc(goal.name)}`
      : `${goal.points - pts} point til ${lc(goal.name)}`;

    const list = $("home-recent");
    list.replaceChildren();
    const recent = [...db.point_entry].reverse().slice(0, 5);
    for (const e of recent) {
      list.append(el("li", {},
        el("span", {}, e.reason, el("span", { class: "when" }, fmtDate(e.at))),
        el("span", { class: "delta" + (e.delta < 0 ? " minus" : "") }, (e.delta > 0 ? "+" : "−") + Math.abs(e.delta))
      ));
    }
  }

  function renderRewards() {
    const pts = balance();
    $("rewards-points").textContent = pts;
    const list = $("rewards-list");
    list.replaceChildren();
    for (const r of REWARDS) {
      const p = Math.min(pts / r.points, 1);
      const isGoal = r.id === db.member.goalRewardId;
      const bar = el("div", { class: "bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(r.points), "aria-valuenow": String(Math.min(pts, r.points)), "aria-label": `Fremskridt mod ${r.name}` }, el("span"));
      bar.firstChild.style.width = (p * 100).toFixed(0) + "%";
      const actions = el("div", { class: "reward-actions" });
      if (p >= 1) {
        actions.append(el("span", { class: "tag" }, "Klar"), el("button", { class: "btn btn-primary", type: "button", onclick: () => onRedeem(r.id) }, "Hent gratis produkt"));
      } else {
        actions.append(el("span", { class: "tag" }, `Mangler ${r.points - pts} point`));
        if (!isGoal) actions.append(el("button", { class: "link", type: "button", onclick: () => { setGoal(r.id); renderRewards(); } }, "Sæt som mål"));
        else actions.append(el("span", { class: "tag" }, "Dit mål"));
      }
      list.append(el("li", { class: "reward" + (isGoal ? " goal" : "") },
        miniCan(p),
        el("div", {}, el("h3", {}, r.name), el("p", {}, `${r.points} point`), bar),
        actions
      ));
    }

    const coupons = $("coupons-list");
    coupons.replaceChildren();
    if (!db.redemption.length) {
      coupons.append(el("li", { class: "empty" }, "Når du henter et gratis produkt, ligger kuponen her."));
    }
    for (const c of [...db.redemption].reverse()) {
      const r = rewardById(c.rewardId);
      coupons.append(el("li", {},
        el("span", {}, r?.name ?? "Belønning", el("span", { class: "when" }, fmtDate(c.at) + (c.used ? ", brugt" : ""))),
        c.used ? el("span", { class: "delta minus" }, "Brugt")
               : el("button", { class: "link", type: "button", onclick: () => showCoupon(c) }, "Vis kupon")
      ));
    }
  }

  function renderProfile() {
    $("profile-name").textContent = db.member.name;
    $("profile-since").textContent = fmtDay(db.member.createdAt);
    $("profile-scans").textContent = db.registration.length;
    $("profile-marketing").checked = marketingConsent();
    $("profile-testmode").checked = !!db.member.testMode;
  }

  function setGoal(id) {
    db.member.goalRewardId = id;
    save(db);
  }

  function onRedeem(id) {
    const res = redeem(id);
    if (!res.ok) { toast(res.text); return; }
    renderRewards();
    showCoupon(db.redemption.at(-1), true);
  }

  function showCoupon(c, fresh = false) {
    const r = rewardById(c.rewardId);
    dialog([
      el("h2", {}, fresh ? `${r.name} er din` : r.name),
      el("p", {}, "Vis koden ved kassen. Kassen markerer den som brugt."),
      el("span", { class: "big-code" }, c.coupon),
      el("button", { class: "link", type: "button", onclick: () => { c.used = true; save(db); $("dialog").close(); renderRewards(); toast("Kuponen er markeret som brugt"); } }, "Marker som brugt (test)"),
      el("p", { class: "fine" }, "Prototype: kuponen kan ikke bruges i butikker."),
    ], "Luk");
  }

  function openGoalPicker() {
    const choices = el("div", { class: "goal-choices" });
    for (const r of REWARDS) {
      choices.append(el("button", {
        type: "button",
        "aria-pressed": String(r.id === db.member.goalRewardId),
        onclick: () => { setGoal(r.id); $("dialog").close(); renderHome(); },
      }, `${r.name}, ${r.points} point`));
    }
    dialog([el("h2", {}, "Hvad sparer du op til?"), choices], "Annuller");
  }

  function afterScan(code) {
    const res = registerScan(code);
    if (!res.ok) {
      dialog([el("h2", {}, res.title), el("p", {}, res.text)], "Prøv igen");
      return false;
    }
    const goal = rewardById(db.member.goalRewardId);
    const missing = Math.max(goal.points - balance(), 0);
    dialog([
      el("h2", {}, `+${res.product.points} point`),
      el("p", {}, `${res.product.name} er registreret. Du har nu ${balance()} point.`),
      el("p", {}, missing === 0 ? `Du har nok til ${lc(goal.name)}. Hent det under Belønninger.` : `${missing} point til ${lc(goal.name)}.`),
    ], "Fedt");
    $("dialog").addEventListener("close", () => go("home"), { once: true });
    return true;
  }

  // ---------- Kamera (indlæses først, når man åbner Scan, så appen starter hurtigt) ----------
  let scanner = null;
  let libPromise = null;
  let handling = false;
  let ignoreCode = null;
  let ignoreUntil = 0;

  function loadLib() {
    if (window.Html5Qrcode) return Promise.resolve();
    if (!libPromise) {
      libPromise = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "vendor/html5-qrcode.min.js";
        s.onload = resolve;
        s.onerror = () => { libPromise = null; reject(new Error("load")); };
        document.head.append(s);
      });
    }
    return libPromise;
  }

  async function startCamera() {
    const status = $("camera-status");
    status.textContent = "Starter kamera …";
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      status.textContent = "Kameraet kræver en sikker forbindelse (https). Indtast stregkoden nedenfor.";
      return;
    }
    try {
      await loadLib();
      if (current !== "scan") return;
      const F = window.Html5QrcodeSupportedFormats;
      scanner = new window.Html5Qrcode("reader", {
        formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.QR_CODE],
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      await scanner.start(
        { facingMode: "environment" },
        { fps: 12, qrbox: (w, h) => ({ width: Math.floor(w * 0.76), height: Math.floor(h * 0.24) }) },
        text => {
          if (handling) return;
          if (text === ignoreCode && Date.now() < ignoreUntil) return;
          handling = true;
          if (navigator.vibrate) navigator.vibrate(60);
          stopCamera().then(() => {
            const ok = afterScan(text);
            handling = false;
            if (!ok) $("dialog").addEventListener("close", () => {
              // Undgå at samme stregkode bliver læst igen med det samme, mens brugeren stadig holder produktet op.
              ignoreCode = text;
              ignoreUntil = Date.now() + 4000;
              if (current === "scan") startCamera();
            }, { once: true });
          });
        },
        () => {}
      );
      status.textContent = "Leder efter en stregkode …";
    } catch (e) {
      status.textContent = "Kameraet kunne ikke starte. Giv adgang til kameraet i browseren, eller indtast stregkoden nedenfor.";
    }
  }

  async function stopCamera() {
    if (!scanner) return;
    const s = scanner;
    scanner = null;
    try { if (s.isScanning) await s.stop(); s.clear(); } catch { /* allerede stoppet */ }
  }

  // ---------- Hændelser ----------
  $("start-form").addEventListener("submit", e => {
    e.preventDefault();
    const name = $("start-name").value.trim();
    const err = $("start-error");
    if (!name) { err.textContent = "Skriv dit fornavn."; err.hidden = false; $("start-name").focus(); return; }
    if (!$("start-adult").checked) { err.textContent = "Du skal være fyldt 18 år for at være med."; err.hidden = false; return; }
    err.hidden = true;
    db = newDb(name, $("start-marketing").checked);
    save(db);
    go("home");
    toast(`Velkommen, ${name}. Du har fået ${WELCOME_BONUS} point.`);
  });

  document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
  $("home-change-goal").addEventListener("click", openGoalPicker);

  $("manual-form").addEventListener("submit", e => {
    e.preventDefault();
    const v = $("manual-code").value.trim();
    if (!/^\d{8,13}$/.test(v)) { toast("Skriv de 8–13 cifre under stregkoden"); return; }
    stopCamera().then(() => { if (afterScan(v)) $("manual-code").value = ""; });
  });

  $("profile-marketing").addEventListener("change", e => {
    db.consent_event.push({ id: uid(), marketing: e.target.checked, at: nowIso() });
    save(db);
    toast(e.target.checked ? "Du får tilbud og nyheder" : "Du får ikke længere tilbud og nyheder");
  });
  $("profile-testmode").addEventListener("change", e => {
    db.member.testMode = e.target.checked;
    save(db);
  });
  $("profile-reset").addEventListener("click", () => {
    if (!confirm("Slet alle dine point, scanninger og kuponer på denne telefon?")) return;
    wipe();
    db = null;
    $("start-form").reset();
    go("start");
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) stopCamera(); else if (current === "scan") startCamera(); });

  go(db ? "home" : "start");
})();
