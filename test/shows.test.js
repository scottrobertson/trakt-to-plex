// Import the fake first. It sets up the config that the app reads on import.
import { plex } from "./support/fake-plex.js";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { processShows } from "../src/shows.js";

beforeEach(() => plex.reset());

test("only marks unwatched episodes that were watched on Trakt", async () => {
  plex.respond("/library/metadata/10/children", {
    Metadata: [
      { index: 1, key: "/season/1", viewedLeafCount: 2, leafCount: 2 },
      { index: 2, key: "/season/2", viewedLeafCount: 1, leafCount: 3 },
    ],
  });
  plex.respond("/season/1", {
    Metadata: [{ index: 1, ratingKey: "101", viewCount: 0 }],
  });
  plex.respond("/season/2", {
    Metadata: [
      { index: 1, ratingKey: "201", viewCount: 1 },
      { index: 2, ratingKey: "202" },
      { index: 3, ratingKey: "203" },
    ],
  });
  const cache = {
    guids: { "tvdb://1": "10" },
    keys: { 10: "/library/metadata/10/children" },
    watched: {},
  };
  const shows = [
    {
      show: { title: "Show", year: 2001, ids: { tvdb: 1 } },
      seasons: [
        { number: 1, episodes: [{ number: 1 }] },
        // Episode 9 isn't in Plex, and episode 3 hasn't been watched on Trakt.
        { number: 2, episodes: [{ number: 1 }, { number: 9 }, { number: 2 }] },
        // Season 3 isn't in Plex.
        { number: 3, episodes: [{ number: 1 }] },
      ],
    },
  ];

  await processShows(cache, { title: "TV Shows" }, shows, false);

  assert.deepEqual(plex.markedAsWatched, ["202"]);
});

test("carries on after shows that are missing or fully watched", async () => {
  plex.respond("/library/metadata/30/children", {
    Metadata: [{ index: 1, key: "/season/1", viewedLeafCount: 0, leafCount: 1 }],
  });
  plex.respond("/season/1", { Metadata: [{ index: 1, ratingKey: "301" }] });
  const cache = {
    guids: { "tvdb://1": "10", "tvdb://3": "30" },
    keys: {
      10: "/library/metadata/10/children",
      30: "/library/metadata/30/children",
    },
    watched: { 10: true },
  };
  const seasons = [{ number: 1, episodes: [{ number: 1 }] }];
  const shows = [
    { show: { title: "Watched", year: 2001, ids: { tvdb: 1 } }, seasons },
    { show: { title: "Not in Plex", year: 2002, ids: { tvdb: 2 } }, seasons },
    { show: { title: "Unwatched", year: 2003, ids: { tvdb: 3 } }, seasons },
  ];

  await processShows(cache, { title: "TV Shows" }, shows, false);

  assert.deepEqual(plex.markedAsWatched, ["301"]);
});

test("dry run marks nothing", async () => {
  plex.respond("/library/metadata/10/children", {
    Metadata: [{ index: 1, key: "/season/1", viewedLeafCount: 0, leafCount: 1 }],
  });
  plex.respond("/season/1", { Metadata: [{ index: 1, ratingKey: "101" }] });
  const cache = {
    guids: { "tvdb://1": "10" },
    keys: { 10: "/library/metadata/10/children" },
    watched: {},
  };
  const shows = [
    {
      show: { title: "Show", year: 2001, ids: { tvdb: 1 } },
      seasons: [{ number: 1, episodes: [{ number: 1 }] }],
    },
  ];

  await processShows(cache, { title: "TV Shows" }, shows, true);

  assert.deepEqual(plex.markedAsWatched, []);
});
