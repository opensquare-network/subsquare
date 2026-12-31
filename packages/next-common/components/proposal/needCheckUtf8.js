export default function needCheckUtf8(section, method) {
  return section === "system" && ["remark", "remarkWithEvent"].includes(method);
}
