const { chromium, devices } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const res = [];
  for (const mode of ["ordi", "tel-4G-lente"]) for (const path of ["/", "/pac", "/admin"]) for (let run = 0; run < 2; run++) {
    const ctx = await b.newContext(mode === "ordi" ? { viewport: { width: 1440, height: 900 } } : { ...devices["iPhone 13"] });
    const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p);
    if (mode !== "ordi") { await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); }
    let octets = 0; p.on("response", async (r) => { const h = r.headers()["content-length"]; if (h) octets += +h; });
    const t0 = Date.now();
    await p.goto("https://ip5energie.fr" + path, { waitUntil: "load", timeout: 90000 });
    const load = Date.now() - t0;
    await p.waitForTimeout(3000);
    const m = await p.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; const fcp = performance.getEntriesByName("first-contentful-paint")[0]; let lcp = 0; return new Promise((ok) => { new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); let tbt = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) tbt += Math.max(0, e.duration - 50); }).observe({ type: "longtask", buffered: true }); setTimeout(() => ok({ ttfb: Math.round(n.responseStart), fcp: Math.round(fcp?.startTime || 0), lcp: Math.round(lcp), tbt: Math.round(tbt), ko: Math.round(performance.getEntriesByType("resource").reduce((s, r) => s + (r.transferSize || 0), 0) / 1024 + (n.transferSize||0)/1024) }), 500); }); });
    res.push({ mode, path, run, load, ...m });
    await ctx.close();
  }
  for (const r of res) console.log(JSON.stringify(r));
  await b.close();
})();
