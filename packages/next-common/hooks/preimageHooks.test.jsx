// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { BN } from "@polkadot/util";
import { Option, TypeRegistry } from "@polkadot/types";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";

const context = vi.hoisted(() => ({
  api: null,
  trigger: 0,
  papi: { api: null, client: null, blockHash: null },
}));

vi.mock("react-redux", () => ({ useSelector: () => context.trigger }));
vi.mock("next-common/store/reducers/preImagesSlice", () => ({
  preImagesTriggerSelector: vi.fn(),
}));
vi.mock("next-common/context/api", () => ({
  useContextApi: () => context.api,
}));
vi.mock("next-common/context/chain", () => ({ useChainSettings: () => ({}) }));
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => context.papi,
}));
vi.mock("next-common/utils/papi/getCachedMetadata", () => ({
  getCachedMetadata: vi.fn(async () => null),
}));

const usePreimage = (await import("./usePreimageNew")).default;
const useOldPreimage = (await import("./useOldPreimageNew")).default;
const usePreimagePapi = (await import("./usePreimagePapiNew")).default;
const useOldPreimagePapi = (await import("./useOldPreimagePapiNew")).default;

global.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

beforeEach(() => {
  context.api = null;
  context.trigger = 0;
  context.papi = { api: null, client: null, blockHash: null };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function Probe({ hook, args, onState }) {
  onState(hook(...args));
  return null;
}

async function renderHook(hook, args = []) {
  const renders = [];
  const onState = (state) => renders.push(state);

  const render = async (nextArgs) => {
    await act(async () => {
      root.render(<Probe hook={hook} args={nextArgs} onState={onState} />);
    });
  };

  await render(args);

  return {
    renders,
    latest: () => renders[renders.length - 1],
    rerender: render,
  };
}

async function renderTwins(hook, hash) {
  const statesA = [];
  const statesB = [];
  const onA = (state) => statesA.push(state);
  const onB = (state) => statesB.push(state);

  await act(async () => {
    root.render(
      <>
        <Probe hook={hook} args={[hash]} onState={onA} />
        <Probe hook={hook} args={[hash]} onState={onB} />
      </>,
    );
  });

  return {
    a: () => statesA[statesA.length - 1],
    b: () => statesB[statesB.length - 1],
  };
}

async function flush() {
  for (let i = 0; i < 10; i += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

function option(status) {
  return { unwrapOr: () => status };
}

function newRequestedStatus({
  len = 2,
  count = 1,
  ticket = ["0xalice", "100"],
} = {}) {
  return option({
    isRequested: true,
    isUnrequested: false,
    asRequested: {
      count: { toNumber: () => count },
      maybeTicket: { unwrapOr: () => ticket },
      maybeLen: { unwrapOr: () => new BN(len) },
    },
  });
}

function newUnrequestedStatus({ len = 2, ticket = ["0xbob", "200"] } = {}) {
  return option({
    isRequested: false,
    isUnrequested: true,
    asUnrequested: {
      ticket,
      len: new BN(len),
    },
  });
}

function oldRequestedStatus({
  len = 2,
  count = 1,
  deposit = ["0xalice", "100"],
} = {}) {
  return option({
    isRequested: true,
    isUnrequested: false,
    asRequested: {
      count: { toNumber: () => count },
      deposit: { unwrapOr: () => deposit },
      len: { unwrapOr: () => new BN(len) },
    },
  });
}

function createLegacyApi({
  requestStatus,
  oldStatus,
  preimageForBytes = new Uint8Array([1, 2]),
} = {}) {
  const requestStatusFor = vi.fn(async () =>
    requestStatus === undefined ? option(null) : requestStatus,
  );
  const statusFor = vi.fn(async () =>
    oldStatus === undefined ? option(null) : oldStatus,
  );
  const preimageFor = vi.fn(async () => preimageForBytes);
  preimageFor.creator = { meta: { type: { isMap: false } } };
  const createType = vi.fn(() => ({ encodedLength: 2 }));

  return {
    registry: {
      createType,
      lookup: { getTypeDef: vi.fn(() => ({ type: "H256" })) },
    },
    query: {
      preimage: {
        requestStatusFor,
        statusFor,
        preimageFor,
      },
    },
  };
}

function createPapiApi({ requestStatus, statusFor, bytes } = {}) {
  return {
    query: {
      Preimage: {
        RequestStatusFor: {
          getValue: vi.fn(async () => requestStatus ?? null),
        },
        StatusFor: {
          getValue: vi.fn(async () => statusFor ?? null),
        },
        PreimageFor: {
          getValue: vi.fn(async () =>
            bytes ? { asBytes: () => bytes } : null,
          ),
        },
      },
    },
  };
}

describe.each([
  ["requestStatusFor", usePreimage, "ticket"],
  ["statusFor", useOldPreimage, "deposit"],
])("Polkadot.js %s", (storage, hook, field) => {
  it("skips the byte lookup when status is absent", async () => {
    const api = createLegacyApi();
    context.api = api;
    const { latest } = await renderHook(hook, ["0xhash"]);
    expect(api.query.preimage[storage]).toHaveBeenCalledWith("0xhash");
    expect(api.query.preimage.preimageFor).not.toHaveBeenCalled();
    expect(latest()).toEqual([
      expect.objectContaining({ status: null }),
      true,
      false,
      null,
    ]);
  });

  it("reads optional deposits using the historical hash-only key", async () => {
    const api = createLegacyApi({ preimageForBytes: null });
    context.api = api;
    const { preimage } = api.query;
    preimage.preimageFor.creator.meta.type = { isMap: true, asMap: { key: 1 } };
    const registry = new TypeRegistry();
    preimage[storage]
      .mockResolvedValueOnce(
        option({
          isUnrequested: true,
          asUnrequested: new Option(registry, "(u32,u32)", [3, 42]),
        }),
      )
      .mockResolvedValueOnce(
        option({
          isRequested: true,
          asRequested: new Option(registry, "u32"),
        }),
      );
    const { latest, rerender } = await renderHook(hook, ["0xfirst"]);
    expect(preimage.preimageFor).toHaveBeenCalledWith("0xfirst");
    expect(latest()[0][field].who).toBe("3");
    expect(latest()[0][field].amount.toNumber()).toBe(42);
    expect(latest()[0].proposalWarning).toBe("No preimage bytes found");
    expect(latest().slice(1)).toEqual([true, true, null]);
    await rerender(["0xsecond"]);
    expect(latest()[0].statusName).toBe("requested");
    expect(latest()[0][field]).toBeUndefined();
  });

  it("uses the registry for inline calls and ignores a superseded status", async () => {
    const api = createLegacyApi();
    context.api = api;
    const pending = deferred();
    api.query.preimage[storage].mockReturnValueOnce(pending.promise);
    api.registry.hash = () => new Uint8Array([1]);
    api.registry.createType.mockImplementationOnce(() => {
      throw new Error("bad call");
    });
    const { latest, rerender } = await renderHook(hook, ["0x01"]);
    await rerender([
      { isInline: true, asInline: { toU8a: () => new Uint8Array([1, 2]) } },
    ]);
    await act(async () => pending.resolve(newUnrequestedStatus()));
    expect(api.query.preimage[storage]).toHaveBeenCalledTimes(1);
    expect(api.query.preimage.preimageFor).not.toHaveBeenCalled();
    expect(latest()[0].proposalHash).toBe("0x01");
    expect(latest()[0].proposalError).toMatch(/Unable to decode/);
    expect(latest().slice(1)).toEqual([true, true, null]);
  });
});

describe("usePreimageNew", () => {
  it("starts loading and reads status, bytes and decoded call", async () => {
    const pending = deferred();
    const api = createLegacyApi({ requestStatus: newRequestedStatus() });
    api.query.preimage.requestStatusFor.mockReturnValueOnce(pending.promise);
    context.api = api;

    const { latest } = await renderHook(usePreimage, ["0xhash"]);
    expect(latest()).toEqual([{}, false, false, null]);

    await act(async () => {
      pending.resolve(newRequestedStatus());
    });
    await flush();

    const [preimage, isStatusLoaded, isPreimageLoaded, error] = latest();
    expect(error).toBeNull();
    expect(isStatusLoaded).toBe(true);
    expect(isPreimageLoaded).toBe(true);
    expect(preimage.statusName).toBe("requested");
    expect(preimage.ticket).toEqual({ who: "0xalice", amount: "100" });
    expect(preimage.proposalLength.toNumber()).toBe(2);
    expect(preimage.proposal).toEqual({ encodedLength: 2 });
    expect(api.query.preimage.requestStatusFor).toHaveBeenCalledWith("0xhash");
    expect(api.query.preimage.preimageFor).toHaveBeenCalledWith([
      "0xhash",
      expect.anything(),
    ]);
  });

  it("shares one chain read between duplicate mounted consumers", async () => {
    const api = createLegacyApi({
      requestStatus: newUnrequestedStatus(),
    });
    context.api = api;

    const twins = await renderTwins(usePreimage, "0xhash");
    await flush();

    expect(api.query.preimage.requestStatusFor).toHaveBeenCalledTimes(1);
    expect(api.query.preimage.preimageFor).toHaveBeenCalledTimes(1);
    expect(twins.a()[0].statusName).toBe("unrequested");
    expect(twins.b()[0].statusName).toBe("unrequested");
    expect(twins.a()[2]).toBe(true);
    expect(twins.b()[2]).toBe(true);
  });

  it("does not reuse a cached result after the API instance changes", async () => {
    const firstApi = createLegacyApi({
      requestStatus: newUnrequestedStatus({ ticket: ["0xalice", "1"] }),
    });
    context.api = firstApi;

    const { latest, rerender } = await renderHook(usePreimage, ["0xhash"]);
    await flush();
    expect(latest()[0].statusName).toBe("unrequested");

    const secondApi = createLegacyApi({
      requestStatus: newRequestedStatus({ ticket: ["0xbob", "2"] }),
    });
    context.api = secondApi;
    await rerender(["0xhash"]);
    await flush();

    expect(secondApi.query.preimage.requestStatusFor).toHaveBeenCalledWith(
      "0xhash",
    );
    expect(latest()[0].statusName).toBe("requested");
    expect(latest()[0].ticket).toEqual({ who: "0xbob", amount: "2" });
  });

  it("reports request failures separately from an empty status", async () => {
    const api = createLegacyApi();
    api.query.preimage.requestStatusFor.mockRejectedValueOnce(
      new Error("RPC unavailable"),
    );
    context.api = api;

    const { latest } = await renderHook(usePreimage, ["0xhash"]);
    await flush();

    const [preimage, isStatusLoaded, isPreimageLoaded, error] = latest();
    expect(preimage).toEqual({});
    expect(isStatusLoaded).toBe(false);
    expect(isPreimageLoaded).toBe(false);
    expect(error?.message).toBe("RPC unavailable");
  });

  it("ignores a stale response after switching preimage hashes", async () => {
    const first = deferred();
    const second = deferred();
    const api = createLegacyApi();
    api.query.preimage.requestStatusFor.mockImplementation((hash) =>
      hash === "0xfirst" ? first.promise : second.promise,
    );
    context.api = api;

    const { latest, rerender } = await renderHook(usePreimage, ["0xfirst"]);
    await rerender(["0xsecond"]);
    await act(async () => {
      second.resolve(newUnrequestedStatus({ ticket: ["0xsecond", "2"] }));
    });
    await flush();
    expect(latest()[0].ticket.who).toBe("0xsecond");

    await act(async () => {
      first.resolve(newUnrequestedStatus({ ticket: ["0xfirst", "1"] }));
    });
    await flush();
    expect(latest()[0].ticket.who).toBe("0xsecond");
    expect(api.query.preimage.requestStatusFor).toHaveBeenCalledTimes(2);
  });
});

describe("useOldPreimageNew", () => {
  it("reads statusFor deposit data", async () => {
    const api = createLegacyApi({
      oldStatus: oldRequestedStatus({
        deposit: ["0xcarol", "300"],
      }),
    });
    context.api = api;

    const { latest } = await renderHook(useOldPreimage, ["0xoldhash"]);
    await flush();

    const [preimage, isStatusLoaded, isPreimageLoaded, error] = latest();
    expect(error).toBeNull();
    expect(isStatusLoaded).toBe(true);
    expect(isPreimageLoaded).toBe(true);
    expect(preimage.statusName).toBe("requested");
    expect(preimage.deposit).toEqual({ who: "0xcarol", amount: "300" });
    expect(api.query.preimage.statusFor).toHaveBeenCalledWith("0xoldhash");
  });
});

describe.each([
  ["RequestStatusFor", usePreimagePapi],
  ["StatusFor", useOldPreimagePapi],
])("PAPI %s", (storage, hook) => {
  it("refreshes a mounted row after a note and unnote", async () => {
    const api = createPapiApi();
    context.papi = { api, client: {} };
    const status = api.query.Preimage[storage].getValue;
    const { latest, rerender } = await renderHook(hook, ["0xhash"]);
    expect(latest()[0].status).toBeNull();
    status.mockResolvedValueOnce({ type: "Unrequested", value: { len: 2 } });
    context.trigger++;
    await rerender(["0xhash"]);
    expect(latest()[0].statusName).toBe("unrequested");
    context.trigger++;
    await rerender(["0xhash"]);
    expect(latest()[0].status).toBeNull();
    expect(status).toHaveBeenCalledTimes(3);
  });

  it("keeps tuple and hash-only fallbacks at the selected head across historical switches", async () => {
    const api = createPapiApi();
    const client = {};
    const status = api.query.Preimage[storage].getValue;
    const bytes = api.query.Preimage.PreimageFor.getValue;
    status.mockResolvedValue({ type: "Unrequested", value: { len: 2 } });
    context.papi = {
      api: new BlockPapi(api, "0xblock"),
      client,
      blockHash: "0xblock",
    };
    const { rerender } = await renderHook(hook, ["0xhash"]);
    context.trigger++;
    await rerender(["0xhash"]);
    expect(status).toHaveBeenCalledExactlyOnceWith("0xhash", { at: "0xblock" });
    context.papi = { api, client };
    await rerender(["0xhash"]);
    const options = { at: "best", signal: expect.any(AbortSignal) };
    expect(status).toHaveBeenLastCalledWith("0xhash", options);
    const keys = [["0xhash", 2], ["0xhash", 2n], "0xhash"];
    expect(bytes.mock.calls).toEqual([
      ...keys.map((key) => [key, { at: "0xblock" }]),
      ...keys.map((key) => [key, options]),
    ]);
  });

  it("stops before fetching bytes when status is absent", async () => {
    const api = createPapiApi();
    context.papi = { api, client: {}, blockHash: "0xblock" };
    const { latest } = await renderHook(hook, ["0xhash"]);
    expect(api.query.Preimage[storage].getValue).toHaveBeenCalledWith("0xhash");
    expect(api.query.Preimage.PreimageFor.getValue).not.toHaveBeenCalled();
    expect(latest()).toEqual([
      expect.objectContaining({ status: null }),
      true,
      false,
      null,
    ]);
  });

  it("distinguishes missing bytes from an undecodable call", async () => {
    const api = createPapiApi();
    context.papi = { api, client: {} };
    const { Preimage } = api.query;
    Preimage[storage].getValue.mockResolvedValue({
      type: "Requested",
      value: {
        count: 3,
        maybe_len: 2,
        maybe_ticket: ["alice", 10],
        len: 2,
        deposit: ["bob", 20],
      },
    });
    const { latest, rerender } = await renderHook(hook, ["0xfirst"]);
    expect(latest()).toEqual([
      expect.objectContaining({
        count: 3,
        proposalWarning: "No preimage bytes found",
        proposalError: null,
      }),
      true,
      true,
      null,
    ]);
    expect(latest()[0]).toMatchObject(
      storage === "RequestStatusFor"
        ? { ticket: { who: "alice" }, deposit: undefined }
        : { deposit: { who: "bob" }, ticket: undefined },
    );

    Preimage.PreimageFor.getValue.mockResolvedValue(new Uint8Array([1, 2]));
    await rerender(["0xsecond"]);
    expect(latest()[0].proposalError).toMatch(/Unable to decode/);
    expect(latest().slice(1)).toEqual([true, true, null]);
  });

  it("aborts the pending read when switching to inline data", async () => {
    const api = createPapiApi();
    context.papi = { api, client: {} };
    const pending = deferred();
    const getStatus = api.query.Preimage[storage].getValue;
    getStatus.mockReturnValueOnce(pending.promise);
    const { latest, rerender } = await renderHook(hook, ["0xfirst"]);
    const { signal } = getStatus.mock.calls[0][1];
    await rerender([
      { isInline: true, asInline: { toU8a: () => new Uint8Array([1, 2]) } },
    ]);
    expect(signal.aborted).toBe(true);
    await act(async () => pending.resolve({ type: "Requested" }));
    expect(getStatus).toHaveBeenCalledTimes(1);
    expect(api.query.Preimage.PreimageFor.getValue).not.toHaveBeenCalled();
    expect(latest()[0].proposalLength.toNumber()).toBe(2);
    expect(latest().slice(1)).toEqual([true, true, null]);
  });
});

describe("usePreimagePapiNew", () => {
  it("shares PAPI reads between duplicate consumers", async () => {
    const papi = createPapiApi({
      requestStatus: {
        type: "Unrequested",
        value: { ticket: ["0xalice", "100"], len: 2 },
      },
      bytes: new Uint8Array([1, 2]),
    });
    context.papi = { api: papi, client: {}, blockHash: null };

    const twins = await renderTwins(usePreimagePapi, "0xpapihash");
    await flush();

    const statusGetValue = papi.query.Preimage.RequestStatusFor.getValue;
    const bytesGetValue = papi.query.Preimage.PreimageFor.getValue;
    expect(statusGetValue).toHaveBeenCalledTimes(1);
    expect(statusGetValue.mock.calls[0][0]).toBe("0xpapihash");
    expect(bytesGetValue).toHaveBeenCalledTimes(1);
    expect(bytesGetValue.mock.calls[0][0]).toEqual(["0xpapihash", 2]);

    for (const state of [twins.a(), twins.b()]) {
      expect(state[1]).toBe(true);
      expect(state[2]).toBe(true);
      expect(state[3]).toBeNull();
      expect(state[0].statusName).toBe("unrequested");
      expect(state[0].ticket).toEqual({ who: "0xalice", amount: "100" });
      expect(state[0].isCompleted).toBe(true);
    }
  });

  it("isolates cached results between PAPI clients and blocks", async () => {
    const firstClient = {};
    const secondClient = {};
    const firstPapi = createPapiApi({
      requestStatus: {
        type: "Unrequested",
        value: { ticket: ["0xalice", "1"], len: 2 },
      },
    });
    context.papi = {
      api: firstPapi,
      client: firstClient,
      blockHash: null,
    };

    const { latest, rerender } = await renderHook(usePreimagePapi, [
      "0xpapihash",
    ]);
    await flush();
    expect(latest()[0].ticket.who).toBe("0xalice");

    const secondPapi = createPapiApi({
      requestStatus: {
        type: "Unrequested",
        value: { ticket: ["0xbob", "2"], len: 2 },
      },
    });
    context.papi = {
      api: secondPapi,
      client: secondClient,
      blockHash: null,
    };
    await rerender(["0xpapihash"]);
    await flush();
    expect(
      secondPapi.query.Preimage.RequestStatusFor.getValue,
    ).toHaveBeenCalledTimes(1);
    expect(latest()[0].ticket.who).toBe("0xbob");

    const thirdPapi = createPapiApi({
      requestStatus: {
        type: "Unrequested",
        value: { ticket: ["0xcarol", "3"], len: 2 },
      },
    });
    context.papi = {
      api: thirdPapi,
      client: secondClient,
      blockHash: "0xblock",
    };
    await rerender(["0xpapihash"]);
    await flush();
    expect(
      thirdPapi.query.Preimage.RequestStatusFor.getValue,
    ).toHaveBeenCalledTimes(1);
    expect(latest()[0].ticket.who).toBe("0xcarol");
  });

  it("reports PAPI read failures", async () => {
    const papi = createPapiApi();
    papi.query.Preimage.RequestStatusFor.getValue.mockRejectedValueOnce(
      new Error("PAPI RPC down"),
    );
    context.papi = { api: papi, client: {}, blockHash: null };

    const { latest } = await renderHook(usePreimagePapi, ["0xpapihash"]);
    await flush();

    expect(latest()).toEqual([
      {},
      false,
      false,
      expect.objectContaining({ message: "PAPI RPC down" }),
    ]);
  });
});

describe("useOldPreimagePapiNew", () => {
  it("reads StatusFor deposit data", async () => {
    const papi = createPapiApi({
      statusFor: {
        type: "Requested",
        value: {
          count: 1,
          deposit: ["0xcarol", "300"],
          len: 2,
        },
      },
    });
    context.papi = { api: papi, client: {}, blockHash: null };

    const { latest } = await renderHook(useOldPreimagePapi, ["0xoldpapihash"]);
    await flush();

    const [preimage, isStatusLoaded, isPreimageLoaded, error] = latest();
    expect(error).toBeNull();
    expect(isStatusLoaded).toBe(true);
    expect(isPreimageLoaded).toBe(true);
    expect(preimage.statusName).toBe("requested");
    expect(preimage.deposit).toEqual({ who: "0xcarol", amount: "300" });
    expect(papi.query.Preimage.StatusFor.getValue).toHaveBeenCalledTimes(1);
    expect(papi.query.Preimage.StatusFor.getValue.mock.calls[0][0]).toBe(
      "0xoldpapihash",
    );
  });
});
