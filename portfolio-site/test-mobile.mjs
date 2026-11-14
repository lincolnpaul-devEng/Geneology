import { chromium } from 'playwright';

async function run() {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const viewports = [
    { name: 'iPhone-12-13', width: 390, height: 844 },
    { name: 'Small-Mobile', width: 360, height: 740 },
    { name: 'Android-Pixel', width: 412, height: 915 }
  ];

  for (const vp of viewports) {
    console.log(`\n=== Testing Viewport: ${vp.name} (${vp.width}x${vp.height}) ===`);
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.goto('http://localhost:4173', { waitUntil: 'networkidle' });

    // Check document-level horizontal overflow
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    console.log(`Document scrollWidth: ${scrollWidth}, clientWidth: ${clientWidth}. Overflow: ${scrollWidth > clientWidth ? 'YES (BUG!)' : 'NO (GOOD)'}`);

    // Inspect individual sections
    const sections = await page.evaluate(() => {
      const results = [];
      const main = document.getElementById('main') || document.body;
      const elements = Array.from(main.querySelectorAll('section, [class*="framer-"], .landing-redesign-page > div'));
      
      // Let us check all direct children or key sections
      const directChildren = Array.from(document.querySelector('.framer-XiYrj')?.children || []);
      for (const el of directChildren) {
        const rect = el.getBoundingClientRect();
        const sw = el.scrollWidth;
        const cw = el.clientWidth;
        results.push({
          tag: el.tagName,
          className: el.className.split(' ').slice(0, 3).join(' '),
          width: rect.width,
          scrollWidth: sw,
          overflow: rect.width > window.innerWidth || sw > window.innerWidth + 2
        });
      }
      return results;
    });

    console.log(`Checked ${sections.length} top-level section containers:`);
    for (const sec of sections) {
      if (sec.overflow) {
        console.log(`  [OVERFLOW DETECTED] ${sec.className}: width=${sec.width}, scrollWidth=${sec.scrollWidth} > ${vp.width}`);
      }
    }

    // Specifically inspect Timeline section
    const timelineInfo = await page.evaluate(() => {
      const timeline = document.querySelector('.framer-bscaog-container');
      if (!timeline) return { found: false };
      const rect = timeline.getBoundingClientRect();
      
      // Check timeline items
      const items = Array.from(timeline.querySelectorAll('.framer-liq8a0, .framer-4arhhn, .framer-1jjstz, .framer-1ddy1fo, .framer-1p8e8re, [class*="framer-"]'));
      const overflowingItems = [];
      for (const item of items) {
        const r = item.getBoundingClientRect();
        if (r.right > window.innerWidth + 2 || r.left < -2 || r.width > window.innerWidth + 2) {
          overflowingItems.push({
            classes: item.className.split(' ').slice(0, 3).join(' '),
            left: Math.round(r.left),
            right: Math.round(r.right),
            width: Math.round(r.width)
          });
        }
      }

      return {
        found: true,
        width: Math.round(rect.width),
        scrollWidth: timeline.scrollWidth,
        overflowingItemsCount: overflowingItems.length,
        overflowingItems: overflowingItems.slice(0, 8)
      };
    });

    console.log('Timeline Section Diagnostics:', JSON.stringify(timelineInfo, null, 2));

    // Capture screenshot of timeline
    const timelineEl = await page.$('.framer-bscaog-container');
    if (timelineEl) {
      await timelineEl.screenshot({ path: `/home/lincoln/Desktop/Geneology/portfolio-site/timeline-${vp.name}.png` });
      console.log(`Saved screenshot: timeline-${vp.name}.png`);
    }

    await page.screenshot({ path: `/home/lincoln/Desktop/Geneology/portfolio-site/fullpage-${vp.name}.png`, fullPage: false });
    await page.close();
  }

  await browser.close();
  console.log('\nPlaywright diagnostics completed.');
}

run().catch(console.error);
