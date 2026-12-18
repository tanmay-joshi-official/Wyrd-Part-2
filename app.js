import { data } from "./data.js";

const state = {
  page: "home",
  access: "full",
  theme: localStorage.getItem("wyrd-theme") || "light",
  drawerOpen: false,
  selectedClientId: "aurora",
};

const pageMeta = {
  home: {
    title: "Home",
    copy: "One place to see what needs attention today across Projects, Clients, Finance, Hiring, and Sales.",
  },
  client: {
    title: "Before the client call",
    copy: "Everything you need before speaking to the client, including the last message, blockers, finance, and next steps.",
  },
  design: {
    title: "Design system",
    copy: "Colors, type, spacing, and components used across the workspace.",
  },
};

const app = document.getElementById("app");

function normalize(value) {
  return String(value ?? "").toLowerCase();
}

function formatDate(value) {
  if (!value) return "No date";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(d);
}

function formatLongDate(value) {
  if (!value) return "No date";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function isWaitingOnClient(item) {
  const waiting = normalize(item.waitingOn);
  const status = normalize(item.status);
  return waiting === "client" || status.includes("review") || status.includes("approval") || status.includes("feedback");
}

function isWaitingOnUs(item) {
  const waiting = normalize(item.waitingOn);
  const status = normalize(item.status);
  return waiting === "us" || status.includes("in progress") || status.includes("to do") || status.includes("discovery");
}

function isBlocked(item) {
  return normalize(item.status).includes("blocked");
}

function isDone(item) {
  return normalize(item.status) === "paid" || normalize(item.status).includes("done");
}

function getCurrentClient() {
  return data.clients.find((client) => client.id === state.selectedClientId) || data.clients[0];
}

function limitedViewEnabled() {
  return state.access === "limited";
}

function countAttention(items) {
  return items.filter((item) => isWaitingOnClient(item) || isWaitingOnUs(item) || isBlocked(item)).length;
}

function getCounts() {
  const clientWait = [
    ...data.projects.filter(isWaitingOnClient),
    ...data.finance.filter(isWaitingOnClient),
    ...data.sales.filter(isWaitingOnClient),
  ].length;

  const usWait = [
    ...data.projects.filter(isWaitingOnUs),
    ...data.finance.filter(isWaitingOnUs),
    ...data.hiring.filter(isWaitingOnUs),
    ...data.sales.filter(isWaitingOnUs),
  ].length;

  return {
    projects: data.projects.length,
    clients: data.clients.length,
    finance: data.finance.filter((x) => !isDone(x)).length,
    hiring: data.hiring.length,
    sales: data.sales.length,
    clientWait,
    usWait,
  };
}

function getHealthTone(health) {
  const value = normalize(health);
  if (value.includes("risk")) return "bad";
  if (value.includes("watch")) return "warn";
  return "good";
}

function getStatusTone(item) {
  if (isBlocked(item)) return "bad";
  if (isWaitingOnClient(item)) return "warn";
  if (isWaitingOnUs(item)) return "good";
  return "good";
}

function renderShell() {
  const counts = getCounts();
  const navItems = [
    { id: "home", label: "Home", sub: "Overview across all work", count: 5 },
    { id: "client", label: "Before client call", sub: "Latest message and blockers", count: 1 },
    { id: "design", label: "Design system", sub: "Tokens and components", count: 1 },
  ];

  app.innerHTML = `
    <div class="app-shell ${state.drawerOpen ? "is-drawer-open" : ""}">
      <div class="drawer-backdrop" id="drawerBackdrop"></div>

      <aside class="sidebar" aria-label="Sidebar">
        <div class="brand">
          <p class="brand-kicker">Wyrd workspace</p>
          <div class="brand-title">Operations</div>
          <p class="brand-copy">Projects, clients, finance, hiring, and sales in one place.</p>
        </div>

        <div class="sidebar-section">
          <p class="section-label">Pages</p>
          <div class="nav-stack">
            ${navItems
              .map(
                (item) => `
                  <button class="nav-btn ${state.page === item.id ? "is-active" : ""}" data-page="${item.id}">
                    <span class="nav-btn-top">
                      <span class="nav-btn-title">${item.label}</span>
                      <span class="nav-btn-badge">${item.count}</span>
                    </span>
                    <span class="nav-btn-sub">${item.sub}</span>
                  </button>
                `,
              )
              .join("")}
          </div>
        </div>

        <div class="sidebar-actions">
          <div>
            <p class="section-label">Access</p>
            <div class="toggle-group">
              <button class="toggle-btn ${state.access === "full" ? "is-active" : ""}" data-access="full">Full</button>
              <button class="toggle-btn ${state.access === "limited" ? "is-active" : ""}" data-access="limited">Limited</button>
            </div>
          </div>

          <div>
            <p class="section-label">Quick counts</p>
            <div class="nav-stack">
              <div class="nav-btn is-active" style="cursor: default">
                <span class="nav-btn-top">
                  <span class="nav-btn-title">Needs attention</span>
                  <span class="nav-btn-badge">${counts.clientWait + counts.usWait}</span>
                </span>
                <span class="nav-btn-sub">Waiting on client or waiting on us</span>
              </div>
              <div class="nav-btn" style="cursor: default">
                <span class="nav-btn-top">
                  <span class="nav-btn-title">Open finance</span>
                  <span class="nav-btn-badge">${counts.finance}</span>
                </span>
                <span class="nav-btn-sub">Invoices not fully settled</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <button class="menu-btn" id="menuBtn" aria-label="Open menu">☰</button>
          <div class="topbar-title">${pageMeta[state.page].title}</div>
          <div class="topbar-right">
            <button class="theme-btn" id="themeBtn" type="button">${state.theme === "dark" ? "Light" : "Dark"}</button>
            <button class="access-btn" id="closeDrawerBtn" type="button">Close</button>
          </div>
        </header>

        <main id="pageRoot" class="page"></main>
      </div>
    </div>
  `;

  document.body.style.overflow = state.drawerOpen ? "hidden" : "";
  bindShellEvents();
}

function bindShellEvents() {
  const menuBtn = document.getElementById("menuBtn");
  const backdrop = document.getElementById("drawerBackdrop");
  const closeDrawerBtn = document.getElementById("closeDrawerBtn");
  const themeBtn = document.getElementById("themeBtn");

  menuBtn.addEventListener("click", () => {
    state.drawerOpen = true;
    document.body.style.overflow = "hidden";
    renderShell();
  });

  backdrop.addEventListener("click", () => {
    state.drawerOpen = false;
    document.body.style.overflow = "";
    renderShell();
  });

  closeDrawerBtn.addEventListener("click", () => {
    state.drawerOpen = false;
    document.body.style.overflow = "";
    renderShell();
  });

  themeBtn.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    localStorage.setItem("wyrd-theme", state.theme);
    document.documentElement.dataset.theme = state.theme;
    renderShell();
    renderPage();
  });

  document.querySelectorAll("[data-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.page = btn.dataset.page;
      state.drawerOpen = false;
      document.body.style.overflow = "";
      renderShell();
      renderPage();
    });
  });

  document.querySelectorAll("[data-access]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.access = btn.dataset.access;
      renderShell();
      renderPage();
    });
  });
}

function renderHome() {
  const counts = getCounts();
  const clientAttention = data.clients
    .map((client) => ({
      ...client,
      totalAttention:
        countAttention(data.projects.filter((p) => p.clientId === client.id)) +
        countAttention(data.finance.filter((f) => f.clientId === client.id)),
    }))
    .sort((a, b) => b.totalAttention - a.totalAttention);

  const rows = [
    ["Projects", counts.projects, "What is late or blocked", counts.usWait + counts.clientWait],
    ["Clients", counts.clients, "Clients with active work", data.clients.filter((c) => c.openIssues > 0).length],
    ["Finance", counts.finance, "Open invoices", counts.finance],
    ["Hiring", counts.hiring, "Open roles", counts.hiring],
    ["Sales", counts.sales, "Active leads", counts.sales],
  ];

  const visibleRows = limitedViewEnabled()
    ? rows.filter(([name]) => name === "Projects" || name === "Clients")
    : rows;

  return `
    <section class="hero">
      <div>
        <p class="section-label">Dashboard</p>
        <h1>What needs attention today</h1>
        <p>${pageMeta.home.copy}</p>
      </div>
      <div class="pill ${counts.clientWait + counts.usWait > 0 ? "warn" : "good"}">${counts.clientWait + counts.usWait} items waiting</div>
    </section>

    <section class="card-grid">
      <article class="card stat-card">
        <p class="stat-label">Waiting on client</p>
        <div class="stat-value">${counts.clientWait}</div>
        <p class="stat-note">Feedback, approvals, assets, or payment confirmations.</p>
      </article>
      <article class="card stat-card">
        <p class="stat-label">Waiting on us</p>
        <div class="stat-value">${counts.usWait}</div>
        <p class="stat-note">Active work the team still needs to move.</p>
      </article>
      <article class="card stat-card">
        <p class="stat-label">Open finance</p>
        <div class="stat-value">${counts.finance}</div>
        <p class="stat-note">Invoices or payments not settled yet.</p>
      </article>
      <article class="card stat-card">
        <p class="stat-label">Active clients</p>
        <div class="stat-value">${counts.clients}</div>
        <p class="stat-note">Accounts with current work in motion.</p>
      </article>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Across the workspace</h2>
          <p class="section-copy">A quick scan of the modules this workspace tracks.</p>
        </div>
        <span class="pill ${limitedViewEnabled() ? "warn" : "good"}">${limitedViewEnabled() ? "Limited access" : "Full access"}</span>
      </div>

      <div class="list">
        ${visibleRows
          .map(
            ([name, total, note, attention]) => `
              <div class="row">
                <div>
                  <strong>${name}</strong>
                  <small>${note}</small>
                </div>
                <div>
                  <strong>${total}</strong>
                  <small>Total</small>
                </div>
                <div>
                  <strong>${attention}</strong>
                  <small>Attention</small>
                </div>
                <div class="col-hide">
                  <strong>${attention > 0 ? "Needs action" : "Stable"}</strong>
                  <small>Status</small>
                </div>
                <span class="pill ${attention > 0 ? "warn" : "good"}">${attention > 0 ? "Watch" : "Good"}</span>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Client heat</h2>
          <p class="section-copy">Clients ordered by how much is waiting right now.</p>
        </div>
      </div>
      <div class="list">
        ${clientAttention
          .map(
            (client) => `
              <div class="row">
                <div>
                  <strong>${client.name}</strong>
                  <small>${client.contact}</small>
                </div>
                <div>
                  <strong>${client.openIssues}</strong>
                  <small>Open issues</small>
                </div>
                <div>
                  <strong>${client.health}</strong>
                  <small>Health</small>
                </div>
                <div class="col-hide">
                  <strong>${formatDate(client.nextCall)}</strong>
                  <small>Next call</small>
                </div>
                <span class="pill ${getHealthTone(client.health)}">${client.waitingOn}</span>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

function renderClientCall() {
  const client = getCurrentClient();
  const projects = data.projects.filter((p) => p.clientId === client.id);
  const finance = data.finance.filter((f) => f.clientId === client.id);
  const latestProject = projects[0] || null;
  const latestInvoice = finance[0] || null;

  return `
    <section class="hero">
      <div>
        <p class="section-label">Before the client call</p>
        <h1>${client.name}</h1>
        <p>${pageMeta.client.copy}</p>
      </div>
      <div class="pill ${client.waitingOn === "client" ? "warn" : "good"}">Waiting on ${client.waitingOn}</div>
    </section>

    <section class="card-grid">
      <article class="card stat-card">
        <p class="stat-label">Last message</p>
        <div style="font-size: 15px; font-weight: 600; line-height: 1.5">${client.lastMessage}</div>
        <p class="stat-note">Sent ${formatLongDate(client.lastMessageAt)}</p>
      </article>

      <article class="card stat-card">
        <p class="stat-label">Next call</p>
        <div class="stat-value" style="font-size: 24px">${formatLongDate(client.nextCall)}</div>
        <p class="stat-note">${client.contact}</p>
      </article>

      <article class="card stat-card">
        <p class="stat-label">Open issues</p>
        <div class="stat-value">${client.openIssues}</div>
        <p class="stat-note">Blockers, feedback, or pending approvals.</p>
      </article>

      <article class="card stat-card">
        <p class="stat-label">Health</p>
        <div class="stat-value" style="font-size: 24px">${client.health}</div>
        <p class="stat-note">Overall account status.</p>
      </article>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Latest context</h2>
          <p class="section-copy">The last client message is visible up top, without scrolling.</p>
        </div>
      </div>
      <div class="row">
        <div>
          <strong>${client.lastMessage}</strong>
          <small>Latest message</small>
        </div>
        <div>
          <strong>${formatLongDate(client.lastMessageAt)}</strong>
          <small>Received</small>
        </div>
        <div>
          <strong>${client.waitingOn}</strong>
          <small>Waiting on</small>
        </div>
        <span class="pill ${client.waitingOn === "client" ? "warn" : "good"}">${client.health}</span>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Project snapshot</h2>
          <p class="section-copy">The latest live project is visible at the top without scrolling.</p>
        </div>
        <span class="pill ${client.waitingOn === "client" ? "warn" : "good"}">${projects.length} projects</span>
      </div>
      <div class="list">
        ${projects
          .map(
            (project, index) => `
              <div class="row">
                <div>
                  <strong>${project.name}</strong>
                  <small>${project.owner}</small>
                </div>
                <div>
                  <strong>${project.status}</strong>
                  <small>Status</small>
                </div>
                <div>
                  <strong>${project.priority}</strong>
                  <small>Priority</small>
                </div>
                <div class="col-hide">
                  <strong>${formatLongDate(project.due)}</strong>
                  <small>Due</small>
                </div>
                <span class="pill ${getStatusTone(project)}">${index === 0 ? "Top priority" : "Work item"}</span>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>

    ${limitedViewEnabled() ? "" : `
      <section class="section">
        <div class="section-head">
          <div>
            <h2 class="section-title">Finance</h2>
            <p class="section-copy">Payment status for the same client call.</p>
          </div>
          <span class="pill">${finance.length} invoice(s)</span>
        </div>
        <div class="list">
          ${finance
            .map(
              (invoice) => `
                <div class="row">
                  <div>
                    <strong>${invoice.title}</strong>
                    <small>${invoice.type}</small>
                  </div>
                  <div>
                    <strong>${invoice.amount}</strong>
                    <small>Amount</small>
                  </div>
                  <div>
                    <strong>${invoice.status}</strong>
                    <small>Status</small>
                  </div>
                  <div class="col-hide">
                    <strong>${formatLongDate(invoice.due)}</strong>
                    <small>Due</small>
                  </div>
                  <span class="pill ${invoice.status === "Paid" ? "good" : "warn"}">${invoice.status}</span>
                </div>
              `,
            )
            .join("")}
        </div>
      </section>
    `}

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Next step</h2>
          <p class="section-copy">The simplest next move before the call.</p>
        </div>
      </div>
      <div class="empty-state">
        <strong>${latestProject ? latestProject.name : "No active project"}</strong>
        <div style="margin-top: 8px">
          ${latestInvoice ? `Check ${latestInvoice.title} and confirm payment status.` : "Confirm the latest blockers and prep the call notes."}
        </div>
      </div>
    </section>
  `;
}

function renderDesignSystem() {
  return `
    <section class="hero">
      <div>
        <p class="section-label">Design system</p>
        <h1>Tokens and components</h1>
        <p>${pageMeta.design.copy}</p>
      </div>
      <div class="pill">Reusable UI</div>
    </section>

    <section class="card-grid">
      <article class="card stat-card"><p class="stat-label">Background</p><div class="stat-value" style="font-size: 20px">#f4efe7</div><p class="stat-note">Page surface color</p></article>
      <article class="card stat-card"><p class="stat-label">Text</p><div class="stat-value" style="font-size: 20px">#1f1a15</div><p class="stat-note">Primary text color</p></article>
      <article class="card stat-card"><p class="stat-label">Accent</p><div class="stat-value" style="font-size: 20px">#7d4f28</div><p class="stat-note">Primary action color</p></article>
      <article class="card stat-card"><p class="stat-label">Success</p><div class="stat-value" style="font-size: 20px">#567a50</div><p class="stat-note">Positive status color</p></article>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Components</h2>
          <p class="section-copy">Buttons, pills, rows, cards, and section patterns used in the app.</p>
        </div>
      </div>
      <div class="list">
        <div class="row">
          <div>
            <strong>Primary button</strong>
            <small>Used for nav and key actions</small>
          </div>
          <span class="pill good">Button</span>
        </div>
        <div class="row">
          <div>
            <strong>Status pill</strong>
            <small>Used for wait / risk / progress states</small>
          </div>
          <span class="pill warn">Pill</span>
        </div>
        <div class="row">
          <div>
            <strong>Info card</strong>
            <small>Used for summaries and metrics</small>
          </div>
          <span class="pill">Card</span>
        </div>
      </div>
    </section>
  `;
}

function renderPage() {
  const root = document.getElementById("pageRoot");
  if (!root) return;

  if (state.page === "home") root.innerHTML = renderHome();
  else if (state.page === "client") root.innerHTML = renderClientCall();
  else root.innerHTML = renderDesignSystem();
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
}

function init() {
  applyTheme();
  renderShell();
  renderPage();
}

init();