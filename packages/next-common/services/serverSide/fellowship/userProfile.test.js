import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { fetchCollectiveUserProfileProps } from "./userProfile";

const fellowshipMembersApiUri = "fellowship/members";
const fellowshipCoreFeedsApiUri = "fellowship/core/feeds";
const fellowshipParamsApi = "fellowship/params";
const fellowshipReferendaMaxIndexApi = "fellowship/referenda/max-index";
const fellowshipMemberLastSalaryPaymentApi = (id) =>
  `fellowship/salary/address/${id}/last_payment`;
const fellowshipMemberHeatmapApi = (id) =>
  `fellowship/referenda/members/${id}/heatmap`;
const fellowshipMemberActiveEvidenceApi = (id) =>
  `fellowship/members/${id}/evidences/active`;

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  defaultPageSize: 10,
  EmptyList: { items: [], total: 0 },
}));
vi.mock("next-common/services/url", () => ({
  fellowshipMembersApiUri: "fellowship/members",
  fellowshipCoreFeedsApiUri: "fellowship/core/feeds",
  fellowshipParamsApi: "fellowship/params",
  fellowshipReferendaMaxIndexApi: "fellowship/referenda/max-index",
  fellowshipMemberLastSalaryPaymentApi: (id) =>
    `fellowship/salary/address/${id}/last_payment`,
  fellowshipMemberHeatmapApi: (id) =>
    `fellowship/referenda/members/${id}/heatmap`,
  fellowshipMemberActiveEvidenceApi: (id) =>
    `fellowship/members/${id}/evidences/active`,
  ambassadorMembersApiUri: "ambassador/members",
  ambassadorCoreFeedsApiUri: "ambassador/core/feeds",
  ambassadorParamsApi: "ambassador/params",
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ modules: { fellowship: true, ambassador: true } }),
}));
vi.mock("next-common/utils/mixedChainUtil", () => ({
  tryConvertToSubstrateAddress: (id) => id,
}));

beforeEach(() => {
  vi.resetAllMocks();
});

it("loads members, feeds and active fellowship tab props concurrently", async () => {
  const pending = new Map();
  backendApi.fetch.mockImplementation((path) => {
    const deferred = Promise.withResolvers();
    pending.set(path, deferred);
    return deferred.promise;
  });

  const id = "addr-a";
  const promise = fetchCollectiveUserProfileProps(id, "fellowship", {
    active: true,
    page: 2,
  });

  expect([...pending.keys()]).toEqual(
    expect.arrayContaining([
      fellowshipMembersApiUri,
      fellowshipCoreFeedsApiUri,
      fellowshipParamsApi,
      fellowshipReferendaMaxIndexApi,
      fellowshipMemberLastSalaryPaymentApi(id),
      fellowshipMemberHeatmapApi(id),
      fellowshipMemberActiveEvidenceApi(id),
    ]),
  );

  pending.get(fellowshipMembersApiUri).resolve({ result: [{ address: id }] });
  pending
    .get(fellowshipCoreFeedsApiUri)
    .resolve({ result: { items: [], total: 0 } });
  pending.get(fellowshipParamsApi).resolve({ result: { activeSalary: [] } });
  pending
    .get(fellowshipReferendaMaxIndexApi)
    .resolve({ result: { maxReferendumIndex: 9 } });
  pending
    .get(fellowshipMemberLastSalaryPaymentApi(id))
    .resolve({ result: { amount: "1" } });
  pending
    .get(fellowshipMemberHeatmapApi(id))
    .resolve({ result: { heatmap: [] } });
  pending
    .get(fellowshipMemberActiveEvidenceApi(id))
    .resolve({ result: [{ hash: "0x1" }] });

  await expect(promise).resolves.toEqual({
    fellowshipMembers: [{ address: id }],
    fellowshipFeeds: { items: [], total: 0 },
    fellowshipParams: { activeSalary: [] },
    fellowshipReferendaMaxIndex: 9,
    lastSalaryPayment: { amount: "1" },
    fellowshipMemberHeatmap: { heatmap: [] },
    fellowshipMemberActiveEvidence: [{ hash: "0x1" }],
  });
});

it("only loads members and feeds when the fellowship tab is not active", async () => {
  backendApi.fetch.mockImplementation(async (path) => {
    if (path === fellowshipMembersApiUri) return { result: [] };
    if (path === fellowshipCoreFeedsApiUri) {
      return { result: { items: [], total: 0 } };
    }
    return { result: null };
  });

  const result = await fetchCollectiveUserProfileProps("addr-a", "fellowship");

  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(backendApi.fetch).toHaveBeenCalledWith(fellowshipMembersApiUri);
  expect(backendApi.fetch).toHaveBeenCalledWith(
    fellowshipCoreFeedsApiUri,
    expect.objectContaining({ page: 1, who: "addr-a" }),
  );
  expect(result).toEqual({
    fellowshipMembers: [],
    fellowshipFeeds: { items: [], total: 0 },
  });
});
