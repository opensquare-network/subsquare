import { describe, expect, it, vi } from "vitest";
import { readSharedPreimage } from "./preimageReader";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("readSharedPreimage", () => {
  it("shares one in-flight load and cached result between readers", async () => {
    const resource = {};
    const request = deferred();
    const load = vi.fn(() => request.promise);

    const first = readSharedPreimage(resource, "key", load);
    const second = readSharedPreimage(resource, "key", load);
    await Promise.resolve();

    expect(load).toHaveBeenCalledTimes(1);
    request.resolve("value");
    await expect(first.promise).resolves.toBe("value");
    await expect(second.promise).resolves.toBe("value");

    const third = readSharedPreimage(resource, "key", load);
    await Promise.resolve();
    expect(load).toHaveBeenCalledTimes(1);
    await expect(third.promise).resolves.toBe("value");

    first.release();
    second.release();
    third.release();

    load.mockResolvedValueOnce("reloaded");
    const fourth = readSharedPreimage(resource, "key", load);
    await Promise.resolve();
    expect(load).toHaveBeenCalledTimes(2);
    await expect(fourth.promise).resolves.toBe("reloaded");
    fourth.release();
  });

  it("isolates entries by resource and key", async () => {
    const firstResource = {};
    const secondResource = {};
    const load = vi.fn(async () => "value");

    const a = readSharedPreimage(firstResource, "key", load);
    const b = readSharedPreimage(secondResource, "key", load);
    const c = readSharedPreimage(firstResource, "other-key", load);
    await Promise.resolve();

    expect(load).toHaveBeenCalledTimes(3);
    await Promise.all([a.promise, b.promise, c.promise]);

    a.release();
    b.release();
    c.release();
  });

  it("aborts a pending load only when the last reader releases", async () => {
    const resource = {};
    const firstRequest = deferred();
    const load = vi
      .fn()
      .mockReturnValueOnce(firstRequest.promise)
      .mockResolvedValueOnce("fresh");

    const first = readSharedPreimage(resource, "key", load);
    const second = readSharedPreimage(resource, "key", load);
    await Promise.resolve();
    expect(load).toHaveBeenCalledTimes(1);

    first.release();
    expect(first.signal.aborted).toBe(false);

    second.release();
    expect(first.signal.aborted).toBe(true);

    const next = readSharedPreimage(resource, "key", load);
    await Promise.resolve();
    expect(load).toHaveBeenCalledTimes(2);
    await expect(next.promise).resolves.toBe("fresh");
    next.release();
  });

  it("drops failed entries so the next read retries", async () => {
    const resource = {};
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error("rpc error"))
      .mockResolvedValueOnce("recovered");

    const failed = readSharedPreimage(resource, "key", load);
    await expect(failed.promise).rejects.toThrow("rpc error");
    failed.release();

    const retried = readSharedPreimage(resource, "key", load);
    await Promise.resolve();
    expect(load).toHaveBeenCalledTimes(2);
    await expect(retried.promise).resolves.toBe("recovered");
    retried.release();
  });
});
