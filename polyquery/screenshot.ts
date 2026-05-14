import { chromium } from "playwright";

const BASE = "http://localhost:3000";
const OUT = "D:/ClaudeProjects/mid-level-claude-projects/polyquery/screenshots";

async function snap(page: any, name: string) {
  await page.screenshot({ path: `${OUT}/${name}`, fullPage: true });
  console.log("OK:", name);
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--disable-setuid-sandbox"],
    timeout: 30000,
  });

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });

  // Developer pages (no auth)
  for (const [url, name] of [
    ["/developer", "01-developer-home.png"],
    ["/developer/docs", "02-developer-docs.png"],
    ["/developer/playground", "03-developer-playground.png"],
    ["/admin/login", "04-admin-login.png"],
  ]) {
    const page = await ctx.newPage();
    await page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(500);
    await snap(page, name);
    await page.close();
  }

  // Admin pages (login required)
  const page = await ctx.newPage();
  await page.goto(`${BASE}/admin/login`, { waitUntil: "domcontentloaded" });
  await page.fill('input[type="email"]', "admin@polyquery.local");
  await page.fill('input[type="password"]', "admin123");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(3000);

  await snap(page, "05-admin-dashboard.png");

  await page.goto(`${BASE}/admin/workspaces`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  await snap(page, "06-admin-workspaces.png");

  const wsLink = await page.$('a[href*="/admin/workspaces/"]');
  if (wsLink) {
    await wsLink.click();
    await page.waitForTimeout(1000);
    await snap(page, "07-admin-workspace-detail.png");
  }

  await page.close();
  await browser.close();
  console.log("\nDone! Screenshots saved to:", OUT);
}

main().catch((e) => {
  console.error("Screenshot error:", e.message);
  process.exit(1);
});
