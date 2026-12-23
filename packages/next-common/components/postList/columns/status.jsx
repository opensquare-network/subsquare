export function getStatusColumn(cellRender) {
  return {
    name: "Status",
    className: "text-right w-[120px]",
    cellRender,
  };
}

export function getPostStatusColumn(Tag) {
  return getStatusColumn(({ status }) =>
    status ? <Tag state={status} /> : null,
  );
}
