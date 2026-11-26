const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({executablePath:'/home/admin/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',args:['--renderer-process-limit=1','--disable-gpu']});
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror', e => errors.push(e.message));
  const measurements=[];
  for(const width of [1440,768,390]) {
    await page.setViewportSize({width,height:1000});
    await page.goto('http://lhj.bbroot.com/pictures',{waitUntil:'networkidle',timeout:30000});
    assert.equal(await page.locator('.lesson-cover[data-kind="pictures"] svg').count(),5);
    const boxes=await page.locator('.lesson-cover[data-kind="pictures"] svg').evaluateAll(es=>es.map(e=>{
      const box=e.getBoundingClientRect(), cover=e.closest('.lesson-cover').getBoundingClientRect(), vb=e.viewBox.baseVal;
      return {viewBox:e.getAttribute('viewBox'),width:box.width,height:box.height,ratioError:Math.abs(box.width/box.height-vb.width/vb.height),inside:box.left>=cover.left-1 && box.right<=cover.right+1 && box.top>=cover.top-1 && box.bottom<=cover.bottom+1};
    }));
    for(const box of boxes){assert(box.ratioError<0.01,JSON.stringify(box));assert(box.inside,JSON.stringify(box));}
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    measurements.push({viewport:width,boxes});
    await page.screenshot({path:`output/phase-05-08c/after-${width}.png`,fullPage:true});
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('.lesson-card').filter({hasText:'认识身体'}).getByRole('link',{name:'开始理解'}).click();
  await page.getByRole('dialog').waitFor();
  assert.equal(await page.locator('.body-label').count(),12);
  await page.getByRole('button',{name:'选择 wrist',exact:true}).click();
  assert.equal(await page.locator('.visual-word-detail h2').innerText(),'wrist');
  await page.screenshot({path:'output/phase-05-08c/study-unaffected.png'});
  await page.goto('http://lhj.bbroot.com/library/ielts',{waitUntil:'networkidle',timeout:30000});
  console.log('IELTS page:',await page.locator('h1').innerText(),'course cards:',await page.locator('.lesson-card').count());
  await page.screenshot({path:'output/phase-05-08c/library-inspection.png',fullPage:true});
  assert.deepEqual(errors,[]);
  fs.writeFileSync('output/phase-05-08c/geometry.json',JSON.stringify(measurements,null,2)+'\n');
  console.log('PASS: 15 cover ratio/containment checks at 1440/768/390; no page overflow or browser errors.');
  console.log('PASS: picture course entry and body selection remain usable.');
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
