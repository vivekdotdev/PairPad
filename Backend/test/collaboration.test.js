import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import * as Y from 'yjs';
import { SocketIOProvider } from 'y-socket.io';

async function waitFor(predicate, description) {
  for (let i = 0; i < 80; i++) {
    if (await predicate()) return;
    await delay(50);
  }
  assert.fail(`Timed out waiting for ${description}`);
}

test('two peers sync edits and presence, while another room keeps its own document', { timeout: 15_000 }, async (t) => {
  const server = spawn(process.execPath, ['server.js'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  server.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
  server.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  t.after(() => {
    if (server.exitCode === null && server.signalCode === null) server.kill();
  });
  let url;
  await waitFor(async () => {
    if (server.exitCode !== null || server.signalCode !== null) {
      assert.fail(`PairPad server exited: ${stderr.trim()}`);
    }
    const port = stdout.match(/PairPad listening on port (\d+)/)?.[1];
    if (!port) return false;
    url = `http://127.0.0.1:${port}`;
    try { return (await fetch(`${url}/health`, { signal: AbortSignal.timeout(500) })).ok; }
    catch { return false; }
  }, 'the health endpoint');

  const peer = (room, name) => {
    const doc = new Y.Doc();
    const provider = new SocketIOProvider(url, room, doc, { autoConnect: false, disableBc: true }, { reconnection: false });
    t.after(() => {
      provider.socket.disconnect();
      provider.destroy();
      doc.destroy();
    });
    provider.awareness.setLocalStateField('user', { name });
    provider.connect();
    return { text: doc.getText('monaco'), provider };
  };
  const fern = peer('demo-together', 'Demo Fern');
  const pebble = peer('demo-together', 'Demo Pebble');
  const cloud = peer('demo-separate', 'Demo Cloud');
  await waitFor(() => [fern, pebble, cloud].every(({ provider }) => provider.synced), 'all clients to sync');

  await waitFor(() => Array.from(fern.provider.awareness.getStates().values())
    .some(state => state.user?.name === 'Demo Pebble'), 'the second peer’s presence');
  assert.equal(Array.from(fern.provider.awareness.getStates().values())
    .some(state => state.user?.name === 'Demo Cloud'), false);

  cloud.text.insert(0, '// separate document');
  fern.text.insert(0, 'const total = 2;');
  await waitFor(() => pebble.text.toString() === 'const total = 2;', 'the first edit to reach the second peer');
  pebble.text.insert(pebble.text.length, '\nconsole.log(total);');
  await waitFor(() => fern.text.toString() === 'const total = 2;\nconsole.log(total);', 'the return edit');
  assert.equal(cloud.text.toString(), '// separate document');
});
