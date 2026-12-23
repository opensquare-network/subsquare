const defaultBehavior = Object.freeze({
  canSaveDefaultFilter: false,
  detailType: null,
  directPostType: null,
  isPolkassemblyDiscussion: false,
  isUniversal: true,
  mode: "discussion",
  shouldUsePostDataSourceForSima: false,
  showDownVote: false,
  showDvTag: false,
  voteTagKind: null,
});

export function getCommentBehavior(resource) {
  if (!resource) return defaultBehavior;
  return {
    ...defaultBehavior,
    detailType: resource.detailType ?? null,
    ...resource.capabilities?.comments,
  };
}
