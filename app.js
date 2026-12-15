/*
  Vitamin Well Rewards – klikbar prototype til brugertest (bachelorprojekt).
  Ikke en officiel Vitamin Well-løsning.

  Data gemmes kun i browserens localStorage på den enkelte telefon.
  Datamodellen følger samme tabeller som projektets ER-diagram:
  member, brand, product, product_code, registration, point_entry, reward, redemption, consent_event.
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

  // Ét produkt pr. mærke med pointværdi.
  const PRODUCTS = [
    { id: 1, brandId: 1, name: "NOCCO", points: 50 },
    { id: 2, brandId: 2, name: "Barebells", points: 50 },
    { id: 3, brandId: 3, name: "Vitamin Well", points: 40 },
    { id: 4, brandId: 4, name: "NOBE", points: 40 },
  ];

  // Unikke koder under dåsen/indpakningen (product_code i ER-diagrammet).
  // Hver kode hører til ét produkt og kan kun bruges én gang.
  // Fiktive testkoder: de findes som QR-koder i testkoder.html.
  const PRODUCT_CODES = new Map([
    ["NCHW-GQ49", 1], ["NC6R-AFHU", 1], ["NCG6-A9WP", 1], ["NC3S-YY2E", 1], ["NCXF-UU7K", 1],
    ["NCVB-ZZ75", 1], ["NCF3-9H59", 1], ["NC3S-48BQ", 1], ["NCJD-G58K", 1], ["NC8Q-H78S", 1],
    ["BB3V-835N", 2], ["BBUT-ACK7", 2], ["BB9Z-NS97", 2], ["BB95-CUW7", 2], ["BBG6-S6M5", 2],
    ["BB8E-T9ZG", 2], ["BBN4-K6AF", 2], ["BBA6-FNRH", 2], ["BBCT-YKAW", 2], ["BB9J-Q8JU", 2],
    ["VWF4-LJV4", 3], ["VW2K-N2AG", 3], ["VW2E-DYYB", 3], ["VWB8-WV6W", 3], ["VWH9-7LKP", 3],
    ["VW5X-7QE3", 3], ["VWCN-MCD6", 3], ["VWN8-BJPJ", 3], ["VWLM-2T54", 3], ["VWF2-VMYM", 3],
    ["NBS7-94U7", 4], ["NBMW-86HT", 4], ["NBGP-QAF7", 4], ["NBX4-MBYL", 4], ["NBYP-HTPU", 4],
    ["NBTJ-GSG5", 4], ["NBLG-DYMG", 4], ["NBWT-EUWL", 4], ["NBSS-EA4S", 4], ["NB4A-DGRB", 4],
  ]);

  const REWARDS = [
    { id: 1, brandId: 3, name: "Gratis Vitamin Well", points: 400 },
    { id: 2, brandId: 4, name: "Gratis NOBE", points: 400 },
    { id: 3, brandId: 1, name: "Gratis NOCCO", points: 500 },
    { id: 4, brandId: 2, name: "Gratis Barebells", points: 500 },
  ];

  const WELCOME_BONUS = 100;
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
      member: { id: memberId, name, adult: true, createdAt: nowIso(), goalRewardId: 3 },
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
  // Gør koden ens uanset store/små bogstaver, mellemrum og bindestreger.
  // Hvis en QR-kode indeholder et link (fx https://…?code=NCHW-GQ49), bruges kun koden.
  function normalizeCode(raw) {
    let text = String(raw).trim();
    const m = text.match(/[?&]code=([^&#]+)/i);
    if (m) text = decodeURIComponent(m[1]);
    const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
    return clean.length === 8 ? clean.slice(0, 4) + "-" + clean.slice(4) : clean;
  }

  function registerCode(raw) {
    const code = normalizeCode(raw);
    const productId = PRODUCT_CODES.get(code);
    if (!productId) {
      return { ok: false, title: "Koden findes ikke", text: "Tjek, at du har skrevet alle 8 tegn rigtigt. Koden står under dåsen eller inde i indpakningen." };
    }
    if (db.registration.some(r => r.code === code)) {
      return { ok: false, title: "Koden er allerede brugt", text: "Hver kode giver kun point én gang." };
    }
    const product = PRODUCTS.find(p => p.id === productId);
    const reg = { id: uid(), code, productId, productName: product.name, at: nowIso() };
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
    const res = registerCode(code);
    if (!res.ok) {
      dialog([el("h2", {}, res.title), el("p", {}, res.text)], "Prøv igen");
      return false;
    }
    const goal = rewardById(db.member.goalRewardId);
    const missing = Math.max(goal.points - balance(), 0);
    dialog([
      el("h2", {}, `+${res.product.points} point`),
      el("p", {}, `Koden fra ${res.product.name} er registreret. Du har nu ${balance()} point.`),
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
        s.src = "html5-qrcode.min.js";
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
      status.textContent = "Kameraet kræver en sikker forbindelse (https). Indtast koden nedenfor.";
      return;
    }
    try {
      await loadLib();
      if (current !== "scan") return;
      const F = window.Html5QrcodeSupportedFormats;
      scanner = new window.Html5Qrcode("reader", {
        formatsToSupport: [F.QR_CODE, F.DATA_MATRIX],
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      await scanner.start(
        { facingMode: "environment" },
        { fps: 12, qrbox: (w, h) => { const size = Math.floor(Math.min(w, h) * 0.62); return { width: size, height: size }; } },
        text => {
          if (handling) return;
          if (text === ignoreCode && Date.now() < ignoreUntil) return;
          handling = true;
          if (navigator.vibrate) navigator.vibrate(60);
          stopCamera().then(() => {
            const ok = afterScan(text);
            handling = false;
            if (!ok) $("dialog").addEventListener("close", () => {
              // Undgå at samme kode bliver læst igen med det samme, mens brugeren stadig holder produktet op.
              ignoreCode = text;
              ignoreUntil = Date.now() + 4000;
              if (current === "scan") startCamera();
            }, { once: true });
          });
        },
        () => {}
      );
      status.textContent = "Leder efter en kode …";
    } catch (e) {
      status.textContent = "Kameraet kunne ikke starte. Giv adgang til kameraet i browseren, eller indtast koden nedenfor.";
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
    if (normalizeCode(v).replace("-", "").length !== 8) { toast("Koden har 8 tegn, fx NCHW-GQ49"); return; }
    stopCamera().then(() => { if (afterScan(v)) $("manual-code").value = ""; });
  });

  $("profile-marketing").addEventListener("change", e => {
    db.consent_event.push({ id: uid(), marketing: e.target.checked, at: nowIso() });
    save(db);
    toast(e.target.checked ? "Du får tilbud og nyheder" : "Du får ikke længere tilbud og nyheder");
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
