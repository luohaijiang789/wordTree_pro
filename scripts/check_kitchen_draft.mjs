// Read-only local browser review; screenshots/receipt are the only writes.
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import { homedir } from 'node:os';
const cached = path.join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (fs.existsSync(cached) ? cached : undefined), args:['--disable-gpu','--renderer-process-limit=1']});
const findings = [];
try {
  const page = await browser.newPage({viewport:{width:1440,height:1100}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('output/phase-05-02a/kitchen-review.html')).href);
  if (await page.locator('.label').count() !== 10) throw Error('Label count');
  const overlaps = await page.locator('.label').evaluateAll(nodes => {
    const pairs = [];
    for (let i=0;i<nodes.length;i++) for (let j=i+1;j<nodes.length;j++) {
      const a=nodes[i].getBoundingClientRect(), b=nodes[j].getBoundingClientRect();
      if (a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top) pairs.push([nodes[i].textContent,nodes[j].textContent]);
    }
    return pairs;
  });
  if (overlaps.length) throw Error(JSON.stringify(overlaps));
  await page.screenshot({path:'output/phase-05-02a/kitchen-desktop.png',fullPage:true});
  await page.getByRole('link',{name:'cupboard 橱柜；储物柜',exact:true}).click();
  if (!page.url().endsWith('#cupboard')) throw Error('Label navigation');
  for (const width of [390,768,1440]) {
    await page.setViewportSize({width,height:1000});
    if (await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) throw Error('Whole page overflow at '+width);
    findings.push({width,pageOverflow:false});
  }
  await page.setViewportSize({width:390,height:1000});
  await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:'output/phase-05-02a/kitchen-mobile.png',fullPage:true});
  if (errors.length) throw Error(JSON.stringify(errors));
  fs.writeFileSync('output/phase-05-02a/browser-check.json',JSON.stringify({status:'passed',draft:true,labelCount:10,labelOverlaps:0,labelNavigation:true,pageErrors:[],widths:findings},null,2)+'\n');
  const receiptPath='output/phase-05-02a/source-manifest.json';
  const receipt=JSON.parse(fs.readFileSync(receiptPath,'utf8'));
  for (const name of ['scripts/check_kitchen_draft.mjs','output/phase-05-02a/browser-check.json','output/phase-05-02a/kitchen-desktop.png','output/phase-05-02a/kitchen-mobile.png']) receipt.files[name]=createHash('sha256').update(fs.readFileSync(name)).digest('hex');
  receipt.browser_checked=true;
  fs.writeFileSync(receiptPath,JSON.stringify(receipt,null,2)+'\n');
  console.log('PASS: 10 kitchen labels, no overlap, label navigation, 390/768/1440 page widths.');
} finally {
  await browser.close();
}
