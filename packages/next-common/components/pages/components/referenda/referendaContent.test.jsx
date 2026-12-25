import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { ReferendumContent } from "./referendaContent";
import { useArticleMenu } from "next-common/components/articleMoreMenu/slot";

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  width: vi.fn(),
  useSubActiveIssuance: vi.fn(),
  useSubReferendumInfo: vi.fn(),
  useSubscribeReferendumDetail: vi.fn(),
  provider: vi.fn(({ children }) => children),
}));

vi.mock("react-redux", () => ({ useDispatch: () => mocks.dispatch }));
vi.mock("next-common/context/windowSize", () => ({
  useWindowWidthContext: mocks.width,
}));
vi.mock("next-common/hooks/referenda/useSubActiveIssuance", () => ({
  default: mocks.useSubActiveIssuance,
}));
vi.mock("next-common/hooks/referenda/useSubReferendumInfo", () => ({
  default: mocks.useSubReferendumInfo,
}));
vi.mock("next-common/hooks/referendum/useSubscribeReferendumDetail", () => ({
  default: mocks.useSubscribeReferendumDetail,
}));
vi.mock("next-common/context/post", () => ({
  usePost: () => ({ referendumIndex: 1 }),
}));
vi.mock("next-common/store/reducers/referenda/votes", () => ({
  clearVotes: () => ({ type: "clearVotes" }),
}));
vi.mock("next-common/context/referenda/votes", () => ({
  ReferendaVotesProvider: (props) => {
    mocks.provider(props);
    return props.children;
  },
}));
vi.mock("next-common/components/pages/components/gov2/sidebar", async () => {
  const React = await import("react");
  return {
    default: () =>
      React.createElement("div", { "data-testid": "gov2-sidebar" }),
  };
});
vi.mock(
  "next-common/components/articleMoreMenu/referendaArticleMoreMenu",
  () => ({
    default: () => "OpenGov actions",
  }),
);
vi.mock("next-common/components/detail/referenda", () => ({
  default: function Detail() {
    const Menu = useArticleMenu();
    return <Menu />;
  },
}));
vi.mock("next-common/components/detail/common/contentWithComment", async () => {
  const React = await import("react");
  return {
    default: ({ children }) =>
      React.createElement(React.Fragment, null, children),
  };
});
vi.mock("next-common/components/detail/maybeSimaContent", async () => {
  const React = await import("react");
  return {
    default: ({ children }) =>
      React.createElement(React.Fragment, null, children),
  };
});
vi.mock("next-common/components/appendants/referenda", () => ({
  default: () => null,
}));
vi.mock("next-common/context/referendaAppendants", async () => {
  const React = await import("react");
  return {
    ReferendaAppendantsProvider: ({ children }) =>
      React.createElement(React.Fragment, null, children),
  };
});
vi.mock("next-common/components/gov2/referendum/curvePopup", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/layout/DetailLayout/referendaDetailLayout",
  async () => {
    const React = await import("react");
    return {
      ReferendaContentWrapper: ({ children }) =>
        React.createElement(
          "div",
          { "data-testid": "content-wrapper" },
          children,
        ),
    };
  },
);
vi.mock("../tabs/referendumDetailMultiTabs", async () => {
  const React = await import("react");
  return {
    default: () => React.createElement("div", { "data-testid": "detail-tabs" }),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
});

it.each([undefined, 1024, 1023, 900, 768, 767, 375])(
  "renders a single sidebar for viewport width %s",
  (width) => {
    mocks.width.mockReturnValue(width);
    const markup = renderToStaticMarkup(<ReferendumContent />);
    expect(markup).toContain("OpenGov actions");
    const isMobile = width !== undefined && width < 1024;

    expect(markup.match(/data-testid="gov2-sidebar"/g)).toHaveLength(1);
    expect(/class="max-md:hidden"/.test(markup)).toBe(!isMobile);
    expect(/class="md:hidden"/.test(markup)).toBe(isMobile);
  },
);

it("keeps the mobile sidebar before the tabs and the desktop sidebar outside the content", () => {
  mocks.width.mockReturnValue(375);
  const mobile = renderToStaticMarkup(<ReferendumContent />);
  const mobileSidebar = mobile.search(/data-testid="gov2-sidebar"/);
  expect(mobileSidebar).toBeGreaterThan(-1);
  expect(mobileSidebar).toBeLessThan(
    mobile.search(/data-testid="detail-tabs"/),
  );
  expect(mobileSidebar).toBeGreaterThan(
    mobile.search(/data-testid="content-wrapper"/),
  );

  mocks.width.mockReturnValue(1024);
  const desktop = renderToStaticMarkup(<ReferendumContent />);
  expect(desktop.search(/data-testid="content-wrapper"/)).toBeGreaterThan(-1);
  expect(desktop.search(/data-testid="gov2-sidebar"/)).toBeGreaterThan(
    desktop.search(/data-testid="detail-tabs"/),
  );
});

it("starts the active issuance subscription once per referendum page", () => {
  mocks.width.mockReturnValue(1024);
  renderToStaticMarkup(<ReferendumContent />);
  expect(mocks.useSubActiveIssuance).toHaveBeenCalledOnce();
  expect(mocks.useSubReferendumInfo).toHaveBeenCalledOnce();
  expect(mocks.useSubscribeReferendumDetail).toHaveBeenCalledWith(1);
});

it("places the vote provider around the complete referendum content", () => {
  mocks.width.mockReturnValue(375);
  renderToStaticMarkup(<ReferendumContent />);
  expect(mocks.provider).toHaveBeenCalledOnce();
  expect(mocks.provider.mock.calls[0][0].referendumIndex).toBe(1);
});
