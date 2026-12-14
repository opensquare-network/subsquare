import { usePostResource } from "next-common/context/post";

export default function useMotionCapabilities() {
  const motion = usePostResource()?.capabilities?.motion;
  if (!motion) {
    throw new Error("Motion capabilities require MotionPostProvider");
  }
  return motion;
}
