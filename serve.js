// Tiny static file server for previewing the site locally.
// Run with: bun run serve.js   (then open http://127.0.0.1:5173)
const root = import.meta.dir;
const port = Number(Bun.argv[2]) || 5173;

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

Bun.serve({
  port,
  hostname: "127.0.0.1",
  async fetch(request) {
    const path = decodeURIComponent(new URL(request.url).pathname);
    const relative = path === "/" ? "index.html" : path.replace(/^\/+/, "");
    const file = Bun.file(`${root}/${relative}`);

    if (await file.exists()) {
      const ext = relative.slice(relative.lastIndexOf("."));
      return new Response(file, {
        headers: {
          "content-type": types[ext] || "application/octet-stream",
          "cache-control": "no-store",
        },
      });
    }
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Tripsplit running at http://127.0.0.1:${port}`);
