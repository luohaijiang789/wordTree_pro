// Explicit maintenance check: briefly stops only WordTree's API, then restores it.
// Never included in the default browser tests; requires local sudo authorization.
import { chromium, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const entry = process.env.E2E_BASE_URL || 'http://127.0.0.1';
const proof = path.resolve(root, process.env.RECOVERY_PROOF_DIRECTORY || '.runtime/verification/recovery');
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || `${homedir()}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const unit = action => execFileSync('sudo', ['-n', 'systemctl', action, 'wordtree-api'], { stdio: 'pipe' });
try {
  unit('stop');
  await page.goto(`${entry}/library`);
  await expect(page.getByRole('alert').filter({ hasText: '暂时无法加载内容' })).toBeVisible();
  await mkdir(proof, { recursive: true });
  await page.screenshot({ path: `${proof}/api-outage.png`, fullPage: true });
  unit('start');
  let ready = false;
  for (let n = 0; n < 30; n++) {
    try { if ((await fetch('http://127.0.0.1:8100/api/v1/health/ready')).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  if (!ready) throw new Error('API failed to recover');
  await page.getByRole('button', { name: '重新加载', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('找到与你目标相连的词汇', { timeout: 10000 });
  await writeFile(`${proof}/recovery.json`, JSON.stringify({ checkedAt: new Date().toISOString(), entry, apiStopShowsError: true, apiRestartAndRetryRecovers: true }, null, 2) + '\n');
  console.log('PASS: real API outage, error boundary, restart and retry recovery.');
} finally {
  try { unit('start'); } finally { await browser.close(); }
}
