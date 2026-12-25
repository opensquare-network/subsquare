import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(async () => ({ result: { items: [] } })),
}));

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: mocks.fetch },
}));

import { fetchReferendaDelegates } from "next-common/store/reducers/referenda/delegates";

beforeEach(() => {
  mocks.fetch.mockClear();
});

describe("referenda delegate backend request", () => {
  it("maps participation sorting to the backend field", async () => {
    await fetchReferendaDelegates("participation", 3, 18)(vi.fn());

    expect(mocks.fetch).toHaveBeenCalledWith("delegation/referenda/delegates", {
      sort: "participation_rate",
      page: 3,
      pageSize: 18,
    });
  });
});
