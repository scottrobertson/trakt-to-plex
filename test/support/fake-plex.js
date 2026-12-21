import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before } from "node:test";
import axios from "axios";

const TOKEN = "fake-token";

class FakePlex {
  constructor() {
    this.reset();
    this.server = http.createServer((req, res) => this.handle(req, res));
  }

  reset() {
    this.responses = {};
    this.markedAsWatched = [];
    this.addedToWatchlist = [];
  }

  respond(pathname, mediaContainer) {
    this.responses[pathname] = mediaContainer;
  }

  async start() {
    await new Promise((resolve) =>
      this.server.listen(0, "127.0.0.1", resolve)
    );
    this.url = `http://127.0.0.1:${this.server.address().port}`;
  }

  stop() {
    this.server.close();
    this.server.closeAllConnections();
  }

  handle(req, res) {
    const { pathname, searchParams } = new URL(req.url, this.url);

    if (searchParams.get("X-Plex-Token") !== TOKEN) {
      res.writeHead(401).end();
    } else if (pathname === "/:/scrobble") {
      this.markedAsWatched.push(searchParams.get("key"));
      res.end();
    } else if (pathname === "/actions/addToWatchlist" && req.method === "PUT") {
      this.addedToWatchlist.push(searchParams.get("ratingKey"));
      res.end();
    } else if (this.responses[pathname]) {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ MediaContainer: this.responses[pathname] }));
    } else {
      res.writeHead(404).end();
    }
  }
}

export const plex = new FakePlex();

// The app reads config.json from the current folder as soon as it's imported.
// Move to a temp folder so the tests never touch your real config.
const originalDir = process.cwd();
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "trakt-to-plex-"));
fs.writeFileSync(
  path.join(tempDir, "config.json"),
  JSON.stringify({ plexServer: "http://plex.test", plexToken: TOKEN })
);
process.chdir(tempDir);

// Send every request to the fake server, including the watchlist ones that
// normally go to plex.tv.
axios.interceptors.request.use((config) => {
  const { pathname, search } = new URL(config.url);
  config.url = `${plex.url}${pathname}${search}`;
  return config;
});

before(() => plex.start());

after(() => {
  plex.stop();
  process.chdir(originalDir);
  fs.rmSync(tempDir, { recursive: true });
});
