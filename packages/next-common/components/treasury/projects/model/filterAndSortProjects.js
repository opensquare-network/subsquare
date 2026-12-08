export default function filterAndSortProjects(
  projects = [],
  { category = "", name = "" } = {},
) {
  const normalizedName = name.trim().toLowerCase();

  return [...projects]
    .filter((project) => !category || project.category === category)
    .filter(
      (project) =>
        !normalizedName ||
        project.name?.toLowerCase().includes(normalizedName),
    )
    .sort((a, b) => b.fiatAtFinal - a.fiatAtFinal);
}
