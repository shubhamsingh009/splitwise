// Smoke-check a page in a Browserless-managed browser.
//
//   $env:BROWSERLESS_TOKEN = "<token>"; node browserless-check.mjs
//   node --env-file=.env.local browserless-check.mjs https://your-deployment.vercel.app/
//
// Docs: https://docs.browserless.io/baas/quick-start
import { chromium } from "playwright-core";

const token = process.env.BROWSERLESS_TOKEN;
if (!token) {
  console.error(
    "BROWSERLESS_TOKEN is not set.\n" +
      "Copy .env.example to .env.local, paste the token from https://browserless.io/account/, then run:\n" +
      "  node --env-file=.env.local browserless-check.mjs",
  );
  process.exit(1);
}

// Bare host with the token as a query parameter (US West region).
const endpoint = `wss://production-sfo.browserless.io?token=${encodeURIComponent(token)}`;
const target = process.argv[2] || "https://example.com/";

const browser = await chromium.connectOverCDP(endpoint);
try {
  // Reuse the default context: a fresh one would not inherit Browserless launch settings.
  const context = browser.contexts()[0];
  const page = await context.newPage();
  const response = await page.goto(target, { waitUntil: "domcontentloaded", timeout: 30_000 });
  const status = response ? response.status() : "no response";
  console.log(`Browserless loaded ${target} -> ${status} | title: ${JSON.stringify(await page.title())}`);
} finally {
  await browser.close();
}