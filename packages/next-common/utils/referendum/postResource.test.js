import { describe, expect, it } from "vitest";
import referendaPallets from "next-common/utils/referendum/pallets";
import { getReferendumDetailConfig } from "./detailConfig";
import createReferendumPostResource from "./postResource";

describe("createReferendumPostResource", () => {
  it.each(Object.values(referendaPallets))(
    "exposes the %s API and capabilities",
    (pallet) => {
      const config = getReferendumDetailConfig(pallet);

      const resource = createReferendumPostResource(config);
      const post = {
        referendumIndex: 7,
        title: "Test referendum",
      };

      expect(resource.apiPath).toBe(config.apiPath);
      expect(
        resource.capabilities.getStateArgs({
          onchainData: {
            state: { name: "Executed", args: { result: { err: "BadOrigin" } } },
          },
        }),
      ).toEqual({ isOk: false });
      expect(resource.capabilities.getTrackPath(0)).toBe(
        `${config.breadcrumb.tracksPath}/0`,
      );
      expect(resource.capabilities.comments).toBe(config.comments);
      expect(resource.capabilities.section).toBe(config.section);
      expect(resource.capabilities.getTitle(post)).toBe("Test referendum");
      expect(resource.capabilities.getShareText(post)).toBe(
        `[polkadot] ${config.shareLabel} #7:Test referendum`,
      );
    },
  );

  it.each(["", "   ", ["legacy"], { text: "legacy" }, 42])(
    "falls back to the track and index for detail and share titles with %j",
    (title) => {
      const resource = createReferendumPostResource(
        getReferendumDetailConfig(referendaPallets.openGov),
      );
      const post = {
        referendumIndex: 7,
        title,
        onchainData: { trackInfo: { name: "root" } },
      };

      expect(resource.capabilities.getTitle(post)).toBe("[Root] Referendum #7");
      expect(resource.capabilities.getShareText(post)).toBe(
        "[polkadot] Referendum #7:[Root] Referendum #7",
      );
    },
  );
});
