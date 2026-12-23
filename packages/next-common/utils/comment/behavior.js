const defaultBehavior = Object.freeze({
  canSaveDefaultFilter: false,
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
    ...resource.capabilities?.comments,
  };
}
