const test = require('node:test');
const assert = require('node:assert/strict');
const { WebSocket } = require('ws');
const { createChatServer } = require('../server');

function waitForOpen(socket) {
  return new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  });
}

function waitForMessage(socket) {
  return new Promise((resolve, reject) => {
    socket.once('message', (message) => resolve(message.toString()));
    socket.once('error', reject);
  });
}

test('broadcasts incoming messages to all connected clients', async () => {
  const chatServer = createChatServer({ port: 0 });
  const port = await chatServer.start();

  const first = new WebSocket(`ws://127.0.0.1:${port}`);
  const second = new WebSocket(`ws://127.0.0.1:${port}`);

  await Promise.all([waitForOpen(first), waitForOpen(second)]);

  const firstMessage = waitForMessage(first);
  const secondMessage = waitForMessage(second);

  first.send('hello world');

  assert.equal(await firstMessage, 'hello world');
  assert.equal(await secondMessage, 'hello world');

  first.close();
  second.close();
  await chatServer.stop();
});
