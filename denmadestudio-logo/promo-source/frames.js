const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + __dirname + '/video.html');
  await p.evaluate(() => window.ready);
  for (let i = 0; i < 450; i++) {
    await p.evaluate(t => render(t), i / 30);
    await p.screenshot({ path: __dirname + `/frames/f${String(i).padStart(4,'0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  await b.close();
})();
