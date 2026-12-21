// Import the fake first. It sets up the config that the app reads on import.
import { plex } from "./support/fake-plex.js";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  processMoviesWatchlist,
  processShowsWatchlist,
} from "../src/watchlist.js";

beforeEach(() => plex.reset());

test("adds missing movies, skipping listed and unmatched ones", async () => {
  plex.respond("/library/metadata/10/matches", {
    SearchResult: [{ guid: "plex://movie/listed" }],
  });
  plex.respond("/library/metadata/listed/userState", {
    UserState: { watchlistedAt: 1700000000 },
  });
  plex.respond("/library/metadata/30/matches", {
    SearchResult: [{ guid: "plex://movie/unlisted" }],
  });
  plex.respond("/library/metadata/unlisted/userState", { UserState: {} });
  const cache = { guids: { "tmdb://1": "10", "tmdb://3": "30" } };
  const movies = [
    { movie: { title: "Listed", year: 2001, ids: { tmdb: 1 } } },
    { movie: { title: "Not in Plex", year: 2002, ids: { tmdb: 2 } } },
    { movie: { title: "Unlisted", year: 2003, ids: { tmdb: 3 } } },
  ];

  await processMoviesWatchlist(cache, movies, false);

  assert.deepEqual(plex.addedToWatchlist, ["unlisted"]);
});

test("adds missing shows", async () => {
  plex.respond("/library/metadata/10/matches", {
    SearchResult: [{ guid: "plex://show/unlisted" }],
  });
  plex.respond("/library/metadata/unlisted/userState", { UserState: {} });
  const cache = { guids: { "tmdb://1": "10" } };
  const shows = [{ show: { title: "Show", year: 2001, ids: { tmdb: 1 } } }];

  await processShowsWatchlist(cache, shows, false);

  assert.deepEqual(plex.addedToWatchlist, ["unlisted"]);
});

test("dry run adds nothing", async () => {
  plex.respond("/library/metadata/10/matches", {
    SearchResult: [{ guid: "plex://movie/unlisted" }],
  });
  plex.respond("/library/metadata/unlisted/userState", { UserState: {} });
  const cache = { guids: { "tmdb://1": "10" } };
  const movies = [{ movie: { title: "Movie", year: 2001, ids: { tmdb: 1 } } }];
  const shows = [{ show: { title: "Show", year: 2001, ids: { tmdb: 1 } } }];

  await processMoviesWatchlist(cache, movies, true);
  await processShowsWatchlist(cache, shows, true);

  assert.deepEqual(plex.addedToWatchlist, []);
});
