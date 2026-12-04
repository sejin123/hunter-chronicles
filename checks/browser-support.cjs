const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');

const root = path.resolve(__dirname, '..', 'dist');

const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

async function launch() {
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const resource = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      assert(resource.startsWith(root + path.sep), 'Invalid static resource path');
      const bytes = await fs.readFile(resource);
      const contentType = types[path.extname(resource)] || 'application/octet-stream';
      response.writeHead(200, { 'Content-Type': contentType });
      response.end(bytes);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const browser = await chromium.launch({
      executablePath: process.env.BROWSER_BIN || '/usr/bin/chromium',
      headless: true,
      args: ['--no-sandbox'],
    });
    return {
      browser,
      url: 'http://127.0.0.1:' + server.address().port,
      async close() {
        try {
          await browser.close();
        } finally {
          await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        }
      },
    };
  } catch (error) {
    server.close();
    throw error;
  }
}

function trackErrors(page) {
  const issues = [];
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push({ kind: 'console', message: message.text() });
  });
  page.on('pageerror', (error) => issues.push({ kind: 'pageerror', message: error.message }));
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText;
    if (reason !== 'net::ERR_ABORTED') issues.push({ kind: 'network', message: reason, url: request.url() });
  });
  page.on('response', (response) => {
    if (response.status() >= 400) issues.push({ kind: 'http', message: String(response.status()), url: response.url() });
  });
  return issues;
}

async function writeEvidence(filename, evidence) {
  const target = path.join(root, 'evidence', filename);
  await fs.mkdir(path.dirname(target), { recursive: true });
  const temp = target + '.tmp';
  await fs.writeFile(temp, JSON.stringify(evidence, null, 2) + '\n');
  await fs.rename(temp, target);
}

module.exports = { launch, trackErrors, writeEvidence };
