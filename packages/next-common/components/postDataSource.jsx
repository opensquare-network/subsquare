import { usePost, usePostResource } from "../context/post";
import { useChain, useChainSettings } from "../context/chain";
import ExternalLink from "./externalLink";
import { getSubscanDomain } from "./links/subscanLink";
import { getNeckworkBaseUrl } from "next-common/utils/neckwork";
import { getVaraExplorerBaseUrl } from "next-common/utils/varaExplorer";
import {
  LinkSubscan,
  LinkNeckwork,
  ProjectIconVaraLight,
} from "@osn/icons/subsquare";
import { cn } from "next-common/utils";

export default function PostDataSource() {
  const post = usePost();
  const getExplorerPaths = usePostResource()?.capabilities?.getExplorerPaths;
  const chain = useChain();
  const chainSettings = useChainSettings();
  const { subscan, neckwork, varaExplorer } = chainSettings.integrations || {};
  const paths = getExplorerPaths?.(post);
  if (!paths) return null;

  const domain = subscan && getSubscanDomain(post.indexer, chain);
  const neckworkBase = neckwork && getNeckworkBaseUrl(chain);
  const varaBase = varaExplorer && getVaraExplorerBaseUrl(chain);

  const sources = [
    {
      label: <LinkSubscan />,
      link:
        domain &&
        paths.subscan &&
        `https://${domain}.subscan.io${paths.subscan}`,
    },
    {
      label: <LinkNeckwork />,
      link:
        neckworkBase && paths.neckwork && `${neckworkBase}${paths.neckwork}`,
    },
    {
      label: <ProjectIconVaraLight />,
      link:
        varaBase && paths.varaExplorer && `${varaBase}${paths.varaExplorer}`,
    },
  ].filter((source) => source.link);

  return (
    !!sources.length && (
      <>
        <div className="flex items-center h-5 mx-4">
          <div className="h-4 w-0 border-r border-neutral400" />
        </div>
        <div className="flex items-center space-x-3">
          {sources.map((source) => (
            <ExternalLink
              key={source.link}
              href={source.link}
              externalIcon={false}
              className={cn(
                "[&_svg]:w-5 [&_svg]:h-5",
                "[&_svg_path]:fill-textTertiary [&_svg_path]:hover:fill-textSecondary",
              )}
            >
              {source.label}
            </ExternalLink>
          ))}
        </div>
      </>
    )
  );
}
