// @vitest-environment jsdom
import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageProvider from "next-common/context/page";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import PostItemTime, { SimpleTime } from "./postItemTime";

vi.mock("../styled", () => ({ Info: "div" }));
vi.mock("next-common/components/styled/flex", () => ({ default: "div" }));
vi.mock("@osn/icons/subsquare", () => ({ SystemActivity: () => null }));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children, content }) => (
    <>
      {children}
      <aside>{content}</aside>
    </>
  ),
}));

const time = Date.UTC(2026, 11, 22);
const createdAt = time - 60000;
const referenceTime = time + (11 * 60 + 51) * 60000 - 1;
let container, root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(referenceTime);
  container = document.createElement("div");
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function Times() {
  return (
    <PageProvider pageProperties={{ referenceTime }}>
      <PostItemTime data={{ time, createdAt }} elapseIcon={<i />} />
      <SimpleTime timestamp={time} />
    </PageProvider>
  );
}

function labels() {
  return Array.from(container.querySelectorAll("span"), (el) => el.textContent);
}

it("uses the request time even if SSR crosses a minute and retains both tooltips", () => {
  vi.setSystemTime(referenceTime + 1);
  container.innerHTML = renderToString(<Times />);
  expect(labels()).toEqual(["11hrs 50mins ago", "11hrs 50mins ago"]);
  const [post, simple] = container.querySelectorAll("aside");
  expect(post.textContent).toContain(`Created at ${formatTime(createdAt)}`);
  expect(post.textContent).toContain(`Latest activity at ${formatTime(time)}`);
  expect(simple.textContent).toBe(formatTime(time));
  expect(container.querySelector(".elapseIcon i")).toBeTruthy();
});

it.each([
  [referenceTime + 1, "11hrs 51mins ago"],
  [time - 120000, "in 2mins"],
])(
  "hydrates both labels before switching to browser time %s",
  async (now, label) => {
    container.innerHTML = renderToString(<Times />);
    const first = container.firstChild;
    vi.setSystemTime(now);
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, <Times />, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.firstChild).toBe(first);
    expect(labels()).toEqual([label, label]);
  },
);

it("uses browser time on the first commit after client navigation and subsequent renders", () => {
  root = createRoot(container);
  act(() => root.render(<div />));
  const commits = [];
  const render = () =>
    act(() =>
      root.render(
        <React.Profiler id="times" onRender={() => commits.push(labels())}>
          <Times />
        </React.Profiler>,
      ),
    );
  vi.setSystemTime(time);
  render();
  vi.setSystemTime(time + 60000);
  render();
  expect(commits).toEqual([
    ["now", "now"],
    ["1min ago", "1min ago"],
  ]);
});

it("keeps missing times hidden and falls back to local time without page metadata", () => {
  expect(renderToString(<PostItemTime data={{}} />)).toBe("");
  expect(renderToString(<SimpleTime timestamp={null} />)).toBe("");
  expect(renderToString(<SimpleTime timestamp={time} />)).toContain(
    "11hrs 50mins ago",
  );
});
