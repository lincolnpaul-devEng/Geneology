import { chromium } from 'playwright';

async function check() {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox']
  });

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('http://localhost:4173', { waitUntil: 'networkidle' });

  console.log('=== 1. DIAGNOSING BLUEPRINT SECTION ===');
  const blueprintData = await page.evaluate(() => {
    const bp = document.querySelector('.framer-1s9nc7q-container');
    if (!bp) return { found: false };
    const rect = bp.getBoundingClientRect();

    // Check all cards inside blueprint
    const cards = Array.from(bp.querySelectorAll('.framer-1utys0j > div, .framer-jDNR0, [class*="framer-"]'));
    const items = [];
    for (const el of cards) {
      const r = el.getBoundingClientRect();
      const text = (el.innerText || '').trim();
      if (text.length > 20 && r.height > 20) {
        items.push({
          tag: el.tagName,
          classes: String(el.className || '').slice(0, 35),
          w: Math.round(r.width),
          h: Math.round(r.height),
          left: Math.round(r.left),
          right: Math.round(r.right),
          textSnippet: text.slice(0, 30)
        });
      }
    }

    return {
      found: true,
      w: Math.round(rect.width),
      h: Math.round(rect.height),
      scrollWidth: bp.scrollWidth,
      clientWidth: bp.clientWidth,
      overflow: bp.scrollWidth > bp.clientWidth,
      cardsCount: items.length,
      sampleItems: items.slice(0, 10)
    };
  });

  console.log(JSON.stringify(blueprintData, null, 2));

  console.log('\n=== 2. DIAGNOSING BOTTOM-MOST SECTIONS ===');
  const bottomSectionsData = await page.evaluate(() => {
    // Look at Final CTA and Footer
    const finalCta = document.querySelector('.framer-4e7z7h-container');
    const footer = document.querySelector('footer, .framer-2nwYC')?.closest('div, footer');

    function inspect(el, name) {
      if (!el) return { name, found: false };
      const r = el.getBoundingClientRect();
      const children = Array.from(el.querySelectorAll('*'));
      const abnormal = [];
      for (const c of children) {
        const cr = c.getBoundingClientRect();
        const text = (c.innerText || '').trim();
        // Squeezed like poles: width < 150 with lots of text, or height > 1000
        if (text.length > 25 && ((cr.width > 0 && cr.width < 180) || cr.height > 1000)) {
          abnormal.push({
            type: 'SQUEEZED/POLE',
            classes: String(c.className || '').slice(0, 35),
            w: Math.round(cr.width),
            h: Math.round(cr.height),
            text: text.slice(0, 30)
          });
        }
        // Horizontal overflow:
        if (cr.right > window.innerWidth + 2) {
          abnormal.push({
            type: 'HORIZONTAL_OVERFLOW',
            classes: String(c.className || '').slice(0, 35),
            w: Math.round(cr.width),
            right: Math.round(cr.right)
          });
        }
      }

      return {
        name,
        found: true,
        w: Math.round(r.width),
        h: Math.round(r.height),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        abnormalItemsCount: abnormal.length,
        abnormalItems: abnormal.slice(0, 10)
      };
    }

    return {
      finalCta: inspect(finalCta, 'FinalCtaSection'),
      footer: inspect(footer, 'FooterSection')
    };
  });

  console.log(JSON.stringify(bottomSectionsData, null, 2));

  // Take screenshots of both sections
  const bpLoc = page.locator('.framer-1s9nc7q-container');
  if (await bpLoc.count() > 0) {
    await bpLoc.screenshot({ path: '/home/lincoln/Desktop/Geneology/portfolio-site/blueprint-mobile.png' });
    console.log('Saved blueprint-mobile.png');
  }

  const finalCtaLoc = page.locator('.framer-4e7z7h-container');
  if (await finalCtaLoc.count() > 0) {
    await finalCtaLoc.screenshot({ path: '/home/lincoln/Desktop/Geneology/portfolio-site/finalcta-mobile.png' });
    console.log('Saved finalcta-mobile.png');
  }

  const footerLoc = page.locator('.framer-2nwYC');
  if (await footerLoc.count() > 0) {
    await footerLoc.screenshot({ path: '/home/lincoln/Desktop/Geneology/portfolio-site/footer-mobile.png' });
    console.log('Saved footer-mobile.png');
  }

  await browser.close();
}

check().catch(console.error);
