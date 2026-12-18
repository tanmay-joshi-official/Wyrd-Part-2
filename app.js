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
    copy: "Client context, current blockers, and clear next steps before the call.",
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

function formatDateTime(value) {
  if (!value) return "No date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function isWaitingOnClient(item) {
  return !isDone(item) && normalize(item.waitingOn) === "client";
}

function isWaitingOnUs(item) {
  return !isDone(item) && normalize(item.waitingOn) === "us";
}

function isBlocked(item) {
  return normalize(item.status).includes("blocked");
}

function isDone(item) {
  const status = normalize(item.status || item.stage);
  return status === "paid" || status === "done" || status === "completed" || status === "closed";
}

function getCurrentClient() {
  return data.clients.find((client) => client.id === state.selectedClientId) || data.clients[0];
}

function limitedViewEnabled() {
  return state.access === "limited";
}

function countAttention(items) {
  return items.filter((item) => isWaitingOnClient(item) || isWaitingOnUs(item)).length;
}

function getCounts() {
  const visibleItems = limitedViewEnabled()
    ? [...data.projects]
    : [...data.projects, ...data.finance, ...data.hiring, ...data.sales];
  const activeClients = data.clients.filter((client) =>
    data.projects.some((project) => project.clientId === client.id && !isDone(project)),
  );
  const openFinance = data.finance.filter((item) => !isDone(item));
  const openHiring = data.hiring.filter((item) => !isDone(item));
  const openSales = data.sales.filter((item) => !isDone(item));

  return {
    projects: data.projects.length,
    clients: activeClients.length,
    finance: openFinance.length,
    hiring: openHiring.length,
    sales: openSales.length,
    clientWait: visibleItems.filter(isWaitingOnClient).length,
    usWait: visibleItems.filter(isWaitingOnUs).length,
    projectAttention: countAttention(data.projects),
    clientAttention: data.clients.filter((client) => client.openIssues > 0).length,
    financeAttention: countAttention(openFinance),
    hiringAttention: countAttention(openHiring),
    salesAttention: countAttention(openSales),
  };
}

function getStatusTone(item) {
  if (isBlocked(item)) return "bad";
  if (isWaitingOnClient(item)) return "warn";
  if (isWaitingOnUs(item)) return "good";
  return "good";
}

function getWaitingTone(item) {
  if (isWaitingOnClient(item)) return "wait-client";
  if (isWaitingOnUs(item)) return "wait-us";
  return getStatusTone(item);
}

function getWaitingLabel(item) {
  if (isWaitingOnClient(item)) return "Waiting on client";
  if (isWaitingOnUs(item)) return "Waiting on us";
  return isDone(item) ? "Complete" : "No pending action";
}

function getProjectDueLabel(value) {
  if (!value) return "No due date";
  const due = new Date(`${value}T00:00:00`);
  const today = new Date(`${data.today}T00:00:00`);
  const daysUntilDue = Math.round((due.getTime() - today.getTime()) / 86400000);
  if (daysUntilDue < 0) return `Overdue · ${formatDate(value)}`;
  if (daysUntilDue === 0) return `Due today · ${formatDate(value)}`;
  return `Due ${formatDate(value)}`;
}

function getWorkQueue() {
  const clientsById = new Map(data.clients.map((client) => [client.id, client.name]));
  const projects = data.projects.map((item) => ({
    module: "Projects",
    title: item.name,
    context: clientsById.get(item.clientId) || "Client not assigned",
    owner: item.owner || "Unassigned",
    status: item.status,
    due: getProjectDueLabel(item.due),
    item,
  }));
  const finance = data.finance.map((item) => ({
    module: "Finance",
    title: item.title,
    context: clientsById.get(item.clientId) || "Client not assigned",
    owner: item.owner || "Unassigned",
    status: item.status,
    due: getProjectDueLabel(item.due),
    item,
  }));
  const hiring = data.hiring.map((item) => ({
    module: "Hiring",
    title: item.role,
    context: item.nextStep || "No next step",
    owner: item.owner || "Unassigned",
    status: item.stage,
    due: item.nextStep || "No next step",
    dueLabel: "Next step",
    item,
  }));
  const sales = data.sales.map((item) => ({
    module: "Sales",
    title: item.lead,
    context: `Lead · last touch ${formatDate(item.lastTouch)}`,
    owner: item.owner || "Unassigned",
    status: item.stage,
    due: item.value || "No value set",
    dueLabel: "Deal value",
    item,
  }));
  return [...projects, ...finance, ...hiring, ...sales].filter(({ item }) => !isDone(item));
}

function renderShell() {
  const counts = getCounts();
  const navItems = [
    { id: "home", label: "Home", sub: "Overview across all work", count: counts.clientWait + counts.usWait },
    { id: "client", label: "Before the client call", sub: "Latest message and blockers", count: getCurrentClient().openIssues },
    { id: "design", label: "Design system", sub: "Tokens and components" },
  ];

  app.innerHTML = `
    <div class="app-shell ${state.drawerOpen ? "is-drawer-open" : ""}">
      <button class="drawer-backdrop" id="drawerBackdrop" aria-label="Close navigation" aria-hidden="${!state.drawerOpen}" tabindex="-1"></button>

      <aside class="sidebar" aria-label="Sidebar">
        <button class="drawer-close" id="closeDrawerBtn" type="button" aria-label="Close menu">Close menu</button>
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
                  <button class="nav-btn ${state.page === item.id ? "is-active" : ""}" data-page="${item.id}" aria-current="${state.page === item.id ? "page" : "false"}">
                    <span class="nav-btn-top">
                      <span class="nav-btn-title">${item.label}</span>
                      ${item.count === undefined ? "" : `<span class="nav-btn-badge">${item.count}</span>`}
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
              <button class="toggle-btn ${state.access === "full" ? "is-active" : ""}" data-access="full" aria-pressed="${state.access === "full"}">Full</button>
              <button class="toggle-btn ${state.access === "limited" ? "is-active" : ""}" data-access="limited" aria-pressed="${state.access === "limited"}">Limited</button>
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
              ${limitedViewEnabled() ? "" : `
                <div class="nav-btn" style="cursor: default">
                  <span class="nav-btn-top">
                    <span class="nav-btn-title">Open finance</span>
                    <span class="nav-btn-badge">${counts.finance}</span>
                  </span>
                  <span class="nav-btn-sub">Invoices not fully settled</span>
                </div>
              `}
            </div>
          </div>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <button class="menu-btn" id="menuBtn" aria-label="Open menu" aria-expanded="${state.drawerOpen}">☰</button>
          <div class="topbar-title">${pageMeta[state.page].title}</div>
          <div class="topbar-right">
            <button class="theme-btn" id="themeBtn" type="button" aria-label="Switch to ${state.theme === "dark" ? "light" : "dark"} theme">${state.theme === "dark" ? "Light" : "Dark"}</button>
          </div>
        </header>

        <main id="pageRoot" class="page"></main>
      </div>
    </div>
  `;

  document.body.style.overflow = state.drawerOpen ? "hidden" : "";
  bindShellEvents();
  updateDrawer(false);
}

function bindShellEvents() {
  const menuBtn = document.getElementById("menuBtn");
  const backdrop = document.getElementById("drawerBackdrop");
  const closeDrawerBtn = document.getElementById("closeDrawerBtn");
  const themeBtn = document.getElementById("themeBtn");

  menuBtn.addEventListener("click", () => {
    state.drawerOpen = true;
    updateDrawer();
  });

  backdrop.addEventListener("click", () => {
    state.drawerOpen = false;
    updateDrawer();
  });

  closeDrawerBtn.addEventListener("click", () => {
    state.drawerOpen = false;
    updateDrawer();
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
      renderShell();
      renderPage();
    });
  });

  document.querySelectorAll("[data-access]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.access = btn.dataset.access;
      state.drawerOpen = false;
      renderShell();
      renderPage();
    });
  });
}

function updateDrawer(moveFocus = true) {
  const shell = document.querySelector(".app-shell");
  const menuBtn = document.getElementById("menuBtn");
  const sidebar = document.querySelector(".sidebar");
  const isMobile = window.matchMedia("(max-width: 900px)").matches;
  state.drawerOpen = Boolean(state.drawerOpen);
  shell.classList.toggle("is-drawer-open", state.drawerOpen);
  menuBtn.setAttribute("aria-expanded", String(state.drawerOpen));
  sidebar.toggleAttribute("inert", isMobile && !state.drawerOpen);
  sidebar.setAttribute("aria-hidden", String(isMobile && !state.drawerOpen));
  document.getElementById("drawerBackdrop").setAttribute("aria-hidden", String(!state.drawerOpen));
  document.body.style.overflow = state.drawerOpen ? "hidden" : "";
  if (!moveFocus || !isMobile) return;
  if (state.drawerOpen) {
    document.getElementById("closeDrawerBtn").focus();
  } else {
    menuBtn.focus();
  }
}

function renderHome() {
  const counts = getCounts();
  const clientAttention = data.clients
    .map((client) => ({
      ...client,
      totalAttention:
        countAttention([
          ...data.projects.filter((project) => project.clientId === client.id),
          ...(limitedViewEnabled() ? [] : data.finance.filter((invoice) => invoice.clientId === client.id)),
        ]),
    }))
    .sort((a, b) => b.totalAttention - a.totalAttention);

  const rows = [
    ["Projects", counts.projects, "Active projects", counts.projectAttention],
    ["Clients", counts.clients, "Clients with active projects", counts.clientAttention],
    ["Finance", counts.finance, "Open invoices", counts.financeAttention],
    ["Hiring", counts.hiring, "Open roles", counts.hiringAttention],
    ["Sales", counts.sales, "Active leads", counts.salesAttention],
  ];

  const visibleRows = limitedViewEnabled()
    ? rows.filter(([name]) => name === "Projects" || name === "Clients")
    : rows;
  const workQueue = limitedViewEnabled() ? [] : getWorkQueue();
  const totalWaiting = counts.clientWait + counts.usWait;

  return `
    <section class="hero">
      <div>
        <p class="section-label">Dashboard</p>
        <h1>What needs attention today</h1>
        <p>${pageMeta.home.copy}</p>
      </div>
      <div class="pill ${totalWaiting > 0 ? "warn" : "good"}">${totalWaiting} items waiting</div>
    </section>

    <section class="card-grid summary-grid home-summary">
      <article class="card stat-card state-client-card">
        <p class="stat-label">Waiting on client</p>
        <div class="stat-value">${counts.clientWait}</div>
        <p class="stat-note">Open items that need a client response.</p>
      </article>
      <article class="card stat-card state-team-card">
        <p class="stat-label">Waiting on us</p>
        <div class="stat-value">${counts.usWait}</div>
        <p class="stat-note">Open items the team needs to move.</p>
      </article>
      ${limitedViewEnabled() ? "" : `
        <article class="card stat-card state-finance-card">
          <p class="stat-label">Open finance</p>
          <div class="stat-value">${counts.finance}</div>
          <p class="stat-note">Invoices not yet paid.</p>
        </article>
      `}
      <article class="card stat-card state-clients-card">
        <p class="stat-label">Active clients</p>
        <div class="stat-value">${counts.clients}</div>
        <p class="stat-note">Accounts with current work in motion.</p>
      </article>
    </section>

    <section class="section workspace-overview">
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
              <div class="row module-row">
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
                <span class="pill ${attention > 0 ? "warn" : "good"}">${attention > 0 ? "Needs action" : "On track"}</span>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>

    <section class="section client-heat-section">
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
              <div class="row client-row">
                <div>
                  <strong>${client.name}</strong>
                  <small>Client contact: ${client.contact}</small>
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
                <span class="pill attention-pill ${client.totalAttention > 0 ? "" : "is-clear"}">${client.totalAttention} waiting</span>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>

    ${limitedViewEnabled() ? "" : `
      <section class="section work-section">
        <div class="section-head">
          <div>
            <h2 class="section-title">Work in motion</h2>
            <p class="section-copy">Open work across Projects, Finance, Hiring, and Sales, with owners and client or lead context.</p>
          </div>
          <span class="pill">${workQueue.length} open items</span>
        </div>
        <div class="list">
          ${workQueue.map(({ module, title, context, owner, status, due, dueLabel, item }) => `
            <div class="work-row">
              <div class="work-primary">
                <strong>${title}</strong>
                <small>${module} · ${context}</small>
              </div>
              <div class="work-cell" data-label="Owner"><strong>${owner}</strong></div>
              <div class="work-cell" data-label="Status"><strong>${status}</strong></div>
              <div class="work-cell" data-label="${dueLabel || "Due date"}"><strong>${due}</strong></div>
              <span class="pill ${getWaitingTone(item)}">${getWaitingLabel(item)}</span>
            </div>
          `).join("")}
        </div>
      </section>
    `}
  `;
}

function renderClientCall() {
  const client = getCurrentClient();
  const projects = data.projects.filter((p) => p.clientId === client.id);
  const finance = data.finance.filter((f) => f.clientId === client.id);
  const latestProject = [...projects].sort((a, b) => a.due.localeCompare(b.due))[0] || null;
  const latestInvoice = limitedViewEnabled() ? null : finance.find((invoice) => !isDone(invoice)) || null;

  return `
    <section class="hero">
      <div>
        <p class="section-label">Before the client call</p>
        <h1>${client.name}</h1>
        <p>${pageMeta.client.copy}</p>
      </div>
      <div class="pill ${client.waitingOn === "client" ? "wait-client" : "wait-us"}">${client.waitingOn === "client" ? "Waiting on client" : "Waiting on us"}</div>
    </section>

    <article class="card message-card">
      <div>
        <p class="stat-label">Latest client message</p>
        <p class="client-message">${client.lastMessage}</p>
        <p class="stat-note">Received ${formatDateTime(client.lastMessageAt)} · ${client.contact}</p>
      </div>
    </article>

    <section class="card-grid summary-grid client-summary">
      <article class="card stat-card next-call-card">
        <p class="stat-label">Next call</p>
        <div class="stat-value">${formatDateTime(client.nextCall)}</div>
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

    <section class="section project-snapshot">
      <div class="section-head">
        <div>
          <h2 class="section-title">Project snapshot</h2>
          <p class="section-copy">Project owners, statuses, and due dates for this client.</p>
        </div>
        <span class="pill">${projects.length} projects</span>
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
                  <strong>${getProjectDueLabel(project.due)}</strong>
                  <small>Due</small>
                </div>
                <span class="pill ${getWaitingTone(project)}">${getWaitingLabel(project)}</span>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>

    ${limitedViewEnabled() ? "" : `
      <section class="section finance-section">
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
                    <strong>${getProjectDueLabel(invoice.due)}</strong>
                    <small>Due</small>
                  </div>
                  <div>
                    <strong>${invoice.owner || "Unassigned"}</strong>
                    <small>Owner</small>
                  </div>
                  <span class="pill ${getWaitingTone(invoice)}">${getWaitingLabel(invoice)}</span>
                </div>
              `,
            )
            .join("")}
        </div>
      </section>
    `}

    <section class="section next-step-section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Next step</h2>
          <p class="section-copy">The simplest next move before the call.</p>
        </div>
      </div>
      <div class="empty-state">
        <strong>${latestProject ? latestProject.name : "No active project"}</strong>
        <div style="margin-top: 8px">
          ${latestInvoice ? `Check ${latestInvoice.title} (${latestInvoice.status.toLowerCase()}) with ${latestInvoice.owner || "the account owner"}.` : "Confirm the latest blockers and prep the call notes."}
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

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Color tokens</h2>
          <p class="section-copy">Values used by the light theme; dark theme supplies equivalent semantic tokens.</p>
        </div>
      </div>
      <div class="token-grid">
        <div class="token-card"><span class="token-swatch token-bg"></span><strong>Background</strong><small>#f4f6f3</small></div>
        <div class="token-card"><span class="token-swatch token-surface"></span><strong>Surface</strong><small>#ffffff</small></div>
        <div class="token-card"><span class="token-swatch token-text"></span><strong>Text</strong><small>#17251f</small></div>
        <div class="token-card"><span class="token-swatch token-accent"></span><strong>Accent</strong><small>#286351</small></div>
        <div class="token-card"><span class="token-swatch token-good"></span><strong>Success</strong><small>#28765c</small></div>
        <div class="token-card"><span class="token-swatch token-warn"></span><strong>Warning</strong><small>#9e6418</small></div>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Typography and spacing</h2>
          <p class="section-copy">Inter is used for interface text; IBM Plex Mono is reserved for compact data.</p>
        </div>
      </div>
      <div class="type-specimens">
        <div><span class="section-label">Display · 48 px / 800</span><h2 class="specimen-display">What needs attention</h2></div>
        <div><span class="section-label">Body · 14 px / 400</span><p class="specimen-body">Clear context, readable labels, and calm hierarchy for everyday workspace decisions.</p></div>
        <div><span class="section-label">Data · IBM Plex Mono</span><p class="specimen-mono">₹1,20,000 · 18 Dec 2026</p></div>
      </div>
      <div class="spacing-scale" aria-label="Spacing scale">
        <div><span class="spacing-bar spacing-4"></span><small>4 px</small></div>
        <div><span class="spacing-bar spacing-8"></span><small>8 px</small></div>
        <div><span class="spacing-bar spacing-16"></span><small>16 px</small></div>
        <div><span class="spacing-bar spacing-24"></span><small>24 px</small></div>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2 class="section-title">Components</h2>
          <p class="section-copy">Buttons, pills, cards, and rows used across the workspace.</p>
        </div>
      </div>
      <div class="component-samples">
        <button class="theme-btn" type="button">Action button</button>
        <span class="pill good">On track</span>
          <span class="pill wait-client">Waiting on client</span>
          <span class="pill wait-us">Waiting on us</span>
        <span class="pill bad">At risk</span>
        <article class="card sample-card"><strong>Summary card</strong><small>Reusable surface with a subtle border.</small></article>
      </div>
      <div class="row design-row">
        <div><strong>Data row</strong><small>Label and supporting context</small></div>
        <div><strong>Owner</strong><small>Team</small></div>
        <span class="pill">Component</span>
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
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.drawerOpen) {
      state.drawerOpen = false;
      updateDrawer();
      document.getElementById("menuBtn").focus();
    }
  });
  window.addEventListener("resize", () => {
    if (!window.matchMedia("(max-width: 900px)").matches) state.drawerOpen = false;
    updateDrawer(false);
  });
}

init();