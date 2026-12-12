// The API may return a malformed title, e.g. an array for records created
// before the title type was validated. Never call string methods on it before
// checking its type.
export default function getPostTitleText(title) {
  return typeof title === "string" ? title.trim() : "";
}
