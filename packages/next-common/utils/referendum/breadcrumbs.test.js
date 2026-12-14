import { describe, expect, it } from "vitest";
import referendaPallets from "next-common/utils/referendum/pallets";
import { getReferendumDetailConfig } from "./detailConfig";
import getReferendumBreadcrumbs from "./breadcrumbs";

describe("getReferendumBreadcrumbs", () => {
  it.each([
    [
      referendaPallets.openGov,
      "Referenda",
      "/referenda",
      "Root",
      "/referenda/tracks/0",
      null,
    ],
    [
      referendaPallets.fellowship,
      "Fellowship",
      "/fellowship",
      "[0] Root",
      "/fellowship/tracks/0",
      "Referendum",
    ],
    [
      referendaPallets.ambassador,
      "Ambassador",
      "/ambassador/referenda",
      "[0] Root",
      "/ambassador/tracks/0",
      "Referendum",
    ],
  ])(
    "builds breadcrumbs for %s",
    (pallet, listLabel, listPath, trackLabel, trackPath, itemLabel) => {
      const config = getReferendumDetailConfig(pallet);

      expect(
        getReferendumBreadcrumbs(
          config,
          { referendumIndex: 7 },
          {
            id: "7",
            track: { id: 0, name: "root" },
          },
        ),
      ).toEqual([
        { content: listLabel, path: listPath },
        { content: trackLabel, path: trackPath },
        {
          content: "#7",
          itemLabel,
          hideItemLabelOnMobile: pallet !== referendaPallets.openGov,
        },
      ]);
    },
  );

  it("supports an unfinalized referendum without track information", () => {
    const config = getReferendumDetailConfig(referendaPallets.ambassador);

    expect(
      getReferendumBreadcrumbs(config, null, {
        id: "9",
        track: null,
      }),
    ).toEqual([
      { content: "Ambassador", path: "/ambassador/referenda" },
      {
        content: "#9",
        itemLabel: "Referendum",
        hideItemLabelOnMobile: true,
      },
    ]);
  });
});
