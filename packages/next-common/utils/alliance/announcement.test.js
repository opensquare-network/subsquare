import { expect, it } from "vitest";
import {
  announcementConfig,
  getAnnouncementId,
  isAnnouncementRemoved,
} from "./announcement";
import { announcementResource } from "./postResource";

const cid = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3pte2plg4rt7b34u4llx6faba";
const objectId = "631b005926905684f9e8b850";
const { capabilities } = announcementResource;

it.each([objectId, `0_${cid}`, `201_${cid}`])(
  "accepts announcement %s",
  (id) => {
    expect(announcementConfig.validateId(id)).toBe(true);
  },
);
it.each(["unknown", "123", cid, "0_", "4_a/b", "4_a_b"])(
  "rejects invalid route %s",
  (id) => {
    expect(announcementConfig.validateId(id)).toBe(false);
  },
);
it("resolves the same composite ID from the list and detail and falls back to the post ID", () => {
  expect(getAnnouncementId({ height: 0, cid, _id: objectId })).toBe(`0_${cid}`);
  expect(
    getAnnouncementId({ onchainData: { cid, indexer: { blockHeight: 0 } } }),
  ).toBe(`0_${cid}`);
  expect(getAnnouncementId({ _id: objectId, cid })).toBe(objectId);
  expect(getAnnouncementId({ height: 3 })).toBeNull();
});
it("uses the CID for a missing or malformed title and for breadcrumbs during loading", () => {
  const post = { title: [], onchainData: { cid } };
  expect(capabilities.getTitle(post)).toBe(cid);
  expect(capabilities.getTitle(null)).toBe("--");
  expect(capabilities.getBreadcrumbs(post)).toEqual([
    { content: "Alliance" },
    { content: "Announcements", path: "/alliance/announcements" },
    { content: "bafy...faba" },
  ]);
  expect(
    capabilities.getBreadcrumbs(null, { id: `0_${cid}` }).at(-1).content,
  ).toBe("bafy...faba");
  expect(
    capabilities.getBreadcrumbs(null, { id: objectId }).at(-1).content,
  ).toBe("631b...");
  expect(capabilities.getShareText({ ...post, title: " Update " })).toBe(
    `[polkadot] Alliance announcement #${cid}:Update`,
  );
});
it.each([
  { isFinal: true },
  { state: { state: "Removed" } },
  { state: { name: "Removed" } },
  { timeline: [{ method: "Removed" }] },
  { timeline: [{ name: "Removed" }] },
])("stops on %j", (onchainData) => {
  expect(isAnnouncementRemoved({ onchainData })).toBe(true);
});
it("does not end an announcement when the linked motion ends", () => {
  expect(
    isAnnouncementRemoved({
      onchainData: { state: { state: "Announced" }, motion: { isFinal: true } },
    }),
  ).toBe(false);
});
