// Import the fake first. It sets up the config that the app reads on import.
import { plex } from "./support/fake-plex.js";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { processMovies } from "../src/movies.js";

beforeEach(() => plex.reset());

test("marks unwatched movies, skipping watched and missing ones", async () => {
  const cache = {
    guids: { "imdb://tt1": "10", "imdb://tt3": "30" },
    watched: { 10: true },
  };
  const movies = [
    { movie: { title: "Watched", year: 2001, ids: { imdb: "tt1" } } },
    { movie: { title: "Not in Plex", year: 2002, ids: { imdb: "tt2" } } },
    { movie: { title: "Unwatched", year: 2003, ids: { imdb: "tt3" } } },
  ];

  await processMovies(cache, { title: "Movies" }, movies, false);

  assert.deepEqual(plex.markedAsWatched, ["30"]);
});

test("dry run marks nothing", async () => {
  const cache = { guids: { "imdb://tt1": "10" }, watched: {} };
  const movies = [
    { movie: { title: "Unwatched", year: 2001, ids: { imdb: "tt1" } } },
  ];

  await processMovies(cache, { title: "Movies" }, movies, true);

  assert.deepEqual(plex.markedAsWatched, []);
});
