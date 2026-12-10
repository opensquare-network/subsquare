import { PostProvider } from "next-common/context/post";
import useMotionDetailConfig from "next-common/hooks/motion/useMotionDetailConfig";
import { useMemo } from "react";

export default function MotionPostProvider({ children, post }) {
  const { apiPath } = useMotionDetailConfig();
  const resource = useMemo(() => ({ apiPath }), [apiPath]);

  return (
    <PostProvider post={post} resource={resource}>
      {children}
    </PostProvider>
  );
}
