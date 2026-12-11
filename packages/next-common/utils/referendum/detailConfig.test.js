import { describe, expect, it } from "vitest";
import referendaPallets from "next-common/utils/referendum/pallets";
import { getReferendumDetailConfig } from "./detailConfig";

describe("getReferendumDetailConfig", () => {
  it.each([
    [
      referendaPallets.openGov,
      {
        apiPath: "gov2/referendums",
        section: "referenda",
        shareLabel: "Referendum",
        breadcrumb: {
          itemLabel: null,
          listLabel: "Referenda",
          listPath: "/referenda",
          showTrackId: false,
          tracksPath: "/referenda/tracks",
        },
        comments: {
          canSaveDefaultFilter: true,
          mode: "referendum",
          showDownVote: true,
          showDvTag: true,
          voteTagKind: "openGov",
        },
      },
    ],
    [
      referendaPallets.fellowship,
      {
        apiPath: "fellowship/referenda",
        section: "fellowship",
        shareLabel: "Fellowship referendum",
        breadcrumb: {
          itemLabel: "Referendum",
          listLabel: "Fellowship",
          listPath: "/fellowship",
          showTrackId: true,
          tracksPath: "/fellowship/tracks",
        },
        comments: {
          canSaveDefaultFilter: false,
          mode: "discussion",
          showDownVote: false,
          showDvTag: false,
          voteTagKind: "fellowship",
        },
      },
    ],
    [
      referendaPallets.ambassador,
      {
        apiPath: "ambassador/referenda",
        section: "ambassador",
        shareLabel: "Ambassador referendum",
        breadcrumb: {
          itemLabel: "Referendum",
          listLabel: "Ambassador",
          listPath: "/ambassador/referenda",
          showTrackId: true,
          tracksPath: "/ambassador/tracks",
        },
        comments: {
          canSaveDefaultFilter: false,
          mode: "discussion",
          showDownVote: false,
          showDvTag: false,
          voteTagKind: null,
        },
      },
    ],
  ])("provides detail config for %s", (pallet, expected) => {
    expect(getReferendumDetailConfig(pallet)).toMatchObject(expected);
  });

  it("rejects an unsupported referenda pallet", () => {
    expect(() => getReferendumDetailConfig("unknown")).toThrow(
      "Unknown referenda pallet: unknown",
    );
  });
});
