import BigNumber from "bignumber.js";
import { groupBy } from "lodash-es";

function compareTotalFiatDescending(a, b) {
  return b.totalFiat.comparedTo(a.totalFiat);
}

export default function buildCategoryStatistics(
  projects = [],
  categoryLabels = {},
) {
  const projectsByCategory = groupBy(projects, "category");

  return Object.keys(categoryLabels)
    .map((category) => {
      const categoryProjects = projectsByCategory[category];
      if (!categoryProjects) {
        return null;
      }

      return {
        label: categoryLabels[category],
        category,
        projects: categoryProjects.sort(
          (a, b) => b.fiatAtFinal - a.fiatAtFinal,
        ),
        totalFiat: categoryProjects.reduce(
          (total, project) => total.plus(BigNumber(project.fiatAtFinal)),
          BigNumber(0),
        ),
      };
    })
    .filter(Boolean)
    .sort(compareTotalFiatDescending);
}
