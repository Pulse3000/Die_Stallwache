import { strict as assert } from "node:assert";
import { test } from "node:test";
import { CAMERAS, fernHlsUrl } from "../lib/config.ts";

test("Dashboard-Kamerakonfiguration umfasst Stallwache LELA", () => {
  const lela = CAMERAS.find((camera) => camera.id === "stallwache_lela");

  assert.deepEqual(
    CAMERAS.map((camera) => camera.id),
    ["stallwache", "futterwache", "abkalbebox", "weidewache", "stallwache_lela"],
  );
  assert.deepEqual(
    lela && { name: lela.name, streamName: lela.streamName, ort: lela.ort },
    {
      name: "Stallwache LELA",
      streamName: process.env.NEXT_PUBLIC_STREAM_NAME_5?.trim() || "stallwache_lela",
      ort: "Stall (PTZ)",
    },
  );
  assert.equal(fernHlsUrl("stallwache_lela"), "/api/stallwache/fern/stream.m3u8?src=stallwache_lela");
});
