/*
 * Ardia E2E smoke test for the FICSIT dashboard.
 *
 * Ardia drives a real browser tab; no Playwright or other browser test runner
 * is involved. Start the app first (`bun run dev`) and make sure the Ardia
 * CLI is available (`ardia --version`, macOS/Linux only), then run from the
 * repository root:
 *
 *   ardia repl -f e2e/ardia/dashboard-smoke.js --close
 *
 * Environment:
 *   ARDIA_E2E_BASE_URL   dashboard origin (default http://127.0.0.1:3000)
 *
 * The script fails on the first unmet check. It uses the dashboard's public
 * selectors and API, so it also works against a preview/production build.
 */

/* global closeTab, openTab */

const env = typeof process === "undefined" ? {} : process.env;
const baseUrl = (env.ARDIA_E2E_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const checks = [];

function check(name, condition, detail) {
  if (!condition) {
    throw new Error(`[ardia-smoke] ${name} failed${detail ? `: ${detail}` : ""}`);
  }
  checks.push(name);
}

function isNonIncreasing(values) {
  return values.every((value, index) => index === 0 || values[index - 1] >= value);
}

let page;
try {
  page = await openTab(baseUrl);
  await page.waitForSelector("#btn-compute", { timeout: 30_000 });

  const title = await page.title();
  check("dashboard title", /FICSIT/i.test(title), title);

  const health = await page.evaluate(async () => {
    const response = await fetch("/api/health");
    return { status: response.status, body: await response.text() };
  });
  check("api health", health.status === 200 && health.body.trim() === "OK", JSON.stringify(health));

  const nodeCount = await page.evaluate(async () => {
    const response = await fetch("/api/nodes");
    if (!response.ok) return -1;
    const nodes = await response.json();
    return Array.isArray(nodes) ? nodes.length : -1;
  });
  check("api nodes", nodeCount > 0, String(nodeCount));

  const presetCount = await page.locator(".preset-btn").count();
  check("phase presets rendered", presetCount >= 5, String(presetCount));

  const weightCount = await page.locator("#weights-container .weight-slider-container").count();
  check("resource weights rendered", weightCount > 0, String(weightCount));

  const markerCount = await page.locator("#svg-overlay circle").count();
  check("map markers rendered", markerCount > 0, String(markerCount));

  await page.click('[data-phase="phase2"]');
  const phaseTwoActive = await page.$eval('[data-phase="phase2"]', (element) =>
    element.classList.contains("active"),
  );
  check("phase 2 preset selected", phaseTwoActive);

  const emptyStateVisible = await page
    .getByText('CLICK "COMPUTE STARTING AREAS" TO RUN SIMULATION')
    .isVisible();
  check("empty results state", emptyStateVisible);

  await page.click("#btn-compute");
  await page.waitForSelector(".result-card", { timeout: 60_000 });

  const loadingActive = await page.$eval("#map-loading", (element) =>
    element.classList.contains("active"),
  );
  check("loading overlay cleared", !loadingActive);

  const cards = await page.$$eval(".result-card", (nodes) =>
    nodes.map((node) => ({
      active: node.classList.contains("active"),
      coordinates: node.querySelector(".result-card-coords")?.textContent?.trim() || "",
      rank: node.querySelector(".rank-badge")?.textContent?.trim() || "",
      score: Number(node.querySelector(".score-val")?.textContent),
    })),
  );

  check("results within top three", cards.length >= 1 && cards.length <= 3, String(cards.length));
  check(
    "scores are finite",
    cards.every((card) => Number.isFinite(card.score)),
  );
  check(
    "scores are ranked",
    isNonIncreasing(cards.map((card) => card.score)),
    cards.map((card) => card.score).join(", "),
  );
  check(
    "coordinates rendered",
    cards.every((card) => card.coordinates.includes("X:") && card.coordinates.includes("Y:")),
  );
  check(
    "rank badges",
    cards.every((card, index) => card.rank.startsWith(`#${index + 1}`)),
    cards.map((card) => card.rank).join(", "),
  );
  check("one selected result", cards.filter((card) => card.active).length === 1);

  if (cards.length > 1) {
    await page.locator(".result-card").nth(1).click();
    const selectedIndex = await page.$$eval(".result-card", (nodes) =>
      nodes.findIndex((node) => node.classList.contains("active")),
    );
    check("result selection", selectedIndex === 1, String(selectedIndex));
  }

  const screenshot = await page.screenshot({ format: "png" });
  check("screenshot captured", Boolean(screenshot));

  return {
    baseUrl,
    checks,
    cards: cards.map(({ rank, score }) => ({ rank, score })),
    title,
  };
} finally {
  if (page) {
    await closeTab(page);
  }
}
