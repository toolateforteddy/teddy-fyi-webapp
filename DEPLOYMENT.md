# How these apps get deployed

This repo is a pnpm workspace holding **two apps that deploy in completely
different ways**, on purpose (and `apps/todo`, which deploys exactly as
`apps/grocery` does; see its section below):

| | `apps/personal` | `apps/grocery` |
|---|---|---|
| Serves | `teddy.fyi` | `grocery.teddy.fyi` |
| Pages | `/`, `/articles`, `/cracked` | the grocery app, at the root |
| Deployed by | a human, from a laptop | GitHub Actions, on merge |
| Trigger | `cd ../teddyfyi && . cmd && dn` | push to `main` touching `apps/grocery/**` |
| Ships as | a new container image | a release asset, into an unchanged image |
| Image tag | `:latest` | the hash of the image's own files |
| Rollback | rebuild an older checkout | `kubectl rollout undo`, or revert and merge |
| Changes | a few times a year | several times a day |

That asymmetry is the point. The grocery app replaced an iOS app and needs to
ship often, so it got a pipeline. The personal site is three pages that change
when the resume does, and it shares a docroot with hand-written pages and the
resume PDFs in the `teddyfyi` repo — automating it would buy very little.

---

## `apps/grocery` → grocery.teddy.fyi

**Merging to `main` deploys it.** `.github/workflows/deploy-grocery.yml`:

1. Runs the whole of CI as a gate — lint, the tests, both app builds.
2. In parallel, builds `apps/grocery` and publishes `dist/` as `grocery.tar.gz` on
   a GitHub release tagged `grocery-<run>-<short-sha>`.
3. Also in parallel, computes the container image's tag from the hash of the files
   it is built from, and builds and pushes it **only if that tag is not already in
   the registry**. Most deploys skip this entirely.
4. Once all three are green, writes the image tag, the release tag and the
   bundle's sha256 into `apps/grocery/k8s/grocery.yaml`, applies it, and waits on
   the rollout.

### The app is not in the image

This is the part that is unusual, and it is there for one reason: **a container
image push is charged a vulnerability scan at a flat rate, however small the
change.** The image's own inputs — `Dockerfile`, `nginx.conf`, `.dockerignore`,
`scripts/fetch-bundle.sh`, `base-refresh.txt` — changed twice in this repo's first
93 commits. The app deployed 22 times in four days. Baking `dist/` into the image
meant paying a full scan of an unchanged Alpine and nginx every time someone
adjusted a CSS rule.

So the image is nginx and its configuration, and the app is a release asset that
an init container fetches at pod startup, verifies against a sha256 in the pod
spec, and unpacks into an `emptyDir` that the app container mounts read-only over
`/usr/share/nginx/html`. The idea is lifted from the ScribbleRoute `website` repo,
which serves five bundles built in other repositories the same way — but this is a
much smaller version of it, because **this repo is public**. A release asset on a
public repo is an ordinary redirect to storage, so there is no GCS mirror, no
bucket, no service-account IAM and no token anywhere in the path. The init
container is `curl`, `sha256sum` and `tar`.

Every failure in that fetch is fatal, unlike the website's, which is best-effort.
There a bundle that will not download costs one path out of a whole site; here the
bundle *is* the site. That is also why the Deployment runs `replicas: 2` with
`maxUnavailable: 0`: a bad pin or an unreachable GitHub stalls the rollout while
the existing pods keep serving, instead of taking the app down.

### Why the image tag is a content hash

`gcr.io/melodic-sunbeam-164916/teddy-fyi-grocery:img-<16 hex>`, where the hex is
`sha256sum` over the five files listed above. Not the commit SHA, because the image
no longer changes per commit; not a hand-maintained version, because that fails
silently in the dangerous direction — an `nginx.conf` change that forgets to bump
it would deploy the old configuration and look completely fine. With the tag
derived from the content, a change to any of those files cannot fail to produce a
new image, and a change to none of them cannot produce a redundant one. Tags stay
immutable, which is why the manifest can use `imagePullPolicy: IfNotPresent`.

### Keeping the base image fresh

The trade for all of the above: `FROM nginxinc/nginx-unprivileged:alpine` is a
moving tag, and rebuilding the image on every merge used to pick up Alpine and
nginx patches several times a day as a side effect. Skipping the rebuild means the
running nginx freezes at whenever the image's files last changed.

`apps/grocery/base-refresh.txt` is the fix. It is in the image's content hash and
in no build step, so changing the date on its first line changes the tag and the
next deploy rebuilds with `pull: true` against a current base — one image, one
scan. `.github/workflows/refresh-base-image.yml` opens that pull request every
Monday; doing it by hand is a one-line edit. A quiet month now patches nginx,
where the old flow patched nothing at all.

### Rollback

`kubectl rollout undo deployment/grocery-dep`, or revert the commit and let the
workflow deploy. Both still work, and that is not automatic given the app left the
image — it holds because **the bundle pin lives in the pod template**, as
environment variables on the init container rather than in a ConfigMap. A new
release is therefore a spec change, so `apply` starts its own rollout, the
Deployment's history has one revision per release, and undoing puts back a pod
whose init container refetches the previous bundle.

For the same reason there is no `kubectl rollout restart` in the workflow: the
spec change *is* the release. Unlike before, re-running the workflow on an
unchanged commit is **not** a no-op — the release tag carries the run number, so a
re-run publishes a new bundle and produces a real rollout.

### What the workflow needs configured

Authentication is **Workload Identity Federation** — GitHub mints a short-lived
OIDC token, Google trades it for a service account token, and no credential is
stored here at all. That is why the two values below are repository
**variables** rather than secrets: a provider resource name and a service account
email are not credentials. The trust lives in an IAM binding that names this
repository.

| Repository variable | Value |
|---|---|
| `GCP_WIF_PROVIDER` | `projects/34718544535/locations/global/workloadIdentityPools/github-pool/providers/github-provider` — 34718544535 is the project **number**; the path will not take the project ID (`melodic-sunbeam-164916`) |
| `GCP_DEPLOY_SA` | `grocery-deployer@melodic-sunbeam-164916.iam.gserviceaccount.com` |
| `VITE_GOOGLE_CLIENT_ID` | the Google OAuth client id, `34718544535-….apps.googleusercontent.com`. Not a deploy credential — a **build input**, and public by design (it is served in the page to every visitor) |

The `preflight` job checks both are set and fails with a message naming the
missing one. That job exists because `google-github-actions/auth` reports an
empty value as *"the workflow must specify exactly one of
`workload_identity_provider` or `credentials_json`"* — which reads like the
workflow is malformed when it is fine and the interpolated value was blank. This
workflow's first run lost a debugging round to exactly that.

### The service account

`grocery-deployer` is its own identity rather than a share of the API's deployer.
Under WIF a service account costs nothing to own — there is no key to store or
rotate — so the reason to share one is gone, while the reasons not to remain: the
API's deployer carries roles the grocery app has no business with, and a separate
identity means the audit log says which pipeline did what.

Not to be confused with `api-rust-gsa` / `scribbleroute-api-gsa`, which are the
GSAs *pods* impersonate to read Secret Manager (see `teddyfyi/AGENTS.md`). Those
have no deploy rights and are not for this.

```bash
gcloud iam service-accounts create grocery-deployer \
  --project=melodic-sunbeam-164916 \
  --display-name="Grocery app deployer (GitHub Actions)"

DEPLOY_SA=grocery-deployer@melodic-sunbeam-164916.iam.gserviceaccount.com

# `kubectl apply` and `rollout status` against the prod cluster.
gcloud projects add-iam-policy-binding melodic-sunbeam-164916 \
  --member="serviceAccount:${DEPLOY_SA}" \
  --role=roles/container.developer
```

Then the registry role, which depends on how `gcr.io` is backed in this project —
that changed when GCR was folded into Artifact Registry, so check rather than
assume:

```bash
gcloud artifacts repositories list --project=melodic-sunbeam-164916 \
  --format="table(name,format,location)"
```

If that lists a repository named `gcr.io`, it is Artifact Registry-backed:

```bash
gcloud projects add-iam-policy-binding melodic-sunbeam-164916 \
  --member="serviceAccount:${DEPLOY_SA}" --role=roles/artifactregistry.writer
```

If it does not, `gcr.io` is still GCS-backed. Scope it to that one bucket rather
than granting project-wide `storage.admin`, which would hand a deploy pipeline
every bucket in the project:

```bash
gcloud storage buckets add-iam-policy-binding \
  gs://artifacts.melodic-sunbeam-164916.appspot.com \
  --member="serviceAccount:${DEPLOY_SA}" --role=roles/storage.objectAdmin
```

Either role also covers the *read* the workflow now does — `gcloud container
images describe`, to find out whether this commit's image has already been built —
so nothing new is needed for that.

**No key, ever.** `gcloud iam service-accounts keys create` is not part of this
and never should be: a key file is the long-lived credential WIF exists to avoid,
and creating one re-introduces exactly what this repo moved away from.

### The pool and provider

They **already exist** and are shared with
`teddy-fyi-api-rust`, so setup here is not creation but two edits. Their real
names are not the obvious ones: the pool is `github-pool` and the provider is
`github-provider`.

```bash
# What is actually there. Do this before assuming any name -- `github`/`github`
# is wrong for both, and `providers create-oidc` against a pool name that does
# not exist fails with a bare NOT_FOUND naming neither.
gcloud iam workload-identity-pools list --location=global
gcloud iam workload-identity-pools providers list \
  --location=global --workload-identity-pool=github-pool

# 1. Admit this repository at the provider. Its condition was
#    `assertion.repository == 'toolateforteddy/teddy-fyi-api-rust'`, which
#    rejects tokens from here before any IAM binding is consulted. Both repos
#    listed explicitly rather than `repository_owner == 'toolateforteddy'`:
#    tighter, and it leaves the API's own WIF migration already admitted.
gcloud iam workload-identity-pools providers update-oidc github-provider \
  --location=global --workload-identity-pool=github-pool \
  --attribute-condition="assertion.repository in ['toolateforteddy/teddy-fyi-api-rust','toolateforteddy/teddy-fyi-webapp']"

# 2. Let this repository -- and only this repository -- impersonate the SA.
#    Note the principalSet path keys on the POOL, not the provider: this binding
#    is the authorization, and the provider condition above is the outer
#    admission filter. Both matter.
DEPLOY_SA=grocery-deployer@melodic-sunbeam-164916.iam.gserviceaccount.com
gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/34718544535/locations/global/workloadIdentityPools/github-pool/attribute.repository/toolateforteddy/teddy-fyi-webapp"
```

The provider's `attributeMapping` must carry `attribute.repository` for step 2 to
work — it does. A provider mapping only `google.subject` would authenticate fine
and then fail impersonation with a much less legible permission error.

`NOT_FOUND` from a provider command means the **pool** could not be found, not
the provider — it names the parent it was looking for, which reads like it is
describing the thing you are creating. In practice that is a wrong pool name, or
a soft-deleted pool: those linger 30 days and keep the name reserved.
`gcloud iam workload-identity-pools list --location=global --show-deleted`
distinguishes them.

The other pool in that listing, `melodic-sunbeam-164916.svc.id.goog`, is GKE's
own workload identity pool — what `api-rust-gsa` and `scribbleroute-api-gsa` use
for pods. Unrelated to this; leave it alone.

**Never widen that condition to nothing.** Google refuses to create a provider
without one, and the reason is the failure it prevents: an unconditioned provider
trusts tokens from *any* repository on GitHub, so anyone could mint one and reach
this pool. The IAM binding is still the thing that authorizes, but the condition
is what keeps unknown repositories from ever presenting a token here at all.

`teddy-fyi-api-rust` still uses a long-lived `GCP_SA_KEY`. Its own
`context/2026-09-05_pre_split_changes.md` item 5 rates that a 9 and says to move
to WIF **before** a second repository needs the same access. This repository is
that second one, and it is federated; migrating the API is the remaining half of
that item, and the pool and provider above are already shared infrastructure it
can use.

### What this repo owns, and what it doesn't

`apps/grocery/k8s/grocery.yaml` holds `grocery-svc`, `grocery-dep`, its
`BackendConfig` and `grocery-teddy-fyi-cert` — the same shape
`teddy-fyi-api-rust` and the ScribbleRoute website already use.

**The Ingress is not ours.** `k8s/ingress.yaml` in `teddyfyi` is the shared front
door for every hostname on the load balancer, and it routes `grocery.teddy.fyi`
here. Two consequences:

- Renaming `grocery-svc` is a change in two repos.
- `grocery-teddy-fyi-cert` must be named in that Ingress's
  `networking.gke.io/managed-certificates` annotation or it is never issued. That
  annotation is a four-way contract across this repo, `teddyfyi`,
  `teddy-fyi-api-rust` and the website repo.

Never apply the Ingress from here. A resource applied from two repos flaps
between whatever each one last said.

## `apps/todo` → todo.teddy.fyi

**The same pipeline as grocery**, in `.github/workflows/deploy-todo.yml`: a bundle
published as `todo.tar.gz` on a release tagged `todo-<run>-<short-sha>`, an nginx
image at `gcr.io/melodic-sunbeam-164916/teddy-fyi-todo` tagged by the hash of its own
files and built only when that tag is missing, and `apps/todo/k8s/todo.yaml` pinned
and applied. Everything the grocery section says about rollback, the base image and
the service account holds here; the workflow uses the same repository variables and
deploys as the same `grocery-deployer` account.

`apps/todo/k8s/todo.yaml` holds `todo-svc`, `todo-dep`, `todo-be-config` and
`todo-teddy-fyi-cert`. The Ingress rule and the certificate annotation are in
`teddyfyi`, as for grocery.

**First deploy, once, in this order:**

1. The DNS A record for `todo.teddy.fyi` points at the `teddy-fyi-ip` load balancer.
2. `https://todo.teddy.fyi` is added to the Authorized JavaScript Origins of the
   Google web client in `VITE_GOOGLE_CLIENT_ID` (the one grocery uses).
3. The API change that adds `https://todo.teddy.fyi` to the compiled CORS allowlist
   and the invite gate is live.
4. This repo merges, so `todo-svc` and the certificate exist.
5. `teddyfyi`'s Ingress names `todo-teddy-fyi-cert` and routes the host to `todo-svc`.

### The invite gate

The gate is on the API, not here. A login whose `Origin` is `https://todo.teddy.fyi` is
refused (`403 todo_web_invite_required`, or `todo_web_invite_email_mismatch` for a different
Google account) unless the browser sends a `todo_web_invite` cookie for the signed-in Google
email. `/invite/<code>` posts the code to `POST /auth/todo-web/redeem`, which sets that
HttpOnly cookie; `/login` asks `GET /auth/todo-web/status` whether one is held and says the
app is invite-only when not. A successful login re-sets the cookie as a sliding 365-day pass,
so an installed app keeps working after the link expires. Invites are minted on the Android
admin screen. The manifest, icons and the bundle itself are public and ungated: Chrome's
WebAPK minting server fetches them with no cookie.

## `apps/personal` → teddy.fyi

Unchanged from before the split, except which directory gets copied:

```bash
cd ../teddyfyi   # must be a sibling checkout
. cmd            # source it — it defines the functions
dn               # build && upload && rollout_nginx
```

`cmd`'s `build` runs `pnpm --filter personal build` here, rsyncs
`apps/personal/dist/` into `teddyfyi/static/` (with a `--delete` and a hardcoded
exclude list protecting the hand-written pages), bakes the nginx image, pushes it
as `:latest`, and restarts `site-dep`. It aborts if this checkout predates the
split, rather than shipping the old combined bundle.

It needs a laptop with: this repo as a sibling of `teddyfyi`, pnpm, a running
Docker (the un-pause dance in `with_docker` is macOS Docker Desktop specific),
`gcloud` push rights to the GCR project, and a `kubectl` context. None of that
exists in CI, and `:latest` means there is still no real rollback for this app —
undoing means checking out an older commit and running `dn` again.

`teddyfyi/AGENTS.md` is the authoritative description of that side.

---

## How an installed app picks up a new build

The grocery app is installed to home screens, so this matters more than it would
for a page people visit.

There **is** a service worker now (`apps/grocery/vite.config.ts` configures
vite-plugin-pwa; `apps/grocery/src/pwa.ts` registers it), so a cold launch with no
network renders the list instead of a browser error page. What it precaches is the
whole build — there are no dynamic imports, so "the whole build" is nine files —
plus the Google Fonts stylesheet and font files, which come from another origin and
would otherwise silently drop to the system font offline.

The data was already surviving offline in `localStorage` (see
`apps/grocery/src/config/storageKeys.ts`); what was missing was anything to serve
the app that reads it.

A new worker installs and then **waits** rather than calling `skipWaiting` on its
own while somebody is looking, so a session on screen is never swapped underneath
itself, and HTTP caching remains what actually delivers a new build.
`apps/grocery/nginx.conf` is what makes that work:

- `/assets/*` — content-hashed by Vite, `immutable`, cached forever.
- `/index.html` — `no-cache`, i.e. revalidate every time. Load-bearing: it is the
  only file naming the current bundle, and `try_files … /index.html` is an
  internal redirect, so the header covers every SPA route.
- `/manifest.webmanifest` — `no-cache` too. It is neither content-hashed nor the
  entry document, so without this an installed app keeps an old name, icon or
  `start_url` after a deploy changes it.
- `/join/*`, `/invite/*` and `/shop` — served `join.html`, `invite.html` and `shop.html`, copies of
  the built `index.html` carrying their own Open Graph tags so a pasted invite
  unfurls as an invitation rather than as the app's front page. Same `no-cache` as
  `index.html`, for the same reason: they name the same bundle.
  `apps/grocery/social-cards.ts` is the copy and the reasoning.
- `/sw.js` — `no-cache`, and this one for a harder reason than the others: see the
  kill switch below.
- `/workbox-<hash>.js` — content-hashed like `/assets/*`, but emitted at the root
  rather than under it, so the immutable rule needs restating for it.

Practically: a launch revalidates `index.html` (a 304 when nothing shipped) and
picks up a new bundle on the next launch or reload, never on its own mid-session.

**The one window where that can misfire** is the rollout itself. Two pods behind
one load balancer can briefly be serving two different bundles, so a client that
fetches the new `index.html` from a new pod and then a content-hashed asset from an
old one gets a 404 and a blank load; a reload a moment later is fine. This is not
new — the old single-replica Deployment surged to two pods mid-roll for the same
reason — but `replicas: 2` with `minReadySeconds: 10` makes the window longer,
roughly half a minute rather than a few seconds. It is the accepted price of the
guarantee the replica count is there for: with the bundle fetch fail-hard, two
replicas are what turn a bad pin into a stalled deploy instead of an outage.

A waiting worker is taken in one of three ways, and only the first needs a person.

1. **The banner.** `apps/grocery/src/pwa.ts` watches for a worker that has installed
   and is waiting, and `UpdateBanner` puts "A new version is ready" above the bottom
   nav with a Reload button. Pressing it posts `SKIP_WAITING` to the waiting worker
   and reloads once that worker is in control — not before, because reloading first
   just re-serves the old bundle from the old worker. It also reloads after five
   seconds regardless, so the button cannot sit on "Reloading..." forever.
2. **Being put away.** A tab hidden for a continuous twenty seconds
   (`AUTO_APPLY_AFTER_HIDDEN_MS`) applies the update and reloads *while hidden*, so
   the next time the app is opened it is already the new version with nothing to
   press. This is the one that stops a deploy needing every window closed by hand,
   and it is why `registration.update()` is now called on the way out as well as on
   the way in: finding the update as the app is backgrounded is what lets the same
   background take it. Dismissing the banner therefore costs nothing at all.
3. **The next cold launch**, as before, if neither of the above happened first.

The twenty seconds is the whole of the trade-off. A reload loses only on-screen
state — the lists are in `localStorage` and the route is in the URL — so what is
being protected is an open add-item sheet with something half-typed in it. Long
enough for a glance at a notification or a recipe; short enough to land before a
browser freezes a backgrounded tab.

Three details worth not re-deriving:

- **A first install is not an update.** The very first worker on a device also
  passes through `installed`, so the check is whether
  `navigator.serviceWorker.controller` exists — no controller means this page is not
  running a worker yet, and there is nothing to announce.
- **How a deploy gets noticed at all.** An installed app is launched rather than
  loaded and can sit backgrounded for days without the browser re-fetching `sw.js`.
  So `pwa.ts` calls `registration.update()` hourly, on every `visibilitychange` in
  either direction, and when a device that launched with no network gets one.
- **More than one window.** `skipWaiting` activates the new worker for *every*
  client in scope, so the tab that pressed Reload is not the only one affected: the
  others get a `controllerchange` and are then old code being served by a new
  worker. A hidden one reloads itself on the spot. A visible one keeps its banner,
  whose button now reloads directly — posting `SKIP_WAITING` to a worker that has
  already activated does nothing at all, which is what used to leave a second tab's
  button spinning until it was closed.

There is still no way to *force* a client forward from the server; the fleet kill
switch below is the only thing that reaches a device on demand.

### Turning the service worker off

A bad service worker is the one deploy that does not fix itself by re-shipping: it
can keep serving its own cache to a phone that never asks the network again. There
are two ways to undo one, at different scopes, and **both are meant to be used
before you know why**.

**One device** — open `https://grocery.teddy.fyi/?sw=off`. That unregisters every
worker, deletes every cache, and remembers, so the next load does not reinstall it.
`?sw=on` reverses it. Use this when one phone is stuck.

**The fleet** — set the repository variable `VITE_DISABLE_SW` to `true` and run
**Deploy Grocery** from the Actions tab (`workflow_dispatch`; no commit needed). The
build then ships vite-plugin-pwa's self-destroying worker instead of the real one:
it unregisters itself and clears its caches on every client that picks it up. This
reaches devices whose cached app is otherwise unreachable **because** the browser
fetches `sw.js` over the network rather than through the worker, and nginx serves
that file `no-cache` — which is why that rule is load-bearing rather than tidy.
Unset the variable and deploy again to bring the worker back.

Two failure modes this design is scar tissue from, both worth not
re-introducing:

- `index.html` without `no-cache` got heuristic freshness (~10% of its age), so a
  browser that had loaded the site before a deploy served itself the old document
  for hours — and with `/assets/` immutable, the old bundle with it. Re-shipping
  could not fix it, because nothing was being re-fetched.
- A route that exists in source but not in the deployed bundle used to be
  redirected to `/` by React Router's catch-all, which made a stale deploy look
  exactly like a broken nginx rule. Both apps now render `NotFoundPage` for
  unmatched routes on purpose.

## Cross-origin coupling

The two apps are separate origins now, which has consequences neither of them can
paper over:

- **`localStorage` is per-origin.** Everything in
  `apps/grocery/src/config/storageKeys.ts` lives on `grocery.teddy.fyi` and is
  invisible from `teddy.fyi`. This is why the origin move signed everyone out
  once.
- **The API allowlist is compiled in.** `CORS_ALLOWED_ORIGINS` is unset in the
  API's `k8s/`, so `AppProfile::default_cors_origins` in
  `teddy-fyi-api-rust/src/profile.rs` is what browsers are actually checked
  against. `https://grocery.teddy.fyi` is listed there; a *new* origin would need
  adding, or every request fails its preflight.
- **The session cookie is fine.** `default_cookie_domain` is `.teddy.fyi`, a
  domain cookie, so it reaches any `*.teddy.fyi` subdomain without changes.
- **Google OAuth** needs each origin in its Authorized JavaScript Origins. That
  is a console setting, not code, and it fails at sign-in rather than at build.
- **Links between the apps must be `<a href>`, not `<Link>`.** react-router
  cannot route across origins. The landing page's CTA and the grocery app's two
  "Back" links are anchors for this reason.
- **`VITE_*` are baked in at build time**, by whichever job runs `vite build` —
  not by the cluster, and not at deploy. `apps/grocery/src/config/env.ts` reads
  them through `getEnvVar(key, fallback)`, and the two fallbacks are not
  equivalent:
  - `VITE_API_BASE_URL` falls back to `https://api-rust.teddy.fyi`, which *is*
    the production value, so not passing it is harmless.
  - `VITE_GOOGLE_CLIENT_ID` falls back to `dummy-client-id.apps.googleusercontent.com`,
    which cannot work. A build without it produces an app that looks entirely
    normal and can sign nobody in. **This actually shipped**: the first images
    from the Actions pipeline carried the dummy, because `dn` had been getting
    the real value from a `.env.local` on the laptop — gitignored by `*.local`,
    and therefore invisible to CI. The workflow now passes it and then asserts
    it is present in the built bundle.

  That assertion checks the value is **present**, not that the dummy is absent:
  `getEnvVar` keeps its fallback as a plain argument, so `dummy-client-id` is
  compiled into the bundle either way. Grepping for the dummy is a false
  positive. Vite serialises `import.meta.env` with the `VITE_*` vars that existed
  at build time and omits the rest, so the real value's presence is the signal.

## Android App Links (`/.well-known/assetlinks.json`)

`apps/grocery/public/.well-known/assetlinks.json` is served at
`https://grocery.teddy.fyi/.well-known/assetlinks.json`. It exists so a phone with
the Android app installed opens an invite link in the app rather than the browser.
Two routes are claimed and the file covers both, since it is per-host rather than
per-path: `/join/<code>`, a shared grocery list, and `/invite/<code>`, an account
invite. Nothing about it is optional to get right and nothing about it breaks
loudly when it is wrong.

- **Failure is silent and harmless.** Android fetches the file at install time.
  A match makes the app the default handler for `/join/*` and `/invite/*` with no
  disambiguation dialog; a mismatch — wrong fingerprint, unreachable file, wrong content type —
  just leaves the link opening in the browser, where the web app redeems it
  anyway. So a broken file looks exactly like no file, and the only way to know
  is `adb shell pm get-app-links fyi.teddy.android.grocery`.
- **It must not be behind the SPA fallback.** nginx's `try_files $uri` serves it
  as a real file before the `/index.html` fallback, and it is not in the service
  worker's `globPatterns` (which lists no `json`), so nothing rewrites it. Both
  are load-bearing: an `index.html` served at that path verifies as nothing.
- **The fingerprints are the app's signing certificate**, one entry per
  `applicationId` — `fyi.teddy.android` (the combined build) and
  `fyi.teddy.android.grocery` (the grocery-only build). What is committed today
  is the **debug** certificate from `app/debug.keystore` in the Android repo,
  which is what sideloaded builds are signed with. **Before anything is
  distributed through Play**, add the Play App Signing SHA-256 from the Play
  Console (Setup → App integrity) and drop the debug one: leaving a publicly
  known signing key in a production `assetlinks.json` lets anything signed with
  it claim these links.

  `keytool -list -v -keystore app/debug.keystore -storepass android -alias androiddebugkey`
  prints the one that is there now, if it ever needs re-deriving.
- **A change here only takes effect on install or re-verify.** Deploying the web
  app does not re-run verification on phones that already have the app.

## Things that still belong to teddy.fyi

Served by `teddyfyi`'s nginx, not by either app:

- `/resume` and `/resume-devex` — a user-agent sniff gives link unfurls an OG
  preview page and humans a 302 to the PDF. `LandingPage.tsx` links to `/resume`
  and matches no React route on purpose.
- `/pdf/*`, and hand-written pages like `/articles.html` and `/styles.css`. A
  personal-site route that collides with one of those loses to the server —
  `/articles` is fine, `/articles.html` would not reach React.
- 302s for `/grocery`, `/grocery/*`, `/login` and `/link` to the new origin.
  Deliberately 302 and not 301 while the move settles: browsers cache a permanent
  redirect essentially forever.

## Local development

```bash
pnpm install
pnpm dev:personal   # http://localhost:5173
pnpm dev:grocery    # http://localhost:5174
```

Both can run at once; the ports are `strictPort` so a collision fails loudly
instead of quietly serving the wrong app. Only the grocery app proxies `/api` and
`/auth` to `http://localhost:3000` for a locally running API.

Workspace-wide: `pnpm lint`, `pnpm test:run`, `pnpm build`.
