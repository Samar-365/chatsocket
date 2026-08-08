const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const publicDir = path.join(__dirname, 'public');

function requestHandler(req, res) {
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    const filePath = path.join(publicDir, 'index.html');
    fs.readFile(filePath, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error');
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
}

function createChatServer({ port = Number(process.env.PORT) || 3000 } = {}) {
  const server = http.createServer(requestHandler);
  const wss = new WebSocketServer({ server });

  wss.on('connection', (socket) => {
    socket.on('message', (rawMessage) => {
      const message = rawMessage.toString();
      for (const client of wss.clients) {
        if (client.readyState === client.OPEN) {
          client.send(message);
        }
      }
    });
  });

  return {
    server,
    wss,
    start() {
      return new Promise((resolve) => {
        server.listen(port, () => resolve(server.address().port));
      });
    },
    stop() {
      return new Promise((resolve, reject) => {
        wss.close((wssErr) => {
          server.close((serverErr) => {
            if (wssErr || serverErr) {
              reject(wssErr || serverErr);
              return;
            }
            resolve();
          });
        });
      });
    },
  };
}

if (require.main === module) {
  const chatServer = createChatServer();
  chatServer.start().then((actualPort) => {
    // eslint-disable-next-line no-console
    console.log(`Chat server running on http://localhost:${actualPort}`);
  });
}

module.exports = { createChatServer };
