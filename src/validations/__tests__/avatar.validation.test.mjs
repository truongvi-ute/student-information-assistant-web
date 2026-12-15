import assert from "node:assert/strict";
import test from "node:test";
import { validateAvatar } from "../avatar.validation.ts";

test("Accepts JPG, JPEG and PNG including the 2 MiB boundary", () => {
  for (const name of ["me.JPG", "me.jpeg", "me.png"]) {
    assert.equal(validateAvatar(new File([new Uint8Array(2097152)], name)), null);
  }
});

test("Rejects empty, oversized and mismatched files", () => {
  for (const file of [
    new File([], "me.png"),
    new File([new Uint8Array(2097153)], "me.jpg"),
    new File(["x"], "me.gif"),
    new File(["x"], "me.jpg", { type: "image/png" }),
  ]) assert.ok(validateAvatar(file));
});
