// gh-download: only one job — splice a GitHub link, download it faster.
// No homepage, no browsing, no accounts, no tracking.

const ALLOWED_HOSTS = new Set([
  "github.com",
  "raw.githubusercontent.com",
  "codeload.github.com",
  "objects.githubusercontent.com",
  "media.githubusercontent.com",
  "gist.githubusercontent.com",
]);

// Turn whatever the user pasted/spliced into a real GitHub URL, or null.
// Supported forms (same splicing logic as the original site):
//   /https://github.com/owner/repo/releases/download/v1/file.zip
//   /owner/repo/releases/download/v1/file.zip
//   /owner/repo/archive/refs/heads/main.zip
//   /raw/owner/repo/main/path/to/file
//   /https://raw.githubusercontent.com/owner/repo/main/file
export function resolveTarget(pathname, search = "") {
  let p = decodeURIComponent(pathname).replace(/^\/+/, "");
  if (!p) return null;
  if (/^https?:\/\//i.test(p)) {
    // Browsers/proxies sometimes collapse "//" after the scheme.
    p = p.replace(/^(https?:\/)([^/])/, "$1/$2");
    try {
      const u = new URL(p + search);
      return ALLOWED_HOSTS.has(u.hostname) ? u : null;
    } catch { return null; }
  }
  if (p.startsWith("raw/")) {
    return new URL("https://raw.githubusercontent.com/" + p.slice(4) + search);
  }
  // owner/repo/... -> github.com, but only download-shaped paths.
  const parts = p.split("/");
  if (parts.length >= 3 && ["releases", "archive", "raw", "blob"].includes(parts[2])) {
    if (parts[2] === "blob") parts[2] = "raw"; // blob page -> raw file
    return new URL("https://github.com/" + parts.join("/") + search);
  }
  return null;
}

function filenameOf(url, upstream) {
  const cd = upstream.headers.get("content-disposition") || "";
  const m = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  if (m) return decodeURIComponent(m[1]);
  const last = url.pathname.split("/").filter(Boolean).pop() || "download";
  return decodeURIComponent(last);
}

async function fetchUpstream(target, request, env) {
  const headers = new Headers();
  // Range passthrough = resume + multi-thread download managers work.
  for (const h of ["range", "if-range", "if-none-match", "if-modified-since"]) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set("user-agent", "gh-download/1.0");
  headers.set("accept-encoding", "identity"); // keep byte ranges exact

  const isRange = headers.has("range");
  const init = {
    method: request.method,
    headers,
    redirect: "follow",
    // Edge-cache full downloads of immutable release/archive assets;
    // range requests always go straight through so threads stay exact.
    cf: isRange ? { cacheEverything: false }
                : { cacheEverything: true, cacheTtl: 86400 },
  };

  let res = await fetch(target, init).catch(() => null);
  if (res && res.status < 500) return res;

  // One retry, then optional fallback mirrors (comma-separated prefixes
  // in env.FALLBACK_PREFIXES, e.g. "https://mirror.example/").
  res = await fetch(target, init).catch(() => null);
  if (res && res.status < 500) return res;
  for (const prefix of (env.FALLBACK_PREFIXES || "").split(",").map(s => s.trim()).filter(Boolean)) {
    const alt = await fetch(prefix + target.href, init).catch(() => null);
    if (alt && alt.status < 500) return alt;
  }
  return res;
}

const PAGE = `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>GitHub 下载加速</title>
<style>body{font-family:system-ui;max-width:640px;margin:12vh auto;padding:0 16px}
input{width:100%;padding:12px;font-size:16px;box-sizing:border-box}
button{margin-top:12px;padding:12px 20px;font-size:16px;cursor:pointer}
#out{word-break:break-all;margin-top:16px}</style></head><body>
<h2>GitHub 下载加速</h2>
<input id="u" placeholder="粘贴 GitHub 下载链接，如 https://github.com/owner/repo/releases/download/v1/file.zip">
<button id="go">拼接并下载</button><div id="out"></div>
<script>
go.onclick=()=>{const v=u.value.trim();if(!v)return;
const link=location.origin+"/"+v.replace(/^\\/+/, "");
out.innerHTML='<a href="'+link+'">'+link+'</a>';location.href=link;};
u.onkeydown=e=>{if(e.key==="Enter")go.onclick()};
</script></body></html>`;

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } });
    }
    if (url.pathname === "/health") return new Response("ok");
    if (!["GET", "HEAD"].includes(request.method)) return new Response("method not allowed", { status: 405 });

    const target = resolveTarget(url.pathname, url.search);
    if (!target) return new Response("只支持 GitHub 下载链接拼接：/ + 原链接", { status: 400 });

    const upstream = await fetchUpstream(target, request, env);
    if (!upstream) return new Response("上游连接失败，请重试", { status: 502 });

    const headers = new Headers();
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
      const v = upstream.headers.get(h);
      if (v) headers.set(h, v);
    }
    if (!headers.has("accept-ranges")) headers.set("accept-ranges", "bytes");
    headers.set("content-disposition", `attachment; filename="${filenameOf(target, upstream).replace(/"/g, "")}"`);
    headers.set("cache-control", "public, max-age=86400");
    // Stream the body through untouched: no buffering, full speed.
    return new Response(request.method === "HEAD" ? null : upstream.body,
      { status: upstream.status, headers });
  },
};
