import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createRouteLoader, isAssetError } from "next/dist/client/route-loader";

const route = "/posts/[id]";
const component = () => null;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("self", globalThis);
  vi.stubGlobal("__BUILD_MANIFEST", { [route]: [] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("lets a click fall back when a shared prefetch times out, then allows a retry", async () => {
  const loader = createRouteLoader("");
  const prefetch = loader.loadRoute(route, true).catch((error) => error);
  const onResult = vi.fn();
  loader.loadRoute(route).then(onResult);

  await vi.runAllTimersAsync();
  const error = await prefetch;
  expect(isAssetError(error)).toBe(true);
  expect(onResult).toHaveBeenCalledWith({ error });

  loader.onEntrypoint(route, () => ({ default: component }));
  await expect(loader.loadRoute(route)).resolves.toMatchObject({ component });
});

it("shares a successful prefetch with a click", async () => {
  const loader = createRouteLoader("");
  const prefetch = loader.loadRoute(route, true);
  const click = loader.loadRoute(route);
  loader.onEntrypoint(route, () => ({ default: component }));

  const result = await prefetch;
  expect(result.component).toBe(component);
  await expect(click).resolves.toBe(result);
});
