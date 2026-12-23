import assert from "node:assert/strict";
import test from "node:test";
import { createAvatarPreview, validateAvatar } from "../avatar.validation.ts";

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

test("Ảnh có đuôi hợp lệ nhưng không giải mã được phải giải phóng URL tạm", async (t) => {
  const file = new File(["invalid"], "avatar.png", { type: "image/png" });
  const previous = globalThis.Image;
  globalThis.Image = class {
    async decode() { throw new Error("Invalid image"); }
  };
  t.after(() => {
    if (previous) globalThis.Image = previous;
    else delete globalThis.Image;
  });
  t.mock.method(URL, "createObjectURL", () => "blob:preview");
  const revoke = t.mock.method(URL, "revokeObjectURL", () => {});
  await assert.rejects(createAvatarPreview(file), /Không đọc được ảnh/);
  assert.deepEqual(revoke.mock.calls[0].arguments, ["blob:preview"]);
});
