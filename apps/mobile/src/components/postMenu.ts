import { useRouter } from "expo-router";
import { api } from "@/lib/api";
import { copyText, confirmAsk, shareLink } from "@/lib/share";
import { useAuth } from "@/state/auth";
import { useSheet } from "@/state/sheet";
import { useWhySheet } from "./WhySheet";
import { useToast } from "@/state/toast";
import type { SheetAction } from "@/state/sheet";
import { useCaptionSheet } from "./CaptionSheet";
import type { Post } from "@/lib/types";

export function usePostMenu(onDeleted?: (id: string) => void, onChanged?: (post: Post) => void) {
  const router = useRouter();
  const toast = useToast();
  const sheet = useSheet();
  const { user } = useAuth();
  const editCaption = useCaptionSheet((p) => onChanged?.(p));
  const openWhy = useWhySheet();

  return (post: Post) => {
    const own = user?.id === post.author.id;
    const actions: SheetAction[] = [
      ...(user ? [{ label: "Send in a message", icon: "send" as const, onPress: () => router.push({ pathname: "/messages/compose", params: { postId: post.id } }) }] : []),
      own
        ? { label: "Report a copy", icon: "flag" as const, onPress: () => router.push({ pathname: "/report", params: { id: post.id } }) }
        : { label: "This copies my work", icon: "flag" as const, onPress: () => router.push({ pathname: "/report", params: { url: post.url } }) },
      ...(own ? [] : [{ label: "Spotted a copy of this", icon: "eye" as const, onPress: () => router.push({ pathname: "/spot", params: { id: post.id, handle: post.author.handle } }) }]),
      ...(own ? [] : [{ label: "Report", icon: "flag" as const, onPress: () => router.push({ pathname: "/flag", params: { type: "post", id: post.id } }) }]),
      ...(post.why ? [{ label: "Why am I seeing this", icon: "eye" as const, onPress: () => openWhy(post.why!) }] : []),
      { label: "Share", icon: "share", onPress: async () => (await shareLink(post.url, `A post by @${post.author.handle}`)) === "copied" && toast("Link copied") },
      { label: "Copy link", icon: "link", onPress: async () => (await copyText(post.url), toast("Link copied")) },
    ];
    if (own && onChanged) actions.push({ label: "Edit caption", icon: "edit", onPress: () => editCaption(post) });
    if (own) {
      const setLabel = async (labels: { aiMade?: boolean; sensitive?: boolean }, done: string) => {
        onChanged?.(await api.setPostLabels(post.id, labels));
        toast(done);
      };
      actions.push(
        post.labels.aiMade
          ? { label: "Remove AI label", icon: "auto", onPress: () => setLabel({ aiMade: false }, "AI label removed") }
          : { label: "Mark as made with AI", icon: "auto", onPress: () => setLabel({ aiMade: true }, "Marked as made with AI") },
        post.labels.sensitive
          ? { label: "Remove sensitive", icon: "eye", onPress: () => setLabel({ sensitive: false }, "Sensitive removed") }
          : { label: "Mark sensitive", icon: "eye", onPress: () => setLabel({ sensitive: true }, "Marked sensitive") },
      );
      actions.push({
        label: "Delete post",
        icon: "trash",
        destructive: true,
        onPress: () =>
          confirmAsk("Delete this post?", "It will be removed for everyone. This can't be undone.", "Delete", async () => {
            await api.deletePost(post.id);
            onDeleted?.(post.id);
          }),
      });
    }
    sheet(actions);
  };
}
