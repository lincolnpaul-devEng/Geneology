import { chromium } from 'playwright';
import { spawn } from 'child_process';

async function test() {
  console.log('Starting preview server...');
  const server = spawn('npx', ['vite', 'preview', '--port', '4173'], {
    cwd: '/home/lincoln/Desktop/Geneology/portfolio-site',
    stdio: 'pipe'
  });

  // wait 2s for server
  await new Promise(r => setTimeout(r, 2000));

  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox']
  });

  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto('http://localhost:4173', { waitUntil: 'networkidle' });

    console.log('--- Checking Desktop Side 0 (Overview) ---');
    await page.screenshot({ path: '/home/lincoln/Desktop/Geneology/portfolio-site/hero-side-0-desktop.png' });

    // Click on the second button "The AI Reality"
    const manifestoBtn = page.getByRole('button', { name: /The AI Reality/i });
    if (await manifestoBtn.count() > 0) {
      console.log('Switching to Side 1 (The AI Reality)...');
      await manifestoBtn.click();
      // Wait for font load & handwriting animation
      await page.waitForTimeout(3500);
      await page.screenshot({ path: '/home/lincoln/Desktop/Geneology/portfolio-site/hero-side-1-desktop.png' });
      console.log('Saved hero-side-1-desktop.png');
    }

    // Now test on mobile viewport
    console.log('--- Checking Mobile Viewport 390x844 ---');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(1000);

    const docScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    console.log(`Mobile: scrollWidth=${docScrollWidth}, clientWidth=${clientWidth}, overflow=${docScrollWidth > clientWidth}`);

    await page.screenshot({ path: '/home/lincoln/Desktop/Geneology/portfolio-site/hero-side-1-mobile.png' });
    console.log('Saved hero-side-1-mobile.png');

    // Switch back to side 0 on mobile
    const overviewBtn = page.getByRole('button', { name: /Overview/i });
    if (await overviewBtn.count() > 0) {
      await overviewBtn.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: '/home/lincoln/Desktop/Geneology/portfolio-site/hero-side-0-mobile.png' });
      console.log('Saved hero-side-0-mobile.png');
    }

  } finally {
    await browser.close();
    server.kill();
  }
}

test().catch(err => {
  console.error(err);
  process.exit(1);
});
