const SVG_NS = "http://www.w3.org/2000/svg";

/* -------------------------------------------------------------------------- */
/* Architecture diagrams data                                                 */
/* -------------------------------------------------------------------------- */

const DIAGRAMS = {
  request: {
    ariaLabel: "App request path architecture diagram",
    defaultNode: "cloudrun",
    groups: [
      { x: 222, y: 16, w: 432, h: 246, label: "Google Cloud Project (staging or production)" },
    ],
    edges: [
      { d: "M 172 132 L 242 132", label: "HTTPS", lx: 207, ly: 118, accent: true },
      { d: "M 404 132 L 474 132", label: "JWT", lx: 439, ly: 118, accent: true },
      { d: "M 636 132 L 704 132", label: "TLS SQL", lx: 670, ly: 118, accent: true },
      { d: "M 555 182 L 555 208", label: "Mount", lx: 588, ly: 200, accent: false },
    ],
    nodes: [
      {
        id: "browser",
        x: 16,
        y: 92,
        w: 156,
        h: 80,
        title: "Browser SPA",
        sub: "React + tRPC",
        path: "app-template/web/ & src/client.ts",
        summary: "Serves static Vite assets and sends same-origin tRPC calls plus optional X-Organization-Id headers to the Hono server.",
        contract: "Reads GET /api/runtime to discover active auth provider and feature flags without baking secrets into client bundles.",
        boundary: "Untrusted browser context; never trusted for user IDs, tenant roles, or unsigned headers.",
      },
      {
        id: "ingress",
        x: 242,
        y: 92,
        w: 162,
        h: 80,
        title: "Ingress / IAP",
        sub: "ingress-iap",
        path: "infrastructure/modules/ingress-iap/main.tf",
        summary: "Optional External HTTPS Load Balancer with global static IP, Google-managed TLS certificate, and zero-secret Cloud IAP.",
        contract: "Forwards requests over a serverless NEG to Cloud Run and attaches a signed ES256 X-Goog-IAP-JWT-Assertion when IAP is enabled.",
        boundary: "Sets Cloud Run ingress to INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER and grants roles/run.invoker only to the IAP service agent.",
      },
      {
        id: "cloudrun",
        x: 474,
        y: 82,
        w: 162,
        h: 100,
        title: "Cloud Run App",
        sub: "Hono + Auth",
        path: "app-template/src/app.ts, src/auth.ts, src/tenant.ts",
        summary: "Validates mounted config via Zod, enforces centralized CSRF checks on cookie providers, verifies auth tokens, and resolves active workspace memberships.",
        contract: "Exposes /healthz, /api/runtime, /api/auth/*, /api/webhooks/workos, and /trpc/* with private, no-store cache headers.",
        boundary: "Runs as least-privilege <app>-runtime SA; rejects cross-origin unsafe requests and unauthorized X-Organization-Id headers with 403.",
      },
      {
        id: "secret",
        x: 474,
        y: 208,
        w: 162,
        h: 40,
        title: "Secret Manager",
        sub: "/secrets/config.json",
        path: "app-template/src/config.ts",
        summary: "Mounts one immutable numeric Secret Manager version per revision as /secrets/config.json.",
        contract: "Startup fails closed with CONFIG_VALIDATION_FAILED (no secret values logged) if schema or EXPECTED_ENVIRONMENT mismatches.",
        boundary: "Only the per-environment <app>-runtime service account holds roles/secretmanager.secretAccessor.",
      },
      {
        id: "postgres",
        x: 704,
        y: 92,
        w: 160,
        h: 80,
        title: "Neon Postgres",
        sub: "app_* tables",
        path: "app-template/scripts/notes.sql",
        summary: "Authoritative transactional store holding app_users, app_identities, app_organizations, app_memberships, revocation tables, and tenant-scoped notes.",
        contract: "Advisory locks serialize (issuer, subject) provisioning and webhook revocations inside one ACID transaction.",
        boundary: "Runtime queries run as a least-privilege role reconciled by db:migrate --apply --reconcile-grants.",
      },
    ],
  },

  release: {
    ariaLabel: "Immutable release engine architecture diagram",
    defaultNode: "worker",
    groups: [
      { x: 228, y: 16, w: 636, h: 246, label: "Private Release Control Plane (per environment)" },
    ],
    edges: [
      { d: "M 172 90 L 248 90", label: "WIF", lx: 210, ly: 76, accent: true },
      { d: "M 408 90 L 478 90", label: "Pub/Sub", lx: 443, ly: 76, accent: true },
      { d: "M 408 202 L 478 120", label: "Events", lx: 432, ly: 152, accent: false },
      { d: "M 638 90 L 708 90", label: "Pin", lx: 673, ly: 76, accent: true },
      { d: "M 558 136 L 558 176", label: "CAS", lx: 582, ly: 160, accent: true },
    ],
    nodes: [
      {
        id: "github",
        x: 16,
        y: 50,
        w: 156,
        h: 80,
        title: "GitHub Actions",
        sub: "staging / main",
        path: "infrastructure/.github/workflows/README.md",
        summary: "Builds container images on staging push and verifies branch freshness before publishing a digest request. Main dispatches require an authorized operator.",
        contract: "Resolves pushed tags to an immutable sha256 digest and publishes through authenticated Pub/Sub with a one-hour freshness window.",
        boundary: "Uses short-lived Workload Identity Federation scoped strictly to owner ID, repo ID, branch, and environment.",
      },
      {
        id: "registry",
        x: 248,
        y: 50,
        w: 160,
        h: 80,
        title: "Artifact Registry",
        sub: "sha256 digest",
        path: "infrastructure/bootstrap/README.md",
        summary: "Stores immutable container images in the shared project repository. Production promotes the verified staging digest with zero rebuild.",
        contract: "Cloud Run revisions always reference <region>-docker.pkg.dev/<shared>/<app>/<app>@sha256:<digest>.",
        boundary: "Only staging WIF can push to an app repository; target Cloud Run service agents receive read-only roles/artifactregistry.reader.",
      },
      {
        id: "secnotify",
        x: 248,
        y: 170,
        w: 160,
        h: 72,
        title: "Secret Events",
        sub: "-config / -restore",
        path: "infrastructure/modules/release-events/README.md",
        summary: "Secret Manager version additions publish to -config; authorized operators publish rollbacks or scaling updates to -restore.",
        contract: "Wrapped Pub/Sub push subscriptions authenticate to the private worker with OIDC tokens and retain dead letters for 7 days.",
        boundary: "Only the Pub/Sub push service account holds roles/run.invoker on the private release worker.",
      },
      {
        id: "worker",
        x: 478,
        y: 46,
        w: 160,
        h: 90,
        title: "Release Worker",
        sub: "engine.mjs",
        path: "infrastructure/release/engine.mjs",
        summary: "Executes anchor -> deploy -> promote (or revert) transitions, verifies staging proofs on main, and tracks the last 250 healthy (digest, version) pairs.",
        contract: "Persists intent before mutating Cloud Run and explicitly restores desired traffic to previous if deferred startup fails.",
        boundary: "Private Cloud Run service with no public invoker; ignores stale runs and mismatched expectedRevision restores.",
      },
      {
        id: "journal",
        x: 478,
        y: 176,
        w: 160,
        h: 66,
        title: "GCS CAS Journal",
        sub: "state.json",
        path: "infrastructure/release/store.mjs",
        summary: "Single compare-and-swap object storing active pins, lease owner, pending phase, history, and staging promotion proof.",
        contract: "Every write checks GCS generation preconditions so concurrent deliveries cannot corrupt rollout state.",
        boundary: "Scoped per app and environment; deleting the journal is prohibited because serving drift halts automation safely.",
      },
      {
        id: "targetrun",
        x: 708,
        y: 46,
        w: 140,
        h: 90,
        title: "Cloud Run",
        sub: "100% pinned",
        path: "infrastructure/modules/web-app/service.tf",
        summary: "Creates a zero-traffic candidate revision (<app>-r-<id>), then shifts 100% of traffic by name once it reports Ready. At zero minimum instances, the first container may start only at promotion.",
        contract: "Before listening, the app validates config with Zod and checks SELECT access to its required Postgres tables; normal /healthz skips DB queries.",
        boundary: "Terraform sets ignore_changes = [template, traffic] so infrastructure plans never overwrite live releases.",
      },
    ],
  },

  analytics: {
    ariaLabel: "Home analytics architecture diagram",
    defaultNode: "snapshot",
    groups: [
      { x: 16, y: 16, w: 368, h: 246, label: "Cloud Transactional Path" },
      { x: 452, y: 16, w: 412, h: 246, label: "Home Analytics Host (outage-tolerant)" },
    ],
    edges: [
      { d: "M 164 132 L 214 132", label: "OLTP", lx: 189, ly: 118, accent: true },
      { d: "M 366 106 L 470 106", label: "TLS pull", lx: 418, ly: 93, accent: true },
      { d: "M 470 158 L 366 158", label: "Cache", lx: 418, ly: 177, accent: false },
      { d: "M 632 132 L 690 132", label: "Load", lx: 661, ly: 118, accent: true },
      { d: "M 768 176 L 768 202", label: "Admin", lx: 804, ly: 194, accent: false },
    ],
    nodes: [
      {
        id: "cloudapp",
        x: 32,
        y: 92,
        w: 132,
        h: 80,
        title: "Cloud Run App",
        sub: "Reads cache",
        path: "app-template/src/report.ts",
        summary: "Serves operational writes and reads the latest published report generation directly from Postgres so a home outage never blocks users.",
        contract: "Displays report cutoff age when stale and returns unavailable cleanly when no report has been published yet.",
        boundary: "Optional live query path has a hard 3,000 ms timeout and Cloudflare Access service credentials kept server-side.",
      },
      {
        id: "neonoltp",
        x: 214,
        y: 86,
        w: 152,
        h: 92,
        title: "Neon Postgres",
        sub: "OLTP + Cache",
        path: "analytics-infrastructure/README.md",
        summary: "Owns all transactional data and the last good published aggregate report table per tenant and period.",
        contract: "Rejects older report generations atomically and excludes neon_auth, tokens, and private agent memory from analytics reads.",
        boundary: "Separate least-privilege read credentials and aggregate-publish credentials enforce tenant and schema isolation.",
      },
      {
        id: "snapshot",
        x: 470,
        y: 86,
        w: 162,
        h: 92,
        title: "Snapshot Worker",
        sub: "Daily / PeerDB",
        path: "analytics-infrastructure/demo/drill.sh",
        summary: "Pulls approved columns daily over TLS (allowing Neon to scale to zero) or streams continuous CDC via PeerDB when lower latency is needed.",
        contract: "Streams a consistent snapshot into a staging table, validates counts and totals, then publishes one generation back to Postgres.",
        boundary: "Home host failure only affects report freshness; cloud monitoring alerts after 48 hours without a fresh publication.",
      },
      {
        id: "clickhouse",
        x: 690,
        y: 92,
        w: 156,
        h: 84,
        title: "ClickHouse",
        sub: "Per-app DB",
        path: "analytics-infrastructure/operations.md",
        summary: "Runs analytical aggregations on existing home hardware using isolated databases and memory quotas per app and environment.",
        contract: "Verified locally via analytics-infrastructure/demo/drill.sh with real Postgres and ClickHouse containers.",
        boundary: "No direct public database port; off-site encrypted backups protect analytical state.",
      },
      {
        id: "tailscale",
        x: 690,
        y: 202,
        w: 156,
        h: 42,
        title: "Tailscale",
        sub: "Operator only",
        path: "analytics-infrastructure/operations.md",
        summary: "Tailscale restricts admin and dashboard access to approved operator devices; optional Cloudflare Tunnel exposes narrow read endpoints.",
        contract: "Application-level tenant authorization still applies even when traffic arrives through Cloudflare Access.",
        boundary: "Zero inbound port forwards required on the home network.",
      },
    ],
  },
};

/* -------------------------------------------------------------------------- */
/* Pluggable Auth Explorer Data                                               */
/* -------------------------------------------------------------------------- */

const AUTH_PROVIDERS = {
  "better-auth": {
    title: "Self-hosted Better Auth (MIT) on Cloud Run",
    desc: "Default choice for B2B SaaS and multi-tenant apps requiring built-in organizations, optional TOTP MFA, and custom OIDC identity providers with identical local and cloud runtimes.",
    fit: "B2B SaaS, workspaces, MFA, custom OIDC IdPs",
    boundary: "Same-origin HTTP-only session cookie protected by centralized Origin and Sec-Fetch-Site CSRF checks.",
    revocation: "Backed directly by Postgres session and organization tables; supports up to 10 OIDC discovery providers.",
    files: "app-template/src/auth.ts, app-template/src/config.ts",
    label: "/secrets/config.json (better-auth)",
    config: `{
  "environment": "production",
  "databaseUrl": "postgresql://app@db.example.invalid/app?sslmode=verify-full",
  "features": { "enableBilling": true },
  "auth": {
    "provider": "better-auth",
    "baseUrl": "https://app.example.com",
    "secret": "REPLACE_WITH_PRIVATE_VALUE_AT_DEPLOYMENT",
    "trustedOrigins": ["https://app.example.com"],
    "mfa": true,
    "oidcProviders": [
      {
        "providerId": "okta-acme",
        "name": "Acme SSO",
        "discoveryUrl": "https://acme.okta.com/.well-known/openid-configuration",
        "clientId": "0oa-example-client-id",
        "clientSecret": "REPLACE_WITH_PRIVATE_VALUE_AT_DEPLOYMENT"
      }
    ]
  }
}`,
  },
  iap: {
    title: "Google Cloud IAP signed JWT verification",
    desc: "Zero-secret authentication for internal tools deployed behind modules/ingress-iap. Verifies only the ES256 X-Goog-IAP-JWT-Assertion header against Google public JWKS and never trusts unsigned user headers.",
    fit: "Internal tools, admin consoles, Google Workspace teams",
    boundary: "No app session cookies (usesCookies: false). Cloud Run restricts ingress to INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER.",
    revocation: "Controlled immediately at Google Cloud IAM (roles/iap.httpsResourceAccessor) plus optional allowedDomains filter.",
    files: "app-template/src/auth.ts (iapIdentity), infrastructure/modules/ingress-iap/main.tf",
    label: "/secrets/config.json (iap)",
    config: `{
  "environment": "production",
  "databaseUrl": "postgresql://app@db.example.invalid/app?sslmode=verify-full",
  "features": { "enableBilling": false },
  "auth": {
    "provider": "iap",
    "audience": "/projects/123456789012/global/backendServices/9876543210987654321",
    "allowedDomains": ["example.com"]
  }
}`,
  },
  workos: {
    title: "WorkOS AuthKit, JWE cookies, and User Management webhooks",
    desc: "Enterprise SSO and organization federation using encrypted __Host-workos_session (A256GCM JWE, 8-hour ceiling) and __Host-workos_state cookies, mandatory sid claim checks, and HMAC-SHA256 webhooks.",
    fit: "Enterprise SAML/OIDC SSO, shared identity across multiple apps",
    boundary: "__Host- encrypted cookies bound to baseUrl origin with Origin + Sec-Fetch-Site CSRF guard and 5-minute webhook replay tolerance.",
    revocation: "Handles user.deleted, session.revoked, and organization_membership.* webhooks into app_revocations and app_revoked_sessions; rejects dsync.user.* with 422.",
    files: "app-template/src/auth.ts (sealWorkosSession, verifyWorkosWebhookSignature), src/tenant.ts",
    label: "/secrets/config.json (workos)",
    config: `{
  "environment": "production",
  "databaseUrl": "postgresql://app@db.example.invalid/app?sslmode=verify-full",
  "features": { "enableBilling": true },
  "auth": {
    "provider": "workos",
    "baseUrl": "https://app.example.com",
    "clientId": "client_01JEXAMPLEWORKOSID",
    "apiKey": "REPLACE_WITH_PRIVATE_VALUE_AT_DEPLOYMENT",
    "cookiePassword": "REPLACE_WITH_PRIVATE_VALUE_AT_DEPLOYMENT",
    "webhookSecret": "REPLACE_WITH_PRIVATE_VALUE_AT_DEPLOYMENT",
    "trustedOrigins": ["https://app.example.com"]
  }
}`,
  },
  neon: {
    title: "Neon Managed Better Auth (Bearer JWT)",
    desc: "Hosted Better Auth attached to your Neon branch. The client sends a short-lived signed Bearer JWT that Cloud Run verifies via the branch /.well-known/jwks.json endpoint, issuer, audience, sub, and exp.",
    fit: "Standalone apps wanting zero hosted auth maintenance up to 1M MAU on Launch",
    boundary: "Stateless Authorization: Bearer token verified per request; no app-managed session cookies required on the API.",
    revocation: "Short-lived JWT expiration paired with Neon branch auth revocation and app_revocations checks on (issuer, subject).",
    files: "app-template/src/auth.ts (managedIdentity), infrastructure/docs/auth.md",
    label: "/secrets/config.json (neon)",
    config: `{
  "environment": "staging",
  "databaseUrl": "postgresql://app@db.example.invalid/app?sslmode=verify-full",
  "features": { "enableBilling": false },
  "auth": {
    "provider": "neon",
    "baseUrl": "https://auth.example.invalid/neondb/auth"
  }
}`,
  },
};

/* -------------------------------------------------------------------------- */
/* Release Engine Interactive Step-Through Data                               */
/* -------------------------------------------------------------------------- */

const RELEASE_STAGES = [
  {
    title: "Protected staging push triggers CI",
    desc: "A merge or push to the protected staging branch invokes the reusable build workflow. CI checks branch head freshness at enqueue time so older runs cannot overtake newer commits.",
    note: "Branch protection and pinned commit SHAs on reusable workflow_ref prevent unauthorized callers from building staging images.",
    state: [
      ["Trigger", "git push origin staging"],
      ["Journal phase", "idle (serving previous)"],
      ["Traffic pin", "100% -> previous revision"],
      ["Safety gate", "Branch head freshness check"],
    ],
  },
  {
    title: "Keyless GitHub Workload Identity Federation",
    desc: "GitHub Actions exchanges a short-lived OIDC token for Google Cloud credentials bound to the exact numeric repository ID, branch, and environment. Zero long-lived JSON keys exist in GitHub secrets.",
    note: "Staging WIF identity can only write to its own app image repository and publish to its own staging -image Pub/Sub topic.",
    state: [
      ["Auth mechanism", "GCP WIF OIDC token"],
      ["Scope", "ownerId + repoId + staging"],
      ["Static keys", "0 stored secrets"],
      ["Target write", "Artifact Registry + -image"],
    ],
  },
  {
    title: "Immutable Artifact Registry digest queued",
    desc: "The container is built once and resolved to its cryptographic sha256 digest. CI publishes the digest, commit SHA, Git tree hash, and timestamp to the -image Pub/Sub topic.",
    note: "The release worker rejects any image request published more than 1 hour earlier (STALE_BUILD) and suppresses older runId or attempt numbers.",
    state: [
      ["Image pin", "app@sha256:9f3c...a14b"],
      ["Freshness window", "< 3600s (1 hour)"],
      ["Delivery", "Pub/Sub OIDC push -> /image"],
      ["Replay guard", "Monotonic (runId, attempt)"],
    ],
  },
  {
    title: "GCS compare-and-swap journal persists intent",
    desc: "Before calling the Cloud Run Admin API, the worker acquires a generation-fenced lease on state.json in GCS, pins 100% of traffic explicitly to the current healthy revision, and saves the deterministic candidate name (<app>-r-<id>).",
    note: "If an HTTP call times out or Pub/Sub retries, the worker reconciles the exact saved revision name instead of minting duplicate candidates.",
    state: [
      ["Journal object", "gs://<proj>-<app>-releases/state.json"],
      ["Journal phase", "anchor -> deploy"],
      ["Concurrency fence", "GCS generation + Run etag"],
      ["Traffic pin", "100% anchored on previous"],
    ],
  },
  {
    title: "Zero-traffic candidate and startup probe",
    desc: "Cloud Run creates the candidate revision at 0% traffic pinned to both the immutable image digest and the current numeric Secret Manager version. When a container starts, it validates /secrets/config.json with Zod and checks SELECT access to every table the active auth provider needs before /healthz passes. At zero minimum instances, that first start may happen only at promotion, so Ready alone does not prove the app boots.",
    note: "Ordinary liveness traffic to /healthz skips Postgres so brief database hiccups do not kill already-running containers.",
    state: [
      ["Candidate traffic", "0% until promotion"],
      ["Startup probe", "GET /healthz :8080 (12 x 5s)"],
      ["Config pin", "Numeric Secret Manager version"],
      ["Promotion gate", "Ready, then rechecked after traffic shifts"],
    ],
  },
  {
    title: "Automatic desired-traffic revert on failure",
    desc: "Scale-to-zero revisions can report Ready before the first container starts. After shifting desired traffic to the candidate (phase: promote), the worker re-verifies live traffic and readiness. If deferred startup fails while the original revision still serves, it transitions to phase: revert and restores desired traffic back to previous.",
    note: "Only after previous is confirmed anchored at 100% does the worker record rejection and emit RELEASE_FAILED for Cloud Monitoring.",
    state: [
      ["Failure phase", "promote -> revert"],
      ["Traffic action", "Restore 100% -> previous"],
      ["Alert event", "RELEASE_FAILED (no secrets)"],
      ["Journal update", "Reject candidate, preserve active"],
    ],
  },
  {
    title: "Main promotes the exact staging digest",
    desc: "An authorized operator manually dispatches main and enters the full reviewed commit SHA, which CI checks against the live branch head. This gate does not enforce a second reviewer. The production worker reads staging state.json and verifies the staging proof (same repository, image path, Git tree, active digest, under 7 days old, no pending staging release), then promotes that exact digest with independent production secrets.",
    note: "Production never rebuilds from source, eliminating drift between what passed staging checks and what serves production.",
    state: [
      ["Trigger", "Manual dispatch by operator ID + exact SHA"],
      ["Proof check", "Staging proof < 7d, same tree"],
      ["Container build", "None (reuses staging sha256)"],
      ["Config pin", "Production Secret Manager version"],
    ],
  },
  {
    title: "Operator restore or scaling update",
    desc: "When startup succeeded but behavior regressed, publish an authorized message to the -restore topic specifying expectedRevision plus either a prior healthy digest or numeric config version from the last 250 healthy pairs, or set applyScaling: true to activate manifest min/max limits.",
    note: "A staging code rollback clears staging proof until a new staging build succeeds, blocking accidental promotion of an older tree.",
    state: [
      ["Topic", "projects/<proj>/topics/<app>-restore"],
      ["History depth", "Last 250 healthy (digest, ver) pairs"],
      ["Pin isolation", "Roll back code or config separately"],
      ["Drift guard", "Requires matching expectedRevision"],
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
/* Interactive Architecture Diagrams                                          */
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

  let activeDiagramKey = "request";
  let activeNodeId = DIAGRAMS.request.defaultNode;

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

  renderDiagram("request");
}

/* -------------------------------------------------------------------------- */
/* Pluggable Auth Explorer                                                    */
/* -------------------------------------------------------------------------- */

function initAuthExplorer() {
  const tabs = Array.from(document.querySelectorAll("[data-auth]"));
  const titleEl = document.getElementById("auth-title");
  const descEl = document.getElementById("auth-desc");
  const fitEl = document.getElementById("auth-fit");
  const boundaryEl = document.getElementById("auth-boundary");
  const revEl = document.getElementById("auth-revocation");
  const filesEl = document.getElementById("auth-files");
  const labelEl = document.getElementById("auth-config-label");
  const codeEl = document.getElementById("auth-config-code");

  function renderAuth(providerKey) {
    const info = AUTH_PROVIDERS[providerKey];
    if (!info) return;
    titleEl.textContent = info.title;
    descEl.textContent = info.desc;
    fitEl.textContent = info.fit;
    boundaryEl.textContent = info.boundary;
    revEl.textContent = info.revocation;
    filesEl.textContent = info.files;
    labelEl.textContent = info.label;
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
/* Release Engine Interactive Step-Through                                    */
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

  const crSubtitle = document.getElementById("cr-subtitle");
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

    crSubtitle.textContent = useLb ? "Terraform + HTTPS LB + IAP" : "Terraform kit";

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
      ? "$0.00 (<= 1M MAU)"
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

    statusText.textContent = `Showing ${visibleCount} of ${sections.length} chapters for "${raw}"`;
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
