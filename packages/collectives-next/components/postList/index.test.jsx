import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import PostList from "next-common/components/postList";
import Motions from "./allianceMotionsPostList";
import Announcements from "./allianceAnnouncementsPostList";

vi.mock("next-common/components/styled/flex", () => ({ default: "div" }));
vi.mock("next-common/components/postList/defaultPostItem", () => ({
  default: () => "Default",
}));
vi.mock("next-common/components/listTitleBar", () => ({
  default: ({ title, titleExtra }) => (
    <header>
      {title}
      {titleExtra}
    </header>
  ),
}));
vi.mock("next-common/components/pagination/index.js", () => ({
  default: ({ page }) => `Page ${page}`,
}));
vi.mock("./allianceMotionsPostList/postItem", () => ({
  default: () => "Motion",
}));
vi.mock("./allianceAnnouncementsPostList/postItem", () => ({
  default: () => "Announcement",
}));

it.each([
  [PostList, "Other posts", "Default", "No posts yet"],
  [Motions, "Alliance Motions", "Motion", "No Alliance motions found"],
  [
    Announcements,
    "Alliance Announcements",
    "Announcement",
    "No Alliance announcements found",
  ],
])(
  "keeps the default, null and custom titles distinct for %s",
  (List, label, row, message) => {
    const render = (props) =>
      renderToStaticMarkup(
        <List emptyLabel="Other posts" items={[]} {...props} />,
      );
    const empty = render({});
    expect(empty).toContain("<header>List</header>");
    expect(empty).toContain(message);
    expect(empty).not.toContain("Page");
    expect(render({ title: null })).toContain(`<header>${label}</header>`);
    expect(render({ title: "" })).toContain("<header></header>");
    const populated = render({
      title: "Profile posts",
      items: [{ id: 0 }],
      pagination: { page: 2 },
      topRightCorner: "Filter",
    });
    expect(populated).toContain(
      `<header>Profile postsFilter</header>${row}Page 2`,
    );
    expect(populated).not.toContain(message);
  },
);
