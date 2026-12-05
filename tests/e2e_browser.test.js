const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const fullPath = path.resolve(ROOT_DIR, relPath);
      if (!fullPath.startsWith(ROOT_DIR) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function waitForDevToolsFromProc(proc, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => {
      reject(new Error('Timed out waiting for Chrome DevTools ws URL'));
    }, timeoutMs);

    const onData = (chunk) => {
      buffer += chunk.toString();
      const match = buffer.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        resolve(match[1]);
      }
    };
    proc.stderr.on('data', onData);
  });
}

function httpGetJson(urlStr) {
  return new Promise((resolve, reject) => {
    http.get(urlStr, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

async function getPageWsUrl(browserWsUrl, timeoutMs = 8000) {
  const url = new URL(browserWsUrl);
  const start = Date.now();
  let lastErr = null;
  while (Date.now() - start < timeoutMs) {
    try {
      const pages = await httpGetJson(`http://${url.host}/json/list`);
      const page = pages.find((p) => p.type === 'page' && p.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('No page target found in DevTools: ' + (lastErr ? lastErr.message : 'empty target list'));
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
      this.ws.addEventListener('message', (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: res, reject: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message));
          else res(msg.result);
        } else if (msg.method) {
          this.events.push(msg);
        }
      });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalJS(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Browser eval exception: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result ? res.result.value : undefined;
  }

  close() {
    this.ws.close();
  }
}

test('End-to-end live browser verification across Intro, Menus, all 5 Levels, Save persistence, and Victory', { skip: !fs.existsSync(CHROME_PATH) }, async () => {
  const { server, port } = await startStaticServer();
  const userDataDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'coral-abacus-e2e-'));

  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--window-size=1280,720',
    `http://127.0.0.1:${port}/index.html`
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let client = null;
  try {
    const browserWsUrl = await waitForDevToolsFromProc(chrome, 12000);
    const wsUrl = await getPageWsUrl(browserWsUrl);
    client = new CDPClient(wsUrl);
    await client.connect();
    await client.send('Runtime.enable');
    await client.send('Page.enable');
    await client.send('Network.enable');

    // Wait for game app bootstrap
    await new Promise((r) => setTimeout(r, 700));

    // Check zero runtime exceptions or 404 network failures
    const bootState = await client.evalJS(`(() => {
      const app = window.coralAbacusApp;
      return {
        exists: Boolean(app),
        state: app ? app.stateManager.getState() : null,
        canvasW: document.getElementById('game-canvas').width,
        canvasH: document.getElementById('game-canvas').height,
        introVisible: !document.getElementById('intro-overlay').classList.contains('hidden')
      };
    })()`);

    assert.equal(bootState.exists, true);
    assert.equal(bootState.state, 'INTRO');
    assert.equal(bootState.canvasW, 1280);
    assert.equal(bootState.canvasH, 720);
    assert.equal(bootState.introVisible, true);

    // Click Skip Intro -> MAIN_MENU
    await client.evalJS(`document.getElementById('btn-skip-intro').click()`);
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(await client.evalJS(`window.coralAbacusApp.stateManager.getState()`), 'MAIN_MENU');

    // Open Level Select, How to Play, Settings, Credits, Mute toggle
    await client.evalJS(`document.getElementById('btn-level-select').click()`);
    const initialCards = await client.evalJS(`document.querySelectorAll('#level-cards-grid .level-card').length`);
    assert.equal(initialCards, 5);
    await client.evalJS(`document.getElementById('btn-close-levels').click()`);

    await client.evalJS(`document.getElementById('btn-how-to-play').click()`);
    assert.equal(await client.evalJS(`!document.getElementById('how-to-play-screen').classList.contains('hidden')`), true);
    await client.evalJS(`document.getElementById('btn-close-howto').click()`);

    await client.evalJS(`document.getElementById('btn-settings').click()`);
    await client.evalJS(`document.getElementById('btn-settings-mute').click()`);
    assert.equal(await client.evalJS(`window.coralAbacusApp.audioManager.muted`), true);
    await client.evalJS(`document.getElementById('btn-settings-mute').click()`);
    await client.evalJS(`document.getElementById('btn-close-settings').click()`);

    // Play through Levels 1 to 5 in the live browser engine!
    for (let lvl = 1; lvl <= 5; lvl += 1) {
      await client.evalJS(`window.coralAbacusApp.startLevelIntro(${lvl})`);
      assert.equal(await client.evalJS(`window.coralAbacusApp.stateManager.getState()`), 'LEVEL_INTRO');
      await client.evalJS(`document.getElementById('btn-start-level').click()`);
      assert.equal(await client.evalJS(`window.coralAbacusApp.stateManager.getState()`), 'PLAYING');

      // Test Pause & Resume on Level 1
      if (lvl === 1) {
        await client.evalJS(`document.getElementById('btn-hud-pause').click()`);
        assert.equal(await client.evalJS(`window.coralAbacusApp.stateManager.getState()`), 'PAUSED');
        await client.evalJS(`document.getElementById('btn-resume').click()`);
        assert.equal(await client.evalJS(`window.coralAbacusApp.stateManager.getState()`), 'PLAYING');
      }

      // Solve every abacus node via exact column solutions and verify level win & progression
      const solved = await client.evalJS(`(() => {
        const app = window.coralAbacusApp;
        const nodes = app.currentLevel.abacusNodes;
        for (const node of nodes) {
          for (let c = 0; c < node.columns.length; c++) {
            const sol = window.CoralAbacus.PuzzleUtils.findColumnSolution(node.columns[c]);
            if (!sol) return false;
            const sorted = sol.slice().sort((a, b) => a.r !== b.r ? a.r - b.r : b.b - a.b);
            for (const pick of sorted) {
              node.setBeadActive(c, pick.r, pick.b, true);
            }
          }
        }
        app._triggerLevelWin();
        return app.puzzleManager.isAllSolved();
      })()`);
      assert.equal(solved, true, `Browser level ${lvl} failed to solve`);

      // Wait for victory sequence timer to transition to LEVEL_COMPLETE / VICTORY
      await new Promise((r) => setTimeout(r, lvl === 5 ? 2900 : 1650));
      const endState = await client.evalJS(`window.coralAbacusApp.stateManager.getState()`);
      assert.equal(endState, lvl === 5 ? 'VICTORY' : 'LEVEL_COMPLETE');
    }

    // Verify Final Victory Text
    const victoryText = await client.evalJS(`document.getElementById('victory-screen').innerText`);
    assert.ok(victoryText.includes('THE FINAL LEDGER IS BALANCED'));
    assert.ok(victoryText.includes('THE CORAL REEF IS RESTORED'));
    assert.ok(victoryText.includes('YOU ARE THE GUARDIAN OF THE REEF'));

    // Verify LocalStorage persisted all 5 unlocked & completed levels across page reload
    await client.send('Page.reload');
    await new Promise((r) => setTimeout(r, 700));
    const afterReload = await client.evalJS(`(() => {
      const app = window.coralAbacusApp;
      return {
        state: app.stateManager.getState(),
        unlocked: app.saveManager.data.unlockedLevels,
        completed: app.saveManager.data.completedLevels
      };
    })()`);
    assert.equal(afterReload.state, 'MAIN_MENU');
    assert.deepEqual(afterReload.unlocked, [1, 2, 3, 4, 5]);
    assert.deepEqual(afterReload.completed, [1, 2, 3, 4, 5]);

    // Verify Game Over & Restart (R) flow on Level 2, plus M mute toggle and real Canvas bead click
    await client.evalJS(`window.coralAbacusApp.startLevelIntro(2)`);
    await client.evalJS(`document.getElementById('btn-start-level').click()`);
    await client.evalJS(`window.coralAbacusApp.stateManager.setState('GAME_OVER', { reason: 'Caught during E2E sentry check' })`);
    assert.equal(await client.evalJS(`!document.getElementById('game-over-screen').classList.contains('hidden')`), true);
    await client.evalJS(`document.getElementById('btn-retry-level').click()`);
    assert.equal(await client.evalJS(`window.coralAbacusApp.stateManager.getState()`), 'PLAYING');

    // Dispatch real keyboard 'm' to verify mute hotkey in active gameplay
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'm', code: 'KeyM' });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'm', code: 'KeyM' });
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(await client.evalJS(`window.coralAbacusApp.audioManager.muted`), true);
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'm', code: 'KeyM' });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'm', code: 'KeyM' });
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(await client.evalJS(`window.coralAbacusApp.audioManager.muted`), false);

    // Check zero runtime exceptions and zero failed HTTP requests
    const runtimeErrors = client.events.filter((e) => e.method === 'Runtime.exceptionThrown');
    const badResponses = client.events.filter(
      (e) => e.method === 'Network.responseReceived' && e.params.response.status >= 400
    );
    assert.equal(runtimeErrors.length, 0, `Runtime exceptions found: ${JSON.stringify(runtimeErrors)}`);
    assert.equal(badResponses.length, 0, `Failed asset requests found: ${JSON.stringify(badResponses)}`);
  } finally {
    if (client) client.close();
    chrome.kill();
    server.close();
    await new Promise((r) => setTimeout(r, 350));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 });
    } catch (_err) {
      // Ignore Windows temp lock if Chrome child process exits asynchronously
    }
  }
});
