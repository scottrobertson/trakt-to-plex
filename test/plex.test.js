// Import the fake first. It sets up the config that the app reads on import.
import { plex } from "./support/fake-plex.js";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  buildPlexSectionCache,
  findPlexIdFromGuid,
  loadSections,
} from "../src/plex.js";

beforeEach(() => plex.reset());

test("loads sections by title", async () => {
  plex.respond("/library/sections", {
    Directory: [
      { title: "Movies", key: "1", type: "movie" },
      { title: "TV Shows", key: "2", type: "show" },
    ],
  });

  assert.deepEqual(await loadSections(), {
    Movies: { title: "Movies", key: "1", type: "movie" },
    "TV Shows": { title: "TV Shows", key: "2", type: "show" },
  });
});

test("matches Plex items on IMDb, TMDB and TVDB ids", async () => {
  plex.respond("/library/sections/1/all", {
    Metadata: [
      { ratingKey: "10", type: "movie", Guid: [{ id: "imdb://tt1" }] },
      { ratingKey: "20", type: "movie", Guid: [{ id: "tmdb://2" }] },
      { ratingKey: "30", type: "movie", Guid: [{ id: "tvdb://3" }] },
      { ratingKey: "40", type: "movie" },
    ],
  });

  const cache = await buildPlexSectionCache({ key: "1" });

  assert.equal(findPlexIdFromGuid(cache, { trakt: 9, imdb: "tt1" }), "10");
  assert.equal(findPlexIdFromGuid(cache, { trakt: 9, tmdb: 2 }), "20");
  assert.equal(findPlexIdFromGuid(cache, { trakt: 9, tvdb: 3 }), "30");
  assert.equal(findPlexIdFromGuid(cache, { trakt: 9, imdb: "tt404" }), null);
});

test("only counts a show as watched when every episode is", async () => {
  plex.respond("/library/sections/2/all", {
    Metadata: [
      { ratingKey: "10", type: "show", viewedLeafCount: 5, leafCount: 5 },
      { ratingKey: "20", type: "show", viewedLeafCount: 4, leafCount: 5 },
    ],
  });

  const cache = await buildPlexSectionCache({ key: "2" });

  assert.deepEqual(cache.watched, { 10: true });
});
