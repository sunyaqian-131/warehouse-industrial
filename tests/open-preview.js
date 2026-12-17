import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';

// Use a running server when supplied. Otherwise serve the production build
// through Playwright, so the browser suite can also run without a listening port.
export async function openPreview(page) {
  if (process.env.WAREHOUSE_TEST_URL) return page.goto(process.env.WAREHOUSE_TEST_URL);
  const origin = 'http://warehouse-preview.test';
  const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css'};
  await page.route(`${origin}/**`, async route => {
    const pathname = new URL(route.request().url()).pathname;
    const name = pathname === '/' ? '/index.html' : pathname;
    if (!/^\/(index\.html|assets\/[\w-]+\.(js|css))$/.test(name)) {
      await route.fulfill({status:404, body:''});
      return;
    }
    const body = await readFile(new URL(`../dist${name}`, import.meta.url));
    await route.fulfill({contentType:types[extname(name)],body});
  });
  return page.goto(origin);
}
