const SVG_NS = "http://www.w3.org/2000/svg";

/* -------------------------------------------------------------------------- */
/* Diagrams                                                                   */
/* -------------------------------------------------------------------------- */

const DIAGRAMS = {
  release: {
    ariaLabel: "Diagram of a release, from a push to a live app",
    defaultNode: "worker",
    groups: [{ x: 398, y: 16, w: 466, h: 246, label: "Google Cloud" }],
    edges: [
      { d: "M 136 132 L 172 132", accent: true },
      { d: "M 312 116 L 420 88", label: "image", lx: 356, ly: 88, accent: true },
      { d: "M 312 148 L 420 190", label: "request", lx: 344, ly: 186, accent: true },
      { d: "M 420 226 L 242 226 L 242 172", label: "result", lx: 316, ly: 246, accent: false },
      { d: "M 580 85 L 690 118", label: "code", lx: 650, ly: 90, accent: false },
      { d: "M 580 205 L 690 162", label: "launch", lx: 650, ly: 206, accent: true },
    ],
    nodes: [
      {
        id: "push", x: 16, y: 92, w: 120, h: 80, title: "Your push", sub: "staging",
        path: "The app's repository",
        summary: "Pushing to the staging branch starts a release. Pushing to main only runs the checks.",
        contract: "If you push twice quickly, the newer push wins. An older run can't replace it.",
        boundary: "Anyone who can push to the app's staging branch can release to staging.",
      },
      {
        id: "github", x: 172, y: 92, w: 140, h: 80, title: "GitHub Actions", sub: "test, build",
        path: ".github/workflows/build.yml",
        summary: "Runs the integration tests, builds the container, then asks for a release and waits for the answer.",
        contract: "The job goes green only when the release worker confirms that your version is live and its check passed.",
        boundary: "Your code is tested and built without any access to Google Cloud. A separate job signs in, using a short-lived identity.",
      },
      {
        id: "registry", x: 420, y: 50, w: 160, h: 70, title: "Image storage", sub: "containers",
        path: "Artifact Registry, set up in bootstrap",
        summary: "Stores every container image that has been built.",
        contract: "Releases name an image by its exact fingerprint, so what was tested is what runs.",
        boundary: "Each app's repository can publish only that app's images.",
      },
      {
        id: "worker", x: 420, y: 170, w: 160, h: 70, title: "Release worker", sub: "one per app",
        path: "cloud-run-infrastructure: release",
        summary: "Creates the new version with no traffic, switches traffic once it's ready, then checks it and reports back to GitHub.",
        contract: "It writes down each step before taking it, so a lost connection can't leave a release half finished.",
        boundary: "It's private. It accepts requests from the app's GitHub workflow, its settings secret and approved operators.",
      },
      {
        id: "cloudrun", x: 690, y: 90, w: 154, h: 100, title: "Cloud Run", sub: "your app",
        path: "cloud-run-infrastructure: modules/web-app",
        summary: "Runs the app and starts more copies when traffic grows. With no traffic, it shuts down.",
        contract: "The old version keeps serving until the new one is ready.",
        boundary: "Apps are private unless you open them. A private app only answers Google identities that have been given access.",
      },
    ],
  },

  request: {
    ariaLabel: "Diagram of a request to an app",
    defaultNode: "app",
    groups: [{ x: 212, y: 16, w: 440, h: 246, label: "Google Cloud" }],
    edges: [
      { d: "M 156 132 L 232 132", label: "HTTPS", lx: 184, ly: 118, accent: true },
      { d: "M 392 132 L 470 132", label: "allowed", lx: 431, ly: 118, accent: true },
      { d: "M 632 132 L 704 132", label: "SQL", lx: 678, ly: 118, accent: true },
      { d: "M 551 208 L 551 182", accent: false },
    ],
    nodes: [
      {
        id: "caller", x: 16, y: 92, w: 140, h: 80, title: "Caller", sub: "person or app",
        path: "A browser, a script or another service",
        summary: "Sends a request to the app's address.",
        contract: "Opening a private app in a browser gives a 403, because a browser doesn't send a Google token. App Starter is open on staging.",
        boundary: "Never trusted to say who it is. The next two steps work that out.",
      },
      {
        id: "gate", x: 232, y: 92, w: 160, h: 80, title: "Google's check", sub: "who may enter",
        path: "Cloud Run Invoker role",
        summary: "For a private app, Google checks the caller's identity before the request reaches any of our code.",
        contract: "Being let in here doesn't sign you in to the app. App Starter has its own accounts as well.",
        boundary: "Only identities with the Cloud Run Invoker role on that app get through. An open app lets everyone reach its own sign-in.",
      },
      {
        id: "app", x: 470, y: 82, w: 162, h: 100, title: "The app", sub: "one container",
        path: "app-starter or todo-api: src",
        summary: "Checks the input, does the work and answers. App Starter also signs people in and checks their workspace.",
        contract: "Before accepting requests, it checks its settings and its database. If either is wrong, it stops and the old version keeps serving.",
        boundary: "Runs under its own identity, which can read only its own settings.",
      },
      {
        id: "secret", x: 470, y: 208, w: 162, h: 40, title: "Settings file", sub: "from Secret Manager",
        path: "/secrets/config.json",
        summary: "One JSON file with the app's settings and passwords, kept in Secret Manager and handed to the container.",
        contract: "Each running version is tied to one numbered version of this file.",
        boundary: "The running app can read only its own file. Operators need separate permission to view or change it.",
      },
      {
        id: "postgres", x: 704, y: 92, w: 160, h: 80, title: "Neon Postgres", sub: "the app's data",
        path: "scripts/notes.sql or schema.sql",
        summary: "A hosted Postgres database that also shuts down when idle.",
        contract: "Tables are changed separately, before the code that needs them is released.",
        boundary: "The app uses a limited account that can't change its own tables.",
      },
    ],
  },
};

/* -------------------------------------------------------------------------- */
/* Sign-in options                                                            */
/* -------------------------------------------------------------------------- */

const AUTH_PROVIDERS = {
  "better-auth": {
    title: "Better Auth, inside the app",
    desc: "People sign in with Google, and you can add GitHub, a company's own login and others. There are no passwords to look after.",
    fit: "Most products",
    accounts: "The app's own database",
    needs: "An ID and secret from Google, and a random secret of at least 32 characters for each environment",
    status: "In use on staging and on your laptop",
    config: `"auth": {
  "provider": "better-auth",
  "baseUrl": "https://app.example.com",
  "secret": "A_NEW_RANDOM_SECRET",
  "socialProviders": {
    "google": { "clientId": "...", "clientSecret": "..." }
  }
}`,
  },
  workos: {
    title: "WorkOS",
    desc: "Business customers sign in through their own company's login. With its webhooks set up, access ends when someone leaves the company.",
    fit: "Selling to companies that require single sign-on",
    accounts: "WorkOS",
    needs: "A WorkOS account. Each company login is a paid connection",
    status: "Built in, not in use",
    config: `"auth": {
  "provider": "workos",
  "baseUrl": "https://app.example.com",
  "clientId": "YOUR_CLIENT_ID",
  "apiKey": "YOUR_API_KEY",
  "cookiePassword": "A_NEW_RANDOM_SECRET"
}`,
  },
  iap: {
    title: "Google accounts only",
    desc: "Google checks people before they reach the app, and only accounts you allow get in. The feature is called Identity-Aware Proxy.",
    fit: "Internal tools for your own team",
    accounts: "Your Google Workspace",
    needs: "A custom domain and a load balancer, which costs about $18 a month",
    status: "Built in, not in use",
    config: `"auth": {
  "provider": "iap",
  "audience": "FROM_TERRAFORM_OUTPUT",
  "allowedDomains": ["example.com"]
}`,
  },
  neon: {
    title: "Neon Auth",
    desc: "Neon runs the sign-in service next to your database, so there's less for the app to do.",
    fit: "Apps that don't want to run their own sign-in",
    accounts: "Neon's hosted service",
    needs: "Neon Auth turned on for the database. Check its limits first",
    status: "Built in, not in use",
    config: `"auth": {
  "provider": "neon",
  "baseUrl": "https://YOUR_NEON_AUTH_ADDRESS"
}`,
  },
};

/* -------------------------------------------------------------------------- */
/* Release walkthrough                                                        */
/* -------------------------------------------------------------------------- */

const RELEASE_STAGES = [
  {
    title: "GitHub tests your code",
    desc: "The integration tests run the app against a real, throwaway Postgres. For App Starter they also use a browser and try the database upgrade.",
    note: "You can run the same tests on your laptop first with npm run test:integration.",
    state: [
      ["Where", "GitHub"],
      ["Serving", "The old version"],
      ["If it fails", "Nothing is released"],
    ],
  },
  {
    title: "GitHub builds the container",
    desc: "The build makes one container image and saves it with an exact fingerprint. Every later step uses that fingerprint, so nothing can be swapped along the way.",
    note: "Steps that haven't changed, such as installing packages, are reused from the last build. Your code never has access to Google Cloud here.",
    state: [
      ["Where", "GitHub"],
      ["Serving", "The old version"],
      ["If it fails", "Nothing is released"],
    ],
  },
  {
    title: "GitHub asks for a release",
    desc: "A separate job signs in to Google for a few minutes, publishes the image and sends the release worker a request. Then it waits for the answer.",
    note: "A request older than an hour is refused, and an older push can't replace a newer one.",
    state: [
      ["Where", "GitHub, then the worker"],
      ["Serving", "The old version"],
      ["If it fails", "Nothing is released"],
    ],
  },
  {
    title: "The worker creates the new version",
    desc: "The new version is created next to the old one but gets no traffic. When it starts, the app checks its settings and its database before accepting requests.",
    note: "The settings stay the same during a code release, so you always know which change caused a problem.",
    state: [
      ["Where", "Release worker"],
      ["Serving", "The old version"],
      ["If it fails", "The old version stays, and an alert is raised"],
    ],
  },
  {
    title: "Traffic moves to the new version",
    desc: "Once Cloud Run says the new version is ready, the worker sends it all the traffic and confirms that the switch worked.",
    note: "An idle app may start for the first time only now. If that start fails, the worker points traffic back to the old version.",
    state: [
      ["Where", "Release worker"],
      ["Serving", "Switching to the new version"],
      ["If it won't start", "Traffic goes back to the old version"],
    ],
  },
  {
    title: "The worker checks the live app",
    desc: "It calls one read-only address and makes sure the answer is right and comes from the new version.",
    note: "A failure here doesn't move traffic back. The new version did start, and going back could be the wrong choice, so a person decides.",
    state: [
      ["Where", "Release worker"],
      ["Serving", "The new version"],
      ["If it fails", "The new version stays, and an alert is raised"],
    ],
  },
  {
    title: "GitHub shows the result",
    desc: "The worker saves a result for this exact request, and the waiting job reads it. Promotion verified means your version has all the traffic and passed its check.",
    note: "If no result arrives within ten minutes, the job fails and the outcome is unknown. Check what's live before you try again.",
    state: [
      ["Where", "GitHub job summary"],
      ["Serving", "The new version"],
      ["If it times out", "Check what's live first"],
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function svgEl(tag, attrs = {}, text = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text !== null) el.textContent = text;
  return el;
}

function formatUsd(value) {
  return "$" + value.toFixed(value >= 100 ? 0 : 2);
}

function formatUsdExact(value) {
  return "$" + value.toFixed(2);
}

/* -------------------------------------------------------------------------- */
/* Theme toggle                                                               */
/* -------------------------------------------------------------------------- */

function initTheme() {
  const toggle = document.getElementById("theme-toggle");
  const label = document.getElementById("theme-label");
  const sun = document.getElementById("theme-icon-sun");
  const moon = document.getElementById("theme-icon-moon");
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  function resolvedTheme() {
    const explicit = root.getAttribute("data-theme");
    if (explicit === "dark" || explicit === "light") return explicit;
    return media.matches ? "dark" : "light";
  }

  function syncButton() {
    const current = resolvedTheme();
    const isDark = current === "dark";
    label.textContent = isDark ? "Light" : "Dark";
    toggle.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
    sun.toggleAttribute("hidden", !isDark);
    moon.toggleAttribute("hidden", isDark);
  }

  toggle.addEventListener("click", () => {
    const next = resolvedTheme() === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try {
      localStorage.setItem("crk-theme", next);
    } catch {}
    syncButton();
  });

  media.addEventListener("change", () => {
    if (!root.getAttribute("data-theme")) syncButton();
  });

  syncButton();
}

/* -------------------------------------------------------------------------- */
/* Mobile navigation drawer                                                   */
/* -------------------------------------------------------------------------- */

function initMobileDrawer() {
  const menuBtn = document.getElementById("menu-toggle");
  const sidebar = document.getElementById("sidebar-nav");
  const backdrop = document.getElementById("drawer-backdrop");

  function setOpen(open) {
    sidebar.classList.toggle("is-open", open);
    backdrop.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
  }

  menuBtn.addEventListener("click", () => {
    setOpen(!sidebar.classList.contains("is-open"));
  });

  backdrop.addEventListener("click", () => setOpen(false));

  sidebar.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && sidebar.classList.contains("is-open")) {
      setOpen(false);
      menuBtn.focus();
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Diagrams                                                                   */
/* -------------------------------------------------------------------------- */

function initDiagrams() {
  const svg = document.getElementById("arch-svg");
  const rootGroup = document.getElementById("arch-svg-content");
  const tabs = Array.from(document.querySelectorAll("[data-diagram]"));

  const detailTitle = document.getElementById("detail-title");
  const detailPath = document.getElementById("detail-path");
  const detailSummary = document.getElementById("detail-summary");
  const detailContract = document.getElementById("detail-contract");
  const detailBoundary = document.getElementById("detail-boundary");

  let activeDiagramKey = "release";
  let activeNodeId = DIAGRAMS.release.defaultNode;

  function renderDetail(node) {
    detailTitle.textContent = node.title;
    detailPath.textContent = node.path;
    detailSummary.textContent = node.summary;
    detailContract.textContent = node.contract;
    detailBoundary.textContent = node.boundary;
  }

  function selectNode(nodeId) {
    const diagram = DIAGRAMS[activeDiagramKey];
    const node = diagram.nodes.find(n => n.id === nodeId) || diagram.nodes[0];
    activeNodeId = node.id;

    rootGroup.querySelectorAll(".arch-node").forEach(el => {
      const selected = el.getAttribute("data-node-id") === activeNodeId;
      el.classList.toggle("is-selected", selected);
      el.setAttribute("aria-pressed", String(selected));
    });

    renderDetail(node);
  }

  function renderDiagram(key) {
    activeDiagramKey = key;
    const diagram = DIAGRAMS[key];
    svg.setAttribute("aria-label", diagram.ariaLabel);
    rootGroup.replaceChildren();

    for (const grp of diagram.groups) {
      rootGroup.appendChild(
        svgEl("rect", {
          x: grp.x,
          y: grp.y,
          width: grp.w,
          height: grp.h,
          rx: 10,
          class: "arch-group-box",
        })
      );
      rootGroup.appendChild(
        svgEl("text", { x: grp.x + 12, y: grp.y + 20, class: "arch-group-label" }, grp.label)
      );
    }

    for (const edge of diagram.edges) {
      rootGroup.appendChild(
        svgEl("path", {
          d: edge.d,
          class: edge.accent ? "arch-edge-accent" : "arch-edge",
          "marker-end": edge.accent ? "url(#arrow-accent)" : "url(#arrow-muted)",
        })
      );
      if (edge.label) {
        rootGroup.appendChild(
          svgEl(
            "text",
            { x: edge.lx, y: edge.ly, "text-anchor": "middle", class: "arch-edge-label" },
            edge.label
          )
        );
      }
    }

    for (const node of diagram.nodes) {
      const g = svgEl("g", {
        class: "arch-node",
        tabindex: "0",
        role: "button",
        "data-node-id": node.id,
        "aria-label": `${node.title}: ${node.sub}`,
      });

      g.appendChild(
        svgEl("rect", {
          x: node.x,
          y: node.y,
          width: node.w,
          height: node.h,
          rx: 8,
          class: "arch-node-rect",
        })
      );

      const cx = node.x + node.w / 2;
      if (node.h <= 46) {
        g.appendChild(
          svgEl(
            "text",
            { x: cx, y: node.y + 26, "text-anchor": "middle", class: "arch-node-title" },
            node.title
          )
        );
      } else {
        const cy = node.y + node.h / 2;
        g.appendChild(
          svgEl(
            "text",
            { x: cx, y: cy - 6, "text-anchor": "middle", class: "arch-node-title" },
            node.title
          )
        );
        g.appendChild(
          svgEl(
            "text",
            { x: cx, y: cy + 16, "text-anchor": "middle", class: "arch-node-sub" },
            node.sub
          )
        );
      }

      g.addEventListener("click", () => selectNode(node.id));
      g.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectNode(node.id);
        }
      });

      rootGroup.appendChild(g);
    }

    selectNode(diagram.defaultNode);
  }

  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const key = tab.getAttribute("data-diagram");
      tabs.forEach(t => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderDiagram(key);
    });
  });

  renderDiagram("release");
}

/* -------------------------------------------------------------------------- */
/* Sign-in options                                                            */
/* -------------------------------------------------------------------------- */

function initAuthExplorer() {
  const tabs = Array.from(document.querySelectorAll("[data-auth]"));
  const titleEl = document.getElementById("auth-title");
  const descEl = document.getElementById("auth-desc");
  const fitEl = document.getElementById("auth-fit");
  const accountsEl = document.getElementById("auth-accounts");
  const needsEl = document.getElementById("auth-needs");
  const statusEl = document.getElementById("auth-status");
  const codeEl = document.getElementById("auth-config-code");

  function renderAuth(providerKey) {
    const info = AUTH_PROVIDERS[providerKey];
    if (!info) return;
    titleEl.textContent = info.title;
    descEl.textContent = info.desc;
    fitEl.textContent = info.fit;
    accountsEl.textContent = info.accounts;
    needsEl.textContent = info.needs;
    statusEl.textContent = info.status;
    codeEl.textContent = info.config;
  }

  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const key = tab.getAttribute("data-auth");
      tabs.forEach(t => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderAuth(key);
    });
  });

  renderAuth("better-auth");
}

/* -------------------------------------------------------------------------- */
/* Release walkthrough                                                        */
/* -------------------------------------------------------------------------- */

function initReleaseStepper() {
  const tabs = Array.from(document.querySelectorAll("[data-stage]"));
  const prevBtn = document.getElementById("release-prev");
  const nextBtn = document.getElementById("release-next");
  const progress = document.getElementById("release-progress");
  const titleEl = document.getElementById("release-title");
  const descEl = document.getElementById("release-desc");
  const noteEl = document.getElementById("release-note");
  const stateList = document.getElementById("release-state-list");

  let index = 0;

  function renderStage(nextIndex) {
    index = Math.max(0, Math.min(RELEASE_STAGES.length - 1, nextIndex));
    const stage = RELEASE_STAGES[index];

    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    progress.replaceChildren();
    for (let i = 0; i < RELEASE_STAGES.length; i++) {
      const bar = document.createElement("div");
      bar.className = "release-step-bar";
      if (i < index) bar.classList.add("is-done");
      if (i === index) bar.classList.add("is-current");
      progress.appendChild(bar);
    }

    titleEl.textContent = stage.title;
    descEl.textContent = stage.desc;
    noteEl.textContent = stage.note;

    stateList.replaceChildren();
    for (const [label, value] of stage.state) {
      const row = document.createElement("div");
      row.className = "release-state-row";
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      row.append(dt, dd);
      stateList.appendChild(row);
    }

    prevBtn.disabled = index === 0;
    nextBtn.disabled = index === RELEASE_STAGES.length - 1;
  }

  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      renderStage(Number(tab.getAttribute("data-stage")));
    });
  });

  prevBtn.addEventListener("click", () => renderStage(index - 1));
  nextBtn.addEventListener("click", () => renderStage(index + 1));

  renderStage(0);
}

/* -------------------------------------------------------------------------- */
/* Interactive Monthly Cost Estimator                                         */
/* -------------------------------------------------------------------------- */

function initCostEstimator() {
  const appsInput = document.getElementById("cost-apps");
  const appsValue = document.getElementById("cost-apps-value");
  const lbCheckbox = document.getElementById("cost-lb");
  const trafficTabs = Array.from(document.querySelectorAll("[data-traffic]"));
  const authTabs = Array.from(document.querySelectorAll("[data-cost-auth]"));

  const barCloudRun = document.getElementById("bar-cloudrun");
  const barRailway = document.getElementById("bar-railway");
  const barRender = document.getElementById("bar-render");

  const totalCloudRun = document.getElementById("total-cloudrun");
  const perAppCloudRun = document.getElementById("perapp-cloudrun");
  const totalRailway = document.getElementById("total-railway");
  const perAppRailway = document.getElementById("perapp-railway");
  const totalRender = document.getElementById("total-render");
  const perAppRender = document.getElementById("perapp-render");

  const bdNeon = document.getElementById("bd-neon");
  const bdGcp = document.getElementById("bd-gcp");
  const bdLb = document.getElementById("bd-lb");
  const bdAuth = document.getElementById("bd-auth");

  let trafficMode = "scale-to-zero";
  let authMode = "included";

  function compute() {
    const apps = Number(appsInput.value);
    const useLb = lbCheckbox.checked;
    appsValue.textContent = apps === 1 ? "1 app" : `${apps} apps`;

    // Neon Launch: 0.25 CU * (120h prod + 30h staging) when scale-to-zero,
    // or 0.25 CU * (730h prod + 30h staging) when always-on, plus 2 GB storage per app.
    const activeHoursPerApp = trafficMode === "scale-to-zero" ? 150 : 760;
    const neonCost = apps * (activeHoursPerApp * 0.25 * 0.106 + 2 * 0.35);

    // Cloud Run + Artifact Registry + Secret Manager + US internet egress
    const requestsPerApp = 100000;
    const vcpuSec = Math.max(0, apps * requestsPerApp * 0.2 - 180000);
    const gibSec = Math.max(0, apps * requestsPerApp * 0.2 * 0.5 - 360000);
    const reqOver = Math.max(0, apps * requestsPerApp - 2000000);
    const requestCompute = vcpuSec * 0.000024 + gibSec * 0.0000025 + (reqOver / 1e6) * 0.4;
    // Always-on adds 1 idle-warmed prod instance per app (1 vCPU, 512 MiB idle billing ~ $9.60/app/mo)
    const alwaysOnCompute = trafficMode === "always-on" ? apps * 9.6 : 0;
    const egress = Math.max(0, apps * 6 - 1) * 0.12;
    const registry = Math.max(0, apps * 1 - 0.5) * 0.1;
    const secrets = Math.max(0, apps * 6 - 6) * 0.06;
    const gcpBase = requestCompute + alwaysOnCompute + egress + registry + secrets;

    // Optional GCP Global External HTTPS LB + Cloud IAP ($18/mo base forwarding rule; IAP itself is $0)
    const lbCost = useLb ? 18 : 0;

    // Auth provider add-on (shared across fleet for planning)
    const authCost = authMode === "workos-sso" ? 125 : 0;

    const cloudRunTotal = neonCost + gcpBase + lbCost + authCost;

    // Railway Pro approximate range: $20/mo Pro seat + per-app staging/prod container + Postgres usage
    const railwayPerApp = trafficMode === "scale-to-zero" ? 14 : 28;
    const railwayTotal = 20 + apps * railwayPerApp + authCost;

    // Render Pro approximate range: $19/mo Pro seat + web services (Starter $7 vs Standard $25) + Postgres ($7)
    const renderPerApp = trafficMode === "scale-to-zero" ? 21 : 46;
    const renderTotal = 19 + apps * renderPerApp + authCost;

    const maxTotal = Math.max(cloudRunTotal, railwayTotal, renderTotal, 1);

    totalCloudRun.textContent = formatUsd(cloudRunTotal);
    perAppCloudRun.textContent = `${formatUsd(cloudRunTotal / apps)} / app`;
    totalRailway.textContent = formatUsd(railwayTotal);
    perAppRailway.textContent = `${formatUsd(railwayTotal / apps)} / app`;
    totalRender.textContent = formatUsd(renderTotal);
    perAppRender.textContent = `${formatUsd(renderTotal / apps)} / app`;

    barCloudRun.style.width = `${Math.max(6, Math.round((cloudRunTotal / maxTotal) * 100))}%`;
    barRailway.style.width = `${Math.max(6, Math.round((railwayTotal / maxTotal) * 100))}%`;
    barRender.style.width = `${Math.max(6, Math.round((renderTotal / maxTotal) * 100))}%`;

    bdNeon.textContent = formatUsdExact(neonCost);
    bdGcp.textContent = formatUsdExact(gcpBase);
    bdLb.textContent = formatUsdExact(lbCost);
    bdAuth.textContent = authMode === "workos-free"
      ? "$0.00 up to 1M users"
      : formatUsdExact(authCost);
  }

  appsInput.addEventListener("input", compute);
  lbCheckbox.addEventListener("change", compute);

  trafficTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      trafficMode = tab.getAttribute("data-traffic");
      trafficTabs.forEach(t => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      compute();
    });
  });

  authTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      authMode = tab.getAttribute("data-cost-auth");
      authTabs.forEach(t => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      compute();
    });
  });

  compute();
}

/* -------------------------------------------------------------------------- */
/* Client-side instant search + keyboard shortcuts                            */
/* -------------------------------------------------------------------------- */

function initSearch() {
  const input = document.getElementById("docs-search");
  const searchBox = document.getElementById("search-box");
  const clearBtn = document.getElementById("search-clear");
  const statusBar = document.getElementById("search-status");
  const statusText = document.getElementById("search-status-text");
  const resetBtn = document.getElementById("search-reset-btn");
  const emptyBox = document.getElementById("empty-search");
  const emptyResetBtn = document.getElementById("empty-reset-btn");
  const sections = Array.from(document.querySelectorAll(".doc-section"));

  function applyFilter() {
    const raw = input.value.trim();
    const query = raw.toLowerCase();
    searchBox.classList.toggle("has-query", query.length > 0);

    if (!query) {
      sections.forEach(sec => sec.classList.remove("is-hidden"));
      statusBar.classList.remove("is-visible");
      emptyBox.classList.remove("is-visible");
      return;
    }

    const terms = query.split(/\s+/).filter(Boolean);
    let visibleCount = 0;

    for (const sec of sections) {
      const corpus = (
        (sec.getAttribute("data-search-terms") || "") +
        " " +
        (sec.textContent || "")
      ).toLowerCase();
      const matched = terms.every(term => corpus.includes(term));
      sec.classList.toggle("is-hidden", !matched);
      if (matched) visibleCount++;
    }

    statusText.textContent = `Showing ${visibleCount} of ${sections.length} sections for "${raw}"`;
    statusBar.classList.toggle("is-visible", visibleCount > 0);
    emptyBox.classList.toggle("is-visible", visibleCount === 0);
  }

  function clearSearch() {
    input.value = "";
    applyFilter();
  }

  input.addEventListener("input", applyFilter);
  clearBtn.addEventListener("click", () => {
    clearSearch();
    input.focus();
  });
  resetBtn.addEventListener("click", clearSearch);
  emptyResetBtn.addEventListener("click", clearSearch);

  document.addEventListener("keydown", e => {
    const active = document.activeElement;
    const typing = active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);

    if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      input.focus();
      input.select();
    } else if (e.key === "Escape" && (active === input || input.value.length > 0)) {
      clearSearch();
      if (active === input) input.blur();
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Active chapter tracking via IntersectionObserver                           */
/* -------------------------------------------------------------------------- */

function initScrollSpy() {
  const sections = Array.from(document.querySelectorAll(".doc-section"));
  const navLinks = Array.from(document.querySelectorAll("[data-nav-target]"));
  const tocLinks = Array.from(document.querySelectorAll("[data-toc-target]"));

  function setActive(id) {
    navLinks.forEach(link => {
      const active = link.getAttribute("data-nav-target") === id;
      link.classList.toggle("is-active", active);
      if (active) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    tocLinks.forEach(link => {
      link.classList.toggle("is-active", link.getAttribute("data-toc-target") === id);
    });
  }

  const visible = new Map();
  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible.set(entry.target.id, entry.boundingClientRect.top);
        } else {
          visible.delete(entry.target.id);
        }
      }
      if (visible.size > 0) {
        let bestId = null;
        let bestTop = Infinity;
        for (const [id, top] of visible.entries()) {
          const score = Math.abs(top - 90);
          if (score < bestTop) {
            bestTop = score;
            bestId = id;
          }
        }
        if (bestId) setActive(bestId);
      }
    },
    { rootMargin: "-70px 0px -60% 0px", threshold: [0, 0.25, 0.5] }
  );

  sections.forEach(sec => observer.observe(sec));
}

/* -------------------------------------------------------------------------- */
/* Copy-to-clipboard buttons                                                  */
/* -------------------------------------------------------------------------- */

function initCopyButtons() {
  document.querySelectorAll(".copy-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy-target");
      const codeEl = document.getElementById(targetId);
      if (!codeEl) return;
      const text = codeEl.textContent || "";

      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied";
        btn.classList.add("is-copied");
        setTimeout(() => {
          btn.textContent = "Copy";
          btn.classList.remove("is-copied");
        }, 1600);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(codeEl);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        btn.textContent = "Selected";
        setTimeout(() => {
          btn.textContent = "Copy";
        }, 1600);
      }
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Boot                                                                       */
/* -------------------------------------------------------------------------- */

initTheme();
initMobileDrawer();
initDiagrams();
initAuthExplorer();
initReleaseStepper();
initCostEstimator();
initSearch();
initScrollSpy();
initCopyButtons();
