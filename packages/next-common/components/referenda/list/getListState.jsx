export default function getListState({ total, loading, retry }) {
  if (loading) {
    return { titleCount: "Filtering un-voted...", showEmpty: false };
  }

  if (retry) {
    return {
      titleCount: (
        <button type="button" className="text-theme500" onClick={retry}>
          Filtering failed. Retry
        </button>
      ),
      showEmpty: false,
    };
  }

  return { titleCount: total, showEmpty: true };
}
