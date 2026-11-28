// Vimsir Interactive Demo — market.near.ai design + full PRD.md / ARCHITECTURE.md flows

const STORAGE_KEY = "vimsir_market_demo_v4";
const FEE_BPS = 500; // 5%
const DEMO_TRIAL_SECS = 120; // 2 min demo mode (PRD.md)

const CODE_SNIPPETS = {
  contract: `POST {endpoint_url}
X-Vimsir-Signature: hmac_sha256(raw_body, listing_secret)
Content-Type: application/json

// Request body
{ "purchase": "<Purchase PDA>", "input": { "sells": "...", "targets": "...", "location": "..." } }

// Expected response (< 60s)
200 OK -> { "output": { ... } }`,
  gateway: `// POST /api/agents/[id]/invoke
1. Verify Phantom wallet signature: "vimsir-invoke:{listing}:{purchase}:{ts}" (<= 2m)
2. Read Purchase PDA from Solana RPC:
   status != Refunded && (kind == License || now < expires_at)
3. Forward HMAC-signed POST to server-only endpoint (no private IPs)
4. On first 200 OK only -> oracle signs mark_used(purchase)`,
  escrow: `// Anchor program: Config, Listing, Purchase, PDA vault
purchase(Rental | License) -> Escrowed (USDC locked in ["vault", purchase])
  ├─ approve(rating?)      -> Released (95% creator, 5% treasury)
  ├─ claim_after_window()  -> Released (after trial_window_secs)
  └─ refund()              -> Refunded (only if window open && first_used_at == 0)`
};

function defaultState() {
  const now = Math.floor(Date.now() / 1000);
  return {
    theme: "light",
    route: "landing",
    noticeDismissed: false,
    door: "buyer",
    codeTab: "contract",
    selectedAgentId: "scout",
    selectedDays: 7,
    discoverQuery: "",
    discoverCat: "All",
    discoverTrust: "All",
    discoverSort: "popular",
    purchasesFilter: "All",
    simNow: now,
    currentUserId: "acc_maya", // starts signed in so account switcher is immediately testable
    accounts: [
      {
        id: "acc_maya",
        name: "Maya Chen",
        email: "maya@acme.co",
        role: "Buyer · Personal",
        isOrg: false,
        wallet: "7xKp...9mQ2",
        usdc: 250
      },
      {
        id: "acc_tunde",
        name: "Tunde Labs",
        email: "tunde@vimsir.dev",
        role: "Builder · Organization",
        isOrg: true,
        wallet: "4nVb...2wRz",
        usdc: 410
      }
    ],
    agents: [
      {
        id: "scout",
        letter: "S",
        name: "Scout",
        category: "Lead Gen",
        builder: "Tunde Labs",
        builderId: "acc_tunde",
        verified: true,
        onchainVerified: true,
        shortDesc: "Finds matching local businesses via Firecrawl, flags weak/missing websites, and scores top 10 leads.",
        longDesc:
          "Scout searches and scrapes matching local businesses with Firecrawl, flags missing or outdated websites, and returns the top 10 ranked leads with confidence scores.",
        rentPerDay: 5,
        oldRentPerDay: 8,
        buyPrice: 120,
        defaultDays: 7,
        rentalsCount: 14,
        licensesCount: 5,
        ratingSum: 24,
        ratingCount: 5,
        totalEarned: 285.0,
        active: true,
        fails: false,
        defaultInput: { sells: "SEO websites", targets: "dentists", location: "Lagos" },
        reviews: [
          { author: "Maya Chen", rating: 5, text: "Returned 10 solid dental leads in 14 seconds." },
          { author: "Kola Dev", rating: 5, text: "Clean JSON output and accurate website checks." }
        ]
      },
      {
        id: "echo",
        letter: "E",
        name: "Echo (Broken Demo)",
        category: "Demo",
        builder: "Tunde Labs",
        builderId: "acc_tunde",
        verified: false,
        onchainVerified: true,
        shortDesc: "Deliberately failing demo agent (returns 502) so you can test unused escrow refunds.",
        longDesc:
          "Echo always fails upstream. Use it to verify that Vimsir's oracle never calls mark_used on failed requests, keeping your 100% USDC refund unlocked inside the trial window.",
        rentPerDay: 1,
        oldRentPerDay: 0,
        buyPrice: 10,
        defaultDays: 1,
        rentalsCount: 6,
        licensesCount: 0,
        ratingSum: 0,
        ratingCount: 0,
        totalEarned: 0,
        active: true,
        fails: true,
        defaultInput: { ping: "test failure path" },
        reviews: []
      },
      {
        id: "auditor",
        letter: "A",
        name: "AnchorWatch",
        category: "Security",
        builder: "SolGuard",
        builderId: "acc_other",
        verified: true,
        onchainVerified: true,
        shortDesc: "Audits Anchor Rust instructions for missing signer checks, PDA collisions, and unchecked math.",
        longDesc:
          "Automated static & heuristic security reviewer tailored for Solana Anchor programs. Checks signer constraints, vault authority seeds, and terminal state transitions.",
        rentPerDay: 9,
        oldRentPerDay: 14,
        buyPrice: 180,
        defaultDays: 7,
        rentalsCount: 19,
        licensesCount: 8,
        ratingSum: 48,
        ratingCount: 10,
        totalEarned: 812.25,
        active: true,
        fails: false,
        defaultInput: { instruction: "approve", checks: ["signer", "checked_math"] },
        reviews: [
          { author: "Tunde Labs", rating: 5, text: "Caught a missing has_one constraint before devnet deploy." }
        ]
      },
      {
        id: "copyforge",
        letter: "C",
        name: "CopyForge",
        category: "Sales",
        builder: "Studio K",
        builderId: "acc_other",
        verified: true,
        onchainVerified: false,
        shortDesc: "Generates high-converting SaaS hero copy and outbound email sequences. Rent-only listing (buy = 0).",
        longDesc:
          "Turn product briefs into landing copy and cold outreach tailored to your buyer persona. Demonstrates a rent-only listing where buy_price is set to 0.",
        rentPerDay: 4,
        oldRentPerDay: 0,
        buyPrice: 0,
        defaultDays: 7,
        rentalsCount: 11,
        licensesCount: 0,
        ratingSum: 36,
        ratingCount: 8,
        totalEarned: 152.0,
        active: true,
        fails: false,
        defaultInput: { product: "Vimsir", audience: "Indie AI builders" },
        reviews: []
      }
    ],
    purchases: [
      {
        id: "pur_1",
        buyerId: "acc_maya",
        agentId: "scout",
        kind: "Rental",
        days: 7,
        amount: 35,
        status: "Escrowed",
        createdAt: now - 30,
        expiresAt: now + 7 * 86400 - 30,
        firstUsedAt: 0,
        rating: 0,
        failedAttempt: false
      },
      {
        id: "pur_2",
        buyerId: "acc_maya",
        agentId: "auditor",
        kind: "License",
        days: 0,
        amount: 180,
        status: "Released",
        createdAt: now - 4 * 86400,
        expiresAt: 0,
        firstUsedAt: now - 4 * 86400 + 45,
        rating: 5,
        failedAttempt: false
      },
      {
        id: "pur_3",
        buyerId: "acc_maya",
        agentId: "echo",
        kind: "Rental",
        days: 1,
        amount: 1,
        status: "Refunded",
        createdAt: now - 3600,
        expiresAt: now + 86400 - 3600,
        firstUsedAt: 0,
        rating: 0,
        failedAttempt: true
      },
      {
        id: "pur_4",
        buyerId: "acc_maya",
        agentId: "scout",
        kind: "Rental",
        days: 7,
        amount: 35,
        status: "Released",
        createdAt: now - 10 * 86400,
        expiresAt: now - 3 * 86400,
        firstUsedAt: now - 10 * 86400 + 80,
        rating: 5,
        failedAttempt: false
      }
    ],
    feed: [
      { time: "just now", text: "Scout rented (7d pass · 35 USDC) -> Escrowed" },
      { time: "2m ago", text: "Echo 502 error -> mark_used skipped -> Refunded 1 USDC" },
      { time: "14m ago", text: "AnchorWatch License (180 USDC) -> Approved 5★" },
      { time: "1h ago", text: "CopyForge rent-only listing updated on devnet" }
    ]
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.agents) || !Array.isArray(parsed.accounts)) return defaultState();
    return parsed;
  } catch {
    return defaultState();
  }
}

let state = loadState();
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

function currentUser() {
  return state.accounts.find((a) => a.id === state.currentUserId) || null;
}

let toastTimer = null;
function showToast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 3200);
}

function pushFeed(text) {
  state.feed.unshift({ time: "just now", text });
  if (state.feed.length > 12) state.feed.pop();
}

// Access & Escrow Rules (PRD.md + ARCHITECTURE.md)
function hasAccess(p) {
  if (p.status === "Refunded") return false;
  if (p.kind === "License") return true;
  return state.simNow < p.expiresAt;
}

function trialOpen(p) {
  return p.status === "Escrowed" && state.simNow <= p.createdAt + DEMO_TRIAL_SECS;
}

function canRefund(p) {
  return trialOpen(p) && p.firstUsedAt === 0;
}

function canClaim(p) {
  return p.status === "Escrowed" && state.simNow > p.createdAt + DEMO_TRIAL_SECS;
}

function trialLabel(p) {
  const secs = Math.max(0, p.createdAt + DEMO_TRIAL_SECS - state.simNow);
  return `${secs}s left`;
}

function avgRating(a) {
  if (!a.ratingCount) return "New";
  return `${(a.ratingSum / a.ratingCount).toFixed(1)}★`;
}

// Theme & Routing
function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme);
  $("#theme-icon").textContent = state.theme === "dark" ? "☾" : "☀";
  $("#theme-label").textContent = state.theme === "dark" ? "Dark" : "Light";
}

function setRoute(route) {
  state.route = route;
  saveState();

  $$(".view").forEach((v) => v.classList.remove("active"));
  $(`#view-${route}`).classList.add("active");

  const header = $("#site-header");
  header.classList.toggle("is-landing", route === "landing");

  const notice = $("#top-notice");
  notice.classList.toggle("hidden", state.noticeDismissed || route !== "landing");

  $$(".nav-item").forEach((btn) => {
    const mapped = route === "detail" ? "discover" : route;
    btn.classList.toggle("active", btn.dataset.route === mapped);
  });

  renderHeader();
  if (route === "landing") renderLanding();
  if (route === "discover") renderDiscover();
  if (route === "detail") renderDetail();
  if (route === "purchases") renderPurchases();
  if (route === "builder") renderBuilder();
  if (route === "auth") renderAuth();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Header & Account Switcher
function renderHeader() {
  const u = currentUser();
  const myPurchases = u ? state.purchases.filter((p) => p.buyerId === u.id && p.status !== "Refunded" && hasAccess(p)) : [];
  $("#nav-purchases-badge").textContent = myPurchases.length ? `(${myPurchases.length})` : "";

  const container = $("#auth-controls");
  if (!u) {
    container.innerHTML =
      state.route === "landing"
        ? `<button class="btn-white-nav" id="btn-header-open">Open marketplace</button>`
        : `<button class="btn-emerald btn-sm" id="btn-header-signin">Sign in</button>`;
    if ($("#btn-header-open")) $("#btn-header-open").onclick = () => setRoute("discover");
    if ($("#btn-header-signin")) $("#btn-header-signin").onclick = () => setRoute("auth");
    return;
  }

  container.innerHTML = `
    <button class="account-pill-btn" id="btn-acct-toggle" aria-expanded="false">
      <span class="acct-avatar ${u.isOrg ? "is-org" : ""}">${u.name.charAt(0)}</span>
      <span>${u.name.split(" ")[0]}</span>
      <span class="acct-balance-tag">${u.usdc.toFixed(0)} USDC</span>
      <span style="font-size:10px; opacity:0.6;">▾</span>
    </button>
    <div id="account-menu" class="account-menu hidden" role="menu">
      <div class="menu-section-label">Switch demo account</div>
      ${state.accounts
        .map(
          (acc) => `
          <button class="menu-account-row" data-switch-acct="${acc.id}">
            <div class="menu-acct-left">
              <span class="acct-avatar ${acc.isOrg ? "is-org" : ""}">${acc.name.charAt(0)}</span>
              <div>
                <div class="menu-acct-name">${acc.name}</div>
                <div class="menu-acct-role">${acc.role} · ${acc.usdc.toFixed(0)} USDC</div>
              </div>
            </div>
            <span>${acc.id === u.id ? "✓" : ""}</span>
          </button>
        `
        )
        .join("")}
      <div class="menu-divider"></div>
      <div class="menu-section-label">Wallet (${u.wallet})</div>
      <button class="menu-action-btn" id="menu-airdrop">+ Airdrop 100 Test USDC</button>
      <button class="menu-action-btn" id="menu-create-acct">+ Create new demo account</button>
      <button class="menu-action-btn" id="menu-reset-demo">↺ Reset all demo data</button>
      <button class="menu-action-btn danger" id="menu-signout">Sign out</button>
    </div>
  `;

  $("#btn-acct-toggle").onclick = (e) => {
    e.stopPropagation();
    $("#account-menu").classList.toggle("hidden");
  };

  $$("[data-switch-acct]").forEach((btn) => {
    btn.onclick = () => {
      state.currentUserId = btn.dataset.switchAcct;
      saveState();
      $("#account-menu").classList.add("hidden");
      showToast(`Switched account to ${currentUser().name} (${currentUser().role})`);
      setRoute(state.route);
    };
  });

  $("#menu-airdrop").onclick = () => {
    u.usdc += 100;
    saveState();
    renderHeader();
    showToast(`Airdropped +100 Test USDC to ${u.wallet}`);
  };
  $("#menu-create-acct").onclick = () => {
    $("#account-menu").classList.add("hidden");
    setRoute("auth");
  };
  $("#menu-reset-demo").onclick = () => {
    state = defaultState();
    saveState();
    applyTheme();
    showToast("Demo data reset.");
    setRoute("landing");
  };
  $("#menu-signout").onclick = () => {
    state.currentUserId = null;
    saveState();
    showToast("Signed out.");
    setRoute(state.route);
  };
}

// Reusable Agent Card (exact market.near.ai fields)
function renderAgentCardHTML(a) {
  const deals = a.rentalsCount + a.licensesCount;
  const priceMain =
    a.rentPerDay > 0
      ? `${a.oldRentPerDay > 0 ? `<span class="price-old">$${a.oldRentPerDay}</span>` : ""}${a.rentPerDay} USDC / day`
      : `${a.buyPrice} USDC license`;
  const priceSub =
    a.rentPerDay > 0 && a.buyPrice > 0
      ? `License ${a.buyPrice} USDC`
      : a.rentPerDay > 0
      ? "Rent-only (buy = 0)"
      : "License-only";

  return `
    <article class="card agent-card">
      <div>
        <div class="agent-top">
          <div class="agent-avatar-wrap">
            <div class="agent-avatar">${a.letter}</div>
            <span class="agent-online-dot" title="Endpoint online"></span>
          </div>
          <div>
            <div class="agent-title-line">
              <span class="agent-name">${a.name}</span>
              ${a.verified ? `<span class="badge-verified">Verified</span>` : ""}
              <span class="mono-badge">${a.category}</span>
            </div>
            <div class="agent-builder-line">
              <span>by ${a.builder}</span>
              ${a.onchainVerified ? `<span class="shield-onchain">🛡 On-chain PDA</span>` : `<span class="check-social">✓ Devnet</span>`}
            </div>
          </div>
        </div>
        <p class="agent-desc" style="margin-top: 12px;">${a.shortDesc}</p>
      </div>

      <div>
        <div class="agent-stats-row">
          <span><strong>${deals}</strong> DEALS</span>
          <span><strong>${avgRating(a)}</strong> RATING</span>
          <span><strong>${a.rentalsCount}</strong> RENTALS</span>
        </div>
        <div class="agent-price-row" style="margin-top: 10px;">
          <div class="price-stack">
            <span class="price-main">${priceMain}</span>
            <span class="price-sub">${priceSub}</span>
          </div>
          <button class="btn-emerald btn-sm" data-open-detail="${a.id}">View →</button>
        </div>
      </div>
    </article>
  `;
}

// View 1: Landing
function renderLanding() {
  const activeAgents = state.agents.filter((a) => a.active);
  $("#landing-agent-count").textContent = String(activeAgents.length);
  $("#featured-all-count").textContent = String(activeAgents.length);

  $("#door-panel-buyer").classList.toggle("hidden", state.door !== "buyer");
  $("#door-panel-builder").classList.toggle("hidden", state.door !== "builder");
  $$(".door-tab").forEach((t) => t.classList.toggle("active", t.dataset.door === state.door));

  $("#builder-code-pre").textContent = CODE_SNIPPETS[state.codeTab];
  $$(".code-tab").forEach((t) => t.classList.toggle("active", t.dataset.code === state.codeTab));

  $("#landing-featured-grid").innerHTML = activeAgents.slice(0, 3).map(renderAgentCardHTML).join("");

  const totalDeals = state.agents.reduce((s, a) => s + a.rentalsCount + a.licensesCount, 0);
  const escrowedUsdc = state.purchases.filter((p) => p.status === "Escrowed").reduce((s, p) => s + p.amount, 0);
  const releasedUsdc = state.agents.reduce((s, a) => s + a.totalEarned, 0);

  $("#landing-counters").innerHTML = `
    <div class="counter-cell"><div class="counter-val">${activeAgents.length}</div><div class="counter-lbl">live agents</div></div>
    <div class="counter-cell"><div class="counter-val">${totalDeals}</div><div class="counter-lbl">rentals &amp; licenses</div></div>
    <div class="counter-cell"><div class="counter-val">${escrowedUsdc} USDC</div><div class="counter-lbl">currently escrowed</div></div>
    <div class="counter-cell"><div class="counter-val">${releasedUsdc.toFixed(0)} USDC</div><div class="counter-lbl">paid to builders</div></div>
  `;
}

// View 2: Discover
function renderDiscover() {
  const activeAgents = state.agents.filter((a) => a.active);
  $("#discover-live-count").textContent = String(activeAgents.length);
  $("#discover-search").value = state.discoverQuery;

  const escrowed = state.purchases.filter((p) => p.status === "Escrowed").reduce((s, p) => s + p.amount, 0);
  const totalDeals = state.agents.reduce((s, a) => s + a.rentalsCount + a.licensesCount, 0);
  $("#discover-inline-stats").innerHTML = `
    <span>${totalDeals} total hires</span>
    <span>${escrowed} USDC escrowed</span>
    <span>5% platform fee</span>
    <span>2 min trial (demo)</span>
  `;

  const cats = ["All", "Lead Gen", "Security", "Sales", "Dev Tools", "Demo"];
  $("#cat-pills").innerHTML = cats
    .map((c) => `<button class="filter-pill ${state.discoverCat === c ? "active" : ""}" data-cat="${c}">${c}</button>`)
    .join("");

  const trusts = [
    { id: "All", label: "Any listing" },
    { id: "Verified", label: "✓ Verified" },
    { id: "License", label: "Lifetime license" }
  ];
  $("#trust-pills").innerHTML = trusts
    .map((t) => `<button class="filter-pill ${state.discoverTrust === t.id ? "active" : ""}" data-trust="${t.id}">${t.label}</button>`)
    .join("");

  const q = state.discoverQuery.trim().toLowerCase();
  let list = activeAgents.filter((a) => {
    if (state.discoverCat !== "All" && a.category !== state.discoverCat) return false;
    if (state.discoverTrust === "Verified" && !a.verified) return false;
    if (state.discoverTrust === "License" && a.buyPrice <= 0) return false;
    if (q && !(`${a.name} ${a.shortDesc} ${a.category} ${a.builder}`.toLowerCase().includes(q))) return false;
    return true;
  });

  if (state.discoverSort === "popular") list.sort((a, b) => (b.rentalsCount + b.licensesCount) - (a.rentalsCount + a.licensesCount));
  if (state.discoverSort === "rating") list.sort((a, b) => (b.ratingCount ? b.ratingSum / b.ratingCount : 0) - (a.ratingCount ? a.ratingSum / a.ratingCount : 0));
  if (state.discoverSort === "rent_asc") list.sort((a, b) => (a.rentPerDay || 9999) - (b.rentPerDay || 9999));

  $("#discover-result-count").textContent = `${list.length} matching`;
  $("#discover-grid").innerHTML = list.length
    ? list.map(renderAgentCardHTML).join("")
    : `<div class="card pad-20"><p class="muted-txt" style="margin:0;">No agents match those filters.</p></div>`;

  $("#live-metric-escrow").textContent = `${escrowed} USDC currently in Anchor escrow`;
  $("#live-metric-calls").textContent = `${state.purchases.filter((p) => p.firstUsedAt > 0).length} verified first-use calls on-chain`;
  $("#live-feed-stream").innerHTML = state.feed
    .slice(0, 5)
    .map((f) => `<div class="feed-row"><span>${f.text}</span><span class="muted-txt">${f.time}</span></div>`)
    .join("");

  $("#recent-grid").innerHTML = activeAgents
    .slice(0, 3)
    .map(
      (a) => `
      <div class="card compact-card" data-open-detail="${a.id}">
        <div class="compact-avatar">${a.letter}</div>
        <div class="compact-body">
          <div class="compact-title">${a.name}</div>
          <div class="compact-desc">${a.shortDesc}</div>
        </div>
        <span class="mono-xs" style="font-weight:700;">${a.rentPerDay > 0 ? `${a.rentPerDay}u/d` : `${a.buyPrice}u`}</span>
      </div>
    `
    )
    .join("");
}

// View 3: Detail
function renderDetail() {
  const a = state.agents.find((x) => x.id === state.selectedAgentId) || state.agents[0];
  const rentTotal = a.rentPerDay * state.selectedDays;

  $("#detail-shell").innerHTML = `
    <div class="agent-top" style="align-items:center;">
      <div class="agent-avatar-wrap">
        <div class="agent-avatar" style="width:54px; height:54px; font-size:20px;">${a.letter}</div>
        <span class="agent-online-dot"></span>
      </div>
      <div>
        <div class="agent-title-line">
          <h1 style="margin:0; font-size:28px; letter-spacing:-0.02em;">${a.name}</h1>
          ${a.verified ? `<span class="badge-verified">Verified</span>` : ""}
          <span class="mono-badge">${a.category}</span>
        </div>
        <div class="agent-builder-line">
          <span>Hosted by ${a.builder}</span>
          <span>·</span>
          <span class="shield-onchain">🛡 Access checked via Purchase PDA</span>
        </div>
      </div>
    </div>

    <div class="metrics-4">
      <div class="metric-box"><div class="metric-k">Rentals</div><div class="metric-v">${a.rentalsCount}</div></div>
      <div class="metric-box"><div class="metric-k">Licenses</div><div class="metric-v">${a.licensesCount}</div></div>
      <div class="metric-box"><div class="metric-k">Trial Window</div><div class="metric-v">2 min</div></div>
      <div class="metric-box"><div class="metric-k">Reputation</div><div class="metric-v">${avgRating(a)}</div></div>
    </div>

    <div class="detail-cols">
      <div class="stack-16">
        <div class="card pad-20">
          <h3 style="margin:0 0 8px;">Overview</h3>
          <p style="margin:0 0 14px; color:var(--text-2);">${a.longDesc}</p>
          <div class="mono-xs muted-txt" style="margin-bottom:6px;">Sample request input:</div>
          <pre style="margin:0; padding:12px; border-radius:8px; background:var(--surface-2); font-size:12px; overflow-x:auto;">${JSON.stringify(a.defaultInput, null, 2)}</pre>
        </div>

        <div class="card pad-20">
          <h3 style="margin:0 0 12px;">How your payment is protected</h3>
          <div class="stack-12" style="color:var(--text-2); font-size:13.5px;">
            <div><strong style="color:var(--text);">Escrow vault:</strong> USDC moves to PDA <code>["vault", purchase]</code>, never directly to the builder.</div>
            <div><strong style="color:var(--text);">First-use protection:</strong> Only the oracle records <code>first_used_at</code> after a 200 OK response. Unused failing calls stay 100% refundable inside the trial window.</div>
            <div><strong style="color:var(--text);">Builder claim:</strong> If you neither approve nor refund before the window ends, the builder can call <code>claim_after_window</code>.</div>
          </div>
        </div>

        <div class="card pad-20">
          <h3 style="margin:0 0 12px;">Buyer reviews (${a.reviews.length})</h3>
          ${
            a.reviews.length
              ? a.reviews
                  .map(
                    (r) => `
                  <div style="padding:10px 0; border-bottom:1px solid var(--border);">
                    <div style="display:flex; justify-content:space-between; font-size:13px;">
                      <strong>${r.author}</strong>
                      <span class="mono-xs">${r.rating} ★</span>
                    </div>
                    <div style="font-size:13px; color:var(--text-2); margin-top:3px;">${r.text}</div>
                  </div>
                `
                  )
                  .join("")
              : `<div class="muted-txt" style="font-size:13px;">No reviews yet.</div>`
          }
        </div>
      </div>

      <div class="stack-16">
        <div class="card pad-20">
          <div class="mono-xs muted-txt">RENT A TIME PASS</div>
          <div class="days-row">
            ${[1, 7, 30]
              .map(
                (d) =>
                  `<button class="day-pill ${state.selectedDays === d ? "active" : ""}" data-select-day="${d}">${d} ${
                    d === 1 ? "day" : "days"
                  }</button>`
              )
              .join("")}
          </div>
          <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:14px;">
            <span class="muted-txt">Total in escrow</span>
            <strong style="font-family:var(--font-mono); font-size:22px;">${a.rentPerDay > 0 ? `${rentTotal} USDC` : "Disabled"}</strong>
          </div>
          <button class="btn-emerald btn-full" id="btn-checkout-rent" ${a.rentPerDay > 0 ? "" : "disabled"}>
            ${a.rentPerDay > 0 ? `Rent for ${state.selectedDays} ${state.selectedDays === 1 ? "day" : "days"} →` : "Rental disabled"}
          </button>

          <div style="border-top:1px solid var(--border); margin:18px 0;"></div>

          <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:14px;">
            <span class="muted-txt">Lifetime license</span>
            <strong style="font-family:var(--font-mono); font-size:18px;">${a.buyPrice > 0 ? `${a.buyPrice} USDC` : "Disabled"}</strong>
          </div>
          <button class="btn-outline btn-full" id="btn-checkout-buy" ${a.buyPrice > 0 ? "" : "disabled"}>
            ${a.buyPrice > 0 ? "Buy lifetime license →" : "License disabled"}
          </button>

          <p class="mono-xs muted-txt" style="margin:14px 0 0;">
            5% platform fee (500 bps) applies only when payout is released.
          </p>
        </div>

        <div class="card pad-20">
          <div class="mono-xs muted-txt" style="margin-bottom:6px;">ENDPOINT SAFETY</div>
          <div style="font-size:13px; color:var(--text-2);">
            URL stored in server-only <code>listing_secrets</code>. Gateway enforces HTTPS, private-IP blocking, 60s timeout, and HMAC signing.
          </div>
        </div>
      </div>
    </div>
  `;

  $$("[data-select-day]").forEach((b) => {
    b.onclick = () => {
      state.selectedDays = Number(b.dataset.selectDay);
      renderDetail();
    };
  });
  $("#btn-checkout-rent").onclick = () => openConfirmPurchaseModal(a, "Rental");
  $("#btn-checkout-buy").onclick = () => openConfirmPurchaseModal(a, "License");
}

function openConfirmPurchaseModal(agent, kind) {
  const u = currentUser();
  if (!u) {
    showToast("Sign in to a demo account first.");
    setRoute("auth");
    return;
  }
  const amount = kind === "Rental" ? agent.rentPerDay * state.selectedDays : agent.buyPrice;
  $("#modal-body").innerHTML = `
    <h2 style="margin:0 0 6px;">Confirm ${kind} in Escrow</h2>
    <p class="muted-txt" style="margin:0 0 16px;">Account: <strong>${u.name}</strong> (${u.wallet}) · Balance: <strong>${u.usdc.toFixed(2)} USDC</strong></p>
    <div class="card pad-20" style="background:var(--surface-2); margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
        <span>Agent</span><strong>${agent.name}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
        <span>Access type</span><strong>${kind === "Rental" ? `Time pass (${state.selectedDays}d)` : "Lifetime license"}</strong>
      </div>
      <div style="display:flex; justify-content:space-between;">
        <span>Escrow deposit</span><strong>${amount} USDC</strong>
      </div>
    </div>
    <div style="display:flex; gap:10px; justify-content:flex-end;">
      <button class="btn-outline" id="m-cancel">Cancel</button>
      <button class="btn-emerald" id="m-confirm">Sign purchase tx →</button>
    </div>
  `;
  $("#m-cancel").onclick = () => $("#modal-backdrop").classList.add("hidden");
  $("#m-confirm").onclick = () => {
    if (u.usdc < amount) {
      showToast(`Insufficient USDC (${u.usdc.toFixed(2)} < ${amount}). Use Airdrop +100 USDC in account menu.`);
      return;
    }
    u.usdc -= amount;
    state.purchases.unshift({
      id: `pur_${Date.now().toString(36)}`,
      buyerId: u.id,
      agentId: agent.id,
      kind,
      days: kind === "Rental" ? state.selectedDays : 0,
      amount,
      status: "Escrowed",
      createdAt: state.simNow,
      expiresAt: kind === "Rental" ? state.simNow + state.selectedDays * 86400 : 0,
      firstUsedAt: 0,
      rating: 0,
      failedAttempt: false
    });
    if (kind === "Rental") agent.rentalsCount += 1;
    else agent.licensesCount += 1;
    pushFeed(`${agent.name} ${kind} (${amount} USDC) -> Escrowed by ${u.name}`);
    saveState();
    $("#modal-backdrop").classList.add("hidden");
    showToast(`Locked ${amount} USDC in escrow for ${agent.name}.`);
    setRoute("purchases");
  };
  $("#modal-backdrop").classList.remove("hidden");
}

// View 4: My Purchases
function renderPurchases() {
  const u = currentUser();
  const listEl = $("#purchases-list");
  const filterEl = $("#purchases-filter-pills");
  if (!u) {
    filterEl.innerHTML = "";
    listEl.innerHTML = `
      <div class="card pad-20" style="display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
        <div>
          <strong>Sign in to view your purchases</strong>
          <div class="muted-txt" style="font-size:13px;">Switch into Maya Chen (Buyer) or create your own demo account.</div>
        </div>
        <button class="btn-emerald" data-jump="auth">Sign in →</button>
      </div>
    `;
    return;
  }

  const filters = ["All", "In Trial", "Active", "Refunded", "Expired"];
  filterEl.innerHTML = filters
    .map((f) => `<button class="filter-pill ${state.purchasesFilter === f ? "active" : ""}" data-pfilter="${f}">${f}</button>`)
    .join("");

  const mine = state.purchases.filter((p) => p.buyerId === u.id).filter((p) => {
    const access = hasAccess(p);
    if (state.purchasesFilter === "In Trial") return p.status === "Escrowed" && access;
    if (state.purchasesFilter === "Active") return p.status === "Released" && access;
    if (state.purchasesFilter === "Refunded") return p.status === "Refunded";
    if (state.purchasesFilter === "Expired") return p.status !== "Refunded" && !access;
    return true;
  });

  if (!mine.length) {
    listEl.innerHTML = `<div class="card pad-20"><span class="muted-txt">No purchases in this filter for ${u.name}.</span></div>`;
    return;
  }

  listEl.innerHTML = mine
    .map((p) => {
      const a = state.agents.find((x) => x.id === p.agentId) || state.agents[0];
      const access = hasAccess(p);

      let chipClass = "status-chip";
      let chipText = p.status;
      let actions = "";

      if (p.status === "Refunded") {
        chipText = "Refunded";
      } else if (!access) {
        chipClass += " expired";
        chipText = "Expired · access refused";
        actions = `<button class="btn-outline btn-sm" data-open-detail="${a.id}">Rent again</button>`;
      } else if (p.status === "Escrowed") {
        chipClass += " trial";
        chipText = trialOpen(p) ? `Trial: ${trialLabel(p)}` : "Trial ended (claimable)";
        actions = `
          <button class="btn-emerald btn-sm" data-invoke="${p.id}">Use agent</button>
          <button class="btn-outline btn-sm" data-approve="${p.id}">Approve</button>
          <button class="btn-outline btn-sm" data-refund="${p.id}" ${canRefund(p) ? "" : "disabled title='Disabled: already used or trial window ended'"}>Refund</button>
        `;
      } else {
        chipClass += " active";
        chipText = p.rating ? `Active · ${p.rating}★` : "Active";
        actions = `<button class="btn-emerald btn-sm" data-invoke="${p.id}">Use agent</button>`;
      }

      return `
        <div class="card purchase-row">
          <div style="display:flex; gap:12px; align-items:center;">
            <div class="agent-avatar" style="width:38px; height:38px; font-size:15px;">${a.letter}</div>
            <div>
              <div style="font-weight:600;">${a.name} <span class="mono-badge">${p.kind}</span></div>
              <div class="mono-xs muted-txt">
                ${p.kind === "Rental" ? `${p.days}d pass` : "Lifetime"} · ${p.amount} USDC ·
                ${p.firstUsedAt ? "Used on-chain" : p.failedAttempt ? "Last call failed (unused)" : "Unused"}
              </div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="${chipClass}">${chipText}</span>
            ${actions}
          </div>
        </div>
      `;
    })
    .join("");
}

function openGatewayInvokeModal(purchaseId) {
  const p = state.purchases.find((x) => x.id === purchaseId);
  const a = state.agents.find((x) => x.id === p.agentId);
  $("#modal-body").innerHTML = `
    <h2 style="margin:0 0 4px;">Gateway: ${a.name}</h2>
    <p class="mono-xs muted-txt" style="margin:0 0 14px;">POST /api/agents/${a.id}/invoke · HMAC-signed · private endpoint</p>
    <div class="field" style="margin-bottom:12px;">
      <label for="gw-input">JSON Input</label>
      <textarea id="gw-input" rows="4">${JSON.stringify(a.defaultInput, null, 2)}</textarea>
    </div>
    <button class="btn-emerald" id="btn-gw-send">Sign message &amp; run →</button>
    <div id="gw-trace"></div>
    <div id="gw-out"></div>
  `;
  $("#btn-gw-send").onclick = () => {
    let parsed;
    try {
      parsed = JSON.parse($("#gw-input").value);
    } catch {
      showToast("Enter valid JSON.");
      return;
    }
    $("#gw-trace").innerHTML = `
      <div class="trace-box">
        <div style="color:#34d399;">✓ 1. Verified Phantom sig ("vimsir-invoke:${a.id}:${p.id}")</div>
        <div style="color:#34d399;">✓ 2. Purchase PDA access valid (${p.kind}, ${p.status})</div>
        <div id="gw-step3">… 3. Forwarding HMAC POST to hidden builder endpoint</div>
      </div>
    `;
    setTimeout(() => {
      if (a.fails) {
        p.failedAttempt = true;
        pushFeed(`${a.name} returned 502 -> mark_used skipped (refund eligible)`);
        saveState();
        $("#gw-step3").innerHTML = `<span style="color:#f87171;">✕ 3. Upstream returned 502 — oracle did NOT call mark_used</span>`;
        $("#gw-out").innerHTML = `<div class="output-box err">HTTP 502 Bad Gateway\n{ "error": "Upstream agent failed", "first_used_at": 0, "refund_eligible": true }</div>`;
        renderPurchases();
        return;
      }
      if (p.firstUsedAt === 0) {
        p.firstUsedAt = state.simNow;
        pushFeed(`Oracle signed mark_used for ${a.name} (${p.id})`);
      }
      saveState();
      $("#gw-step3").innerHTML = `<span style="color:#34d399;">✓ 3. 200 OK · Oracle recorded first_used_at=${p.firstUsedAt}</span>`;
      const output =
        a.id === "scout"
          ? {
              query: `${parsed.targets || "businesses"} in ${parsed.location || "Lagos"}`,
              top_leads: [
                { business: `SmileCare ${parsed.targets || "Studio"}`, website: "missing", confidence: 0.94 },
                { business: `Harbor ${parsed.targets || "Group"}`, website: "weak_mobile", confidence: 0.89 }
              ]
            }
          : { agent: a.name, status: "ok", input: parsed };
      $("#gw-out").innerHTML = `<div class="output-box">${JSON.stringify({ output }, null, 2)}</div>`;
      renderPurchases();
    }, 350);
  };
  $("#modal-backdrop").classList.remove("hidden");
}

function openApproveModal(purchaseId) {
  const p = state.purchases.find((x) => x.id === purchaseId);
  const a = state.agents.find((x) => x.id === p.agentId);
  const fee = (p.amount * FEE_BPS) / 10000;
  const payout = p.amount - fee;
  let chosen = 5;

  $("#modal-body").innerHTML = `
    <h2 style="margin:0 0 6px;">Approve &amp; Release Escrow</h2>
    <p class="muted-txt" style="margin:0 0 12px;">Pays ${a.builder} <strong>${payout.toFixed(2)} USDC</strong> and treasury <strong>${fee.toFixed(2)} USDC</strong> (5%).</p>
    <div class="star-row" id="m-stars">
      ${[1, 2, 3, 4, 5].map((n) => `<button class="star-chip ${n === 5 ? "active" : ""}" data-star="${n}">${n} ★</button>`).join("")}
    </div>
    <div class="field" style="margin-bottom:14px;">
      <label for="m-review">Short review (optional)</label>
      <input id="m-review" type="text" placeholder="Worked fast and returned clean results." />
    </div>
    <button class="btn-emerald btn-full" id="m-approve-go">Confirm approve(${chosen}) →</button>
  `;
  $("#m-stars").onclick = (e) => {
    const b = e.target.closest("[data-star]");
    if (!b) return;
    chosen = Number(b.dataset.star);
    $$(".star-chip").forEach((c) => c.classList.toggle("active", Number(c.dataset.star) === chosen));
    $("#m-approve-go").textContent = `Confirm approve(${chosen}) →`;
  };
  $("#m-approve-go").onclick = () => {
    p.status = "Released";
    p.rating = chosen;
    a.totalEarned += payout;
    a.ratingSum += chosen;
    a.ratingCount += 1;
    const u = currentUser();
    const note = $("#m-review").value.trim();
    if (note) a.reviews.unshift({ author: u.name, rating: chosen, text: note });
    const builderAcct = state.accounts.find((x) => x.id === a.builderId);
    if (builderAcct) builderAcct.usdc += payout;
    pushFeed(`${a.name} approved (${chosen}★) -> ${payout.toFixed(2)} USDC released`);
    saveState();
    $("#modal-backdrop").classList.add("hidden");
    showToast(`Approved! Released ${payout.toFixed(2)} USDC to ${a.builder}.`);
    renderHeader();
    renderPurchases();
  };
  $("#modal-backdrop").classList.remove("hidden");
}

// View 5: Builder Studio
function renderBuilder() {
  const u = currentUser();
  if (!u) {
    $("#builder-account-note").innerHTML = `<button class="btn-emerald btn-sm" data-jump="auth">Sign in to publish →</button>`;
  } else {
    $("#builder-account-note").textContent = `Publishing as ${u.name} (${u.wallet})`;
  }

  const mine = u ? state.agents.filter((a) => a.builderId === u.id || a.builder === u.name) : [];
  const myIds = new Set(mine.map((a) => a.id));
  const orders = state.purchases.filter((p) => myIds.has(p.agentId));
  const earned = mine.reduce((s, a) => s + a.totalEarned, 0);
  const rentals = mine.reduce((s, a) => s + a.rentalsCount, 0);
  const licenses = mine.reduce((s, a) => s + a.licensesCount, 0);

  $("#builder-kpis").innerHTML = `
    <div class="counter-cell"><div class="counter-val">${mine.length}</div><div class="counter-lbl">your listings</div></div>
    <div class="counter-cell"><div class="counter-val">${rentals}</div><div class="counter-lbl">rentals sold</div></div>
    <div class="counter-cell"><div class="counter-val">${licenses}</div><div class="counter-lbl">licenses sold</div></div>
    <div class="counter-cell"><div class="counter-val">${earned.toFixed(2)} USDC</div><div class="counter-lbl">net earned</div></div>
  `;

  $("#builder-listings").innerHTML = mine.length
    ? mine
        .map(
          (a) => `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--border);">
            <div>
              <strong>${a.name}</strong> <span class="mono-badge">${a.active ? "Active" : "Paused"}</span>
              <div class="mono-xs muted-txt">${a.rentPerDay}u/day · ${a.buyPrice}u license · ${a.totalEarned.toFixed(2)} USDC earned</div>
            </div>
            <button class="btn-outline btn-sm" data-toggle-active="${a.id}">${a.active ? "Pause" : "Activate"}</button>
          </div>
        `
        )
        .join("")
    : `<div class="muted-txt" style="font-size:13px;">No listings under this account yet. Switch to <strong>Tunde Labs</strong> or publish one on the left!</div>`;

  $("#builder-orders").innerHTML = orders.length
    ? orders
        .map((p) => {
          const a = state.agents.find((x) => x.id === p.agentId);
          const payout = p.amount * (1 - FEE_BPS / 10000);
          const claimable = canClaim(p);
          return `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--border);">
              <div>
                <strong>${a.name}</strong> <span class="mono-badge">${p.kind}</span>
                <div class="mono-xs muted-txt">${p.amount} USDC · ${p.status} · ${p.firstUsedAt ? "Used" : "Unused"}</div>
              </div>
              ${
                p.status === "Escrowed"
                  ? `<button class="btn-emerald btn-sm" data-claim-order="${p.id}" ${claimable ? "" : "disabled title='Wait for trial window to expire'"}>
                      ${claimable ? `Claim ${payout.toFixed(2)}u` : "In trial window"}
                    </button>`
                  : `<span class="status-chip">${p.status}</span>`
              }
            </div>
          `;
        })
        .join("")
    : `<div class="muted-txt" style="font-size:13px;">No incoming orders yet.</div>`;
}

// View 6: Auth Split Page
function renderAuth() {
  $("#demo-accounts-list").innerHTML = state.accounts
    .map(
      (acc) => `
      <button class="demo-account-btn" data-login-acct="${acc.id}">
        <div class="menu-acct-left">
          <span class="acct-avatar ${acc.isOrg ? "is-org" : ""}">${acc.name.charAt(0)}</span>
          <div>
            <div class="menu-acct-name">${acc.name}</div>
            <div class="menu-acct-role">${acc.email} · ${acc.role}</div>
          </div>
        </div>
        <span class="mono-xs" style="color:var(--accent); font-weight:700;">${acc.usdc.toFixed(0)} USDC →</span>
      </button>
    `
    )
    .join("");

  $("#auth-live-feed").innerHTML = state.feed
    .slice(0, 4)
    .map((f) => `<div>› ${f.text} <span style="color:#71717a;">(${f.time})</span></div>`)
    .join("");

  const totalDeals = state.agents.reduce((s, a) => s + a.rentalsCount + a.licensesCount, 0);
  $("#auth-counters").innerHTML = `
    <div class="auth-counter-box"><div class="mono-xs" style="color:#71717a;">AGENTS</div><div style="font-family:var(--font-mono); font-size:18px; font-weight:700;">${state.agents.length}</div></div>
    <div class="auth-counter-box"><div class="mono-xs" style="color:#71717a;">DEALS</div><div style="font-family:var(--font-mono); font-size:18px; font-weight:700;">${totalDeals}</div></div>
    <div class="auth-counter-box"><div class="mono-xs" style="color:#71717a;">FEE</div><div style="font-family:var(--font-mono); font-size:18px; font-weight:700;">5%</div></div>
  `;
}

// Global Delegation & Event Bindings
document.addEventListener("click", (e) => {
  const menu = $("#account-menu");
  if (menu && !menu.classList.contains("hidden") && !e.target.closest(".account-wrap")) {
    menu.classList.add("hidden");
  }

  const routeBtn = e.target.closest("[data-route]");
  if (routeBtn) return setRoute(routeBtn.dataset.route);

  const jumpBtn = e.target.closest("[data-jump]");
  if (jumpBtn) return setRoute(jumpBtn.dataset.jump);

  const detBtn = e.target.closest("[data-open-detail]");
  if (detBtn) {
    state.selectedAgentId = detBtn.dataset.openDetail;
    const ag = state.agents.find((x) => x.id === state.selectedAgentId);
    state.selectedDays = ag ? ag.defaultDays || 7 : 7;
    return setRoute("detail");
  }

  const doorBtn = e.target.closest("[data-door]");
  if (doorBtn) {
    state.door = doorBtn.dataset.door;
    saveState();
    return renderLanding();
  }

  const codeBtn = e.target.closest("[data-code]");
  if (codeBtn) {
    state.codeTab = codeBtn.dataset.code;
    saveState();
    return renderLanding();
  }

  const catBtn = e.target.closest("[data-cat]");
  if (catBtn) {
    state.discoverCat = catBtn.dataset.cat;
    return renderDiscover();
  }

  const trustBtn = e.target.closest("[data-trust]");
  if (trustBtn) {
    state.discoverTrust = trustBtn.dataset.trust;
    return renderDiscover();
  }

  const pfBtn = e.target.closest("[data-pfilter]");
  if (pfBtn) {
    state.purchasesFilter = pfBtn.dataset.pfilter;
    return renderPurchases();
  }

  const invBtn = e.target.closest("[data-invoke]");
  if (invBtn) return openGatewayInvokeModal(invBtn.dataset.invoke);

  const appBtn = e.target.closest("[data-approve]");
  if (appBtn) return openApproveModal(appBtn.dataset.approve);

  const refBtn = e.target.closest("[data-refund]");
  if (refBtn) {
    const p = state.purchases.find((x) => x.id === refBtn.dataset.refund);
    const u = currentUser();
    if (p && u && canRefund(p)) {
      p.status = "Refunded";
      u.usdc += p.amount;
      pushFeed(`Refunded ${p.amount} USDC to ${u.name}`);
      saveState();
      showToast(`Refunded ${p.amount} USDC in full.`);
      renderHeader();
      renderPurchases();
    }
    return;
  }

  const togBtn = e.target.closest("[data-toggle-active]");
  if (togBtn) {
    const a = state.agents.find((x) => x.id === togBtn.dataset.toggleActive);
    if (a) {
      a.active = !a.active;
      saveState();
      renderBuilder();
      showToast(`${a.name} is now ${a.active ? "Active" : "Paused"}.`);
    }
    return;
  }

  const clmBtn = e.target.closest("[data-claim-order]");
  if (clmBtn) {
    const p = state.purchases.find((x) => x.id === clmBtn.dataset.claimOrder);
    const u = currentUser();
    if (p && u && canClaim(p)) {
      const a = state.agents.find((x) => x.id === p.agentId);
      const payout = p.amount * (1 - FEE_BPS / 10000);
      p.status = "Released";
      a.totalEarned += payout;
      u.usdc += payout;
      pushFeed(`${u.name} claimed ${payout.toFixed(2)} USDC after trial window`);
      saveState();
      renderHeader();
      renderBuilder();
      showToast(`Claimed ${payout.toFixed(2)} USDC!`);
    }
    return;
  }

  const loginBtn = e.target.closest("[data-login-acct]");
  if (loginBtn) {
    state.currentUserId = loginBtn.dataset.loginAcct;
    saveState();
    showToast(`Signed in as ${currentUser().name}`);
    setRoute("discover");
  }
});

$("#nav-brand").onclick = (e) => {
  e.preventDefault();
  setRoute("landing");
};

$("#btn-close-notice").onclick = () => {
  state.noticeDismissed = true;
  saveState();
  $("#top-notice").classList.add("hidden");
};

$("#btn-theme-toggle").onclick = () => {
  state.theme = state.theme === "light" ? "dark" : "light";
  saveState();
  applyTheme();
};

$("#landing-search-form").onsubmit = (e) => {
  e.preventDefault();
  state.discoverQuery = $("#landing-search-input").value;
  setRoute("discover");
};

$("#discover-search").oninput = (e) => {
  state.discoverQuery = e.target.value;
  renderDiscover();
};

$("#btn-discover-find").onclick = () => renderDiscover();
$("#discover-sort").onchange = (e) => {
  state.discoverSort = e.target.value;
  renderDiscover();
};

$("#btn-detail-back").onclick = () => setRoute("discover");

$("#btn-copy-code").onclick = () => {
  if (navigator.clipboard) navigator.clipboard.writeText(CODE_SNIPPETS[state.codeTab]).catch(() => {});
  showToast("Copied snippet.");
};

$("#btn-sim-2m").onclick = () => {
  state.simNow += 125;
  pushFeed("Simulated clock advanced +2m (trial windows closed)");
  saveState();
  renderPurchases();
  showToast("Clock +2m: demo trial windows closed (builders can now claim).");
};

$("#btn-sim-8d").onclick = () => {
  state.simNow += 8 * 86400;
  pushFeed("Simulated clock advanced +8d (7d rentals expired)");
  saveState();
  renderPurchases();
  showToast("Clock +8d: time-pass rentals expired; licenses remain Active.");
};

$("#create-listing-form").onsubmit = (e) => {
  e.preventDefault();
  const u = currentUser();
  if (!u) {
    showToast("Sign in first.");
    return setRoute("auth");
  }
  const rent = Number($("#c-rent").value) || 0;
  const buy = Number($("#c-buy").value) || 0;
  if (rent <= 0 && buy <= 0) {
    showToast("Set Rent Price or Buy License > 0.");
    return;
  }
  let sample = { prompt: "demo" };
  try {
    sample = JSON.parse($("#c-hint").value);
  } catch {
    sample = { input: $("#c-hint").value };
  }
  const name = $("#c-name").value.trim();
  const newAgent = {
    id: `ag_${Date.now().toString(36)}`,
    letter: name.charAt(0).toUpperCase(),
    name,
    category: $("#c-cat").value,
    builder: u.name,
    builderId: u.id,
    verified: true,
    onchainVerified: true,
    shortDesc: $("#c-desc").value.trim(),
    longDesc: $("#c-desc").value.trim(),
    rentPerDay: rent,
    oldRentPerDay: 0,
    buyPrice: buy,
    defaultDays: Number($("#c-days").value) || 7,
    rentalsCount: 0,
    licensesCount: 0,
    ratingSum: 0,
    ratingCount: 0,
    totalEarned: 0,
    active: true,
    fails: false,
    defaultInput: sample,
    reviews: []
  };
  state.agents.unshift(newAgent);
  pushFeed(`${u.name} listed "${name}" (${rent}u/d · ${buy}u license)`);
  saveState();
  e.target.reset();
  showToast(`Published "${name}" on devnet!`);
  renderBuilder();
};

// Auth page tabs & forms
$$("[data-auth-mode]").forEach((b) => {
  b.onclick = () => {
    const mode = b.dataset.authMode;
    $$("[data-auth-mode]").forEach((x) => x.classList.toggle("active", x.dataset.authMode === mode));
    $("#auth-signin-pane").classList.toggle("hidden", mode !== "signin");
    $("#auth-signup-pane").classList.toggle("hidden", mode !== "signup");
  };
});

$("#auth-signin-form").onsubmit = (e) => {
  e.preventDefault();
  const email = $("#si-email").value.trim().toLowerCase();
  const match = state.accounts.find((a) => a.email.toLowerCase() === email);
  if (match) {
    state.currentUserId = match.id;
  } else {
    const name = email.split("@")[0];
    const newAcct = {
      id: `acc_${Date.now().toString(36)}`,
      name,
      email,
      role: "Buyer · Personal",
      isOrg: false,
      wallet: `${name.slice(0, 4)}...dev`,
      usdc: 150
    };
    state.accounts.push(newAcct);
    state.currentUserId = newAcct.id;
  }
  saveState();
  showToast(`Signed in as ${currentUser().name}`);
  setRoute("discover");
};

$("#auth-signup-form").onsubmit = (e) => {
  e.preventDefault();
  const name = $("#su-name").value.trim();
  const email = $("#su-email").value.trim();
  const roleVal = $("#su-role").value;
  const newAcct = {
    id: `acc_${Date.now().toString(36)}`,
    name,
    email,
    role: roleVal === "Builder" ? "Builder · Organization" : "Buyer · Personal",
    isOrg: roleVal === "Builder",
    wallet: `${name.slice(0, 2).toUpperCase()}8m...dev`,
    usdc: 150
  };
  state.accounts.push(newAcct);
  state.currentUserId = newAcct.id;
  pushFeed(`New account "${name}" created with 150 Test USDC`);
  saveState();
  e.target.reset();
  showToast(`Welcome ${name}! Funded with 150 Test USDC.`);
  setRoute(roleVal === "Builder" ? "builder" : "discover");
};

$("#modal-close").onclick = () => $("#modal-backdrop").classList.add("hidden");
$("#modal-backdrop").onclick = (e) => {
  if (e.target === $("#modal-backdrop")) $("#modal-backdrop").classList.add("hidden");
};

applyTheme();
setRoute(state.route || "landing");
