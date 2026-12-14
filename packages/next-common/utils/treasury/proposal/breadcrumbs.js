export default function getTreasuryProposalBreadcrumbs(
  config,
  post,
  { id } = {},
) {
  return [
    { content: config.sectionLabel },
    { content: "Proposals", path: config.listPath },
    { content: `#${post?.proposalIndex ?? id}` },
  ];
}
