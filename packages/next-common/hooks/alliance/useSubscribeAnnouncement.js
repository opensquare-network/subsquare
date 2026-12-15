import { usePost } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import {
  getAnnouncementId,
  isAnnouncementRemoved,
} from "next-common/utils/alliance/announcement";

export default function useSubscribeAnnouncement() {
  const post = usePost();
  const apiPath = usePostApiPath();
  const id = getAnnouncementId(post);
  useSubscribePost(id ? `${apiPath}/${id}` : null, isAnnouncementRemoved(post));
}
