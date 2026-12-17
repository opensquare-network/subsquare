import { describe, expect, it } from "vitest";
import { DEPOSIT_QUERY_STATUS as STATUS } from "./useDepositQuery";
import { getDepositsCount } from "./count";

function success(data) {
  return { status: STATUS.SUCCESS, data, error: null, retry: () => {} };
}

function idle() {
  return { status: STATUS.IDLE, data: null, error: null, retry: () => {} };
}

function loading() {
  return { status: STATUS.LOADING, data: null, error: null, retry: () => {} };
}

function failed() {
  return {
    status: STATUS.ERROR,
    data: null,
    error: new Error("failed"),
    retry: () => {},
  };
}

function deposits(overrides = {}) {
  return {
    referenda: success({
      submissionDeposits: [{ referendumIndex: 1 }],
      decisionDeposits: [{ referendumIndex: 2 }, { referendumIndex: 3 }],
    }),
    fellowship: success({
      submissionDeposits: [],
      decisionDeposits: [{ referendumIndex: 4 }],
    }),
    democracy: success([{ proposalIndex: 1 }, { proposalIndex: 2 }]),
    treasury: success({
      proposalDeposits: [{ proposalIndex: 1 }],
      bountyBonds: [{ proposalIndex: 2 }, { proposalIndex: 3 }],
      bountyCuratorDeposits: [{ proposalIndex: 4 }],
      tipDeposits: [],
    }),
    preimage: success({
      items: Array.from({ length: 10 }, (_, index) => ({ hash: `0x${index}` })),
      total: 12,
    }),
    identity: success({ depositsCount: 2 }),
    proxy: success({ items: [{ delegatee: "x" }], total: 1, balance: 10 }),
    ...overrides,
  };
}

describe("getDepositsCount", () => {
  it("counts every source including the full preimage total", () => {
    expect(getDepositsCount(deposits())).toBe(25);
  });

  it("returns null until every source has settled successfully", () => {
    expect(getDepositsCount(deposits({ referenda: idle() }))).toBeNull();
    expect(getDepositsCount(deposits({ treasury: loading() }))).toBeNull();
    expect(getDepositsCount(deposits({ proxy: failed() }))).toBeNull();
  });

  it("falls back to the proxy item list when total is missing", () => {
    const value = deposits({
      preimage: success({ items: [], total: 0 }),
      identity: success({ depositsCount: 0 }),
      proxy: success({ items: [{}, {}] }),
    });
    expect(getDepositsCount(value)).toBe(12);
  });
});
