import { PostProvider } from "next-common/context/post";
import useMotionDetailConfig from "next-common/hooks/motion/useMotionDetailConfig";
import createMotionPostResource from "next-common/utils/motion/postResource";
import React, { useMemo } from "react";
import { getMotionDetailId } from "next-common/utils/motion/id";

export default function MotionPostProvider({ children, post }) {
  const config = useMotionDetailConfig();
  const resource = useMemo(() => createMotionPostResource(config), [config]);

  return (
    <PostProvider
      key={post?._id ?? getMotionDetailId(post)}
      post={post}
      resource={resource}
    >
      {children}
    </PostProvider>
  );
}
