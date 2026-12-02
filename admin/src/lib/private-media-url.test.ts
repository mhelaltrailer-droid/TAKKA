import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isPrivateStoredUrl,
  isSafeObjectKey,
  normalizeDocumentFileUrl,
  parsePrivateObjectKey,
  toClientDocumentUrl,
  toClientPrivateUrl,
  toPrivateLocator,
} from "./private-media-url";

const KEY = "documents/clh0owner123/11111111-2222-4333-8444-555555555555.jpg";

describe("private media locators", () => {
  it("round-trips a stored locator and the https stand-in used by existing apps", () => {
    const locator = toPrivateLocator(KEY);
    assert.equal(locator, `r2-private:${KEY}`);
    assert.equal(parsePrivateObjectKey(locator), KEY);

    const clientUrl = toClientPrivateUrl(KEY);
    assert.equal(
      clientUrl,
      "https://r2-private.takka.local/documents/clh0owner123/11111111-2222-4333-8444-555555555555.jpg",
    );
    assert.equal(parsePrivateObjectKey(clientUrl), KEY);
    assert.equal(parsePrivateObjectKey(`  ${clientUrl}  `), KEY);
    assert.equal(isPrivateStoredUrl(locator), true);
    assert.equal(isPrivateStoredUrl(clientUrl), true);
  });

  it("normalizes either client form to a locator and leaves public URLs alone", () => {
    assert.equal(normalizeDocumentFileUrl(toClientPrivateUrl(KEY)), `r2-private:${KEY}`);
    assert.equal(normalizeDocumentFileUrl(`r2-private:${KEY}`), `r2-private:${KEY}`);
    assert.equal(
      normalizeDocumentFileUrl("https://pub-35d18718f36741e68738b3fd193e189e.r2.dev/kitchens/a/b.jpg"),
      "https://pub-35d18718f36741e68738b3fd193e189e.r2.dev/kitchens/a/b.jpg",
    );
    assert.equal(toClientDocumentUrl(`r2-private:${KEY}`), toClientPrivateUrl(KEY));
    assert.equal(
      toClientDocumentUrl("https://cdn.example/id.jpg"),
      "https://cdn.example/id.jpg",
    );
  });

  it("rejects path tricks and public http URLs", () => {
    assert.equal(isSafeObjectKey("../secrets/id.jpg"), false);
    assert.equal(isSafeObjectKey("documents//uuid.jpg"), false);
    assert.equal(isSafeObjectKey("documents"), false);
    assert.equal(parsePrivateObjectKey("r2-private:../etc/passwd"), null);
    assert.equal(parsePrivateObjectKey("r2-private:/documents/a/b.jpg"), "documents/a/b.jpg");
    assert.equal(
      parsePrivateObjectKey("https://pub-35d18718f36741e68738b3fd193e189e.r2.dev/kitchens/a/b.jpg"),
      null,
    );
    assert.equal(isPrivateStoredUrl(""), false);
    assert.equal(isPrivateStoredUrl("https://example.com/photo.jpg"), false);
  });
});
