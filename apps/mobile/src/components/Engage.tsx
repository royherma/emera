import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Icon } from "./Icon";
import type { PS } from "./ui";
import { api } from "@/lib/api";
import { ApiError, type Post } from "@/lib/types";
import { space, sun, type } from "@/lib/theme";
import { useToast } from "@/state/toast";
import { useTheme } from "@/state/theme";
import { useAuth } from "@/state/auth";
import { useUnread } from "@/state/unread";
import { useViewCount } from "@/state/views";

const stackStyle = { alignItems: "center", gap: 2, minHeight: 44, justifyContent: "center" } as const;

export const count = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export function LikeButton({ post, stacked = false, light = false }: { post: Post; stacked?: boolean; light?: boolean }) {
  const { c } = useTheme();
  const toast = useToast();
  const [liked, setLiked] = useState(post.viewer.liked);
  const [n, setN] = useState(post.likeCount);
  const busy = useRef(false);

  useEffect(() => {
    setLiked(post.viewer.liked);
    setN(post.likeCount);
  }, [post.viewer.liked, post.likeCount]);

  const toggle = async () => {
    if (busy.current) return;
    busy.current = true;
    const next = !liked;
    setLiked(next);
    setN((v) => Math.max(0, v + (next ? 1 : -1)));
    try {
      const r = await (next ? api.like(post.id) : api.unlike(post.id));
      setLiked(r.liked);
      setN(r.likeCount);
    } catch (e) {
      setLiked(!next);
      setN((v) => Math.max(0, v + (next ? -1 : 1)));
      toast(e instanceof ApiError ? e.message : "That didn't go through. Try again.");
    } finally {
      busy.current = false;
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={liked ? "Unlike" : "Like"}
      accessibilityState={{ selected: liked }}
      onPress={toggle}
      hitSlop={6}
      style={({ pressed, hovered }: PS) => [stacked ? stackStyle : { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingRight: space[2] }, { opacity: hovered ? 0.8 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
    >
      <Icon name="heart" size={stacked ? 26 : 24} color={liked ? sun.sun : light ? "#fff" : c.ink} fill={liked ? sun.sun : "none"} strokeWidth={liked ? 1.9 : 1.7} />
      <Text style={[type.name, { color: light ? "#fff" : liked ? c.sunInk : c.ink2 }]}>{count(n)}</Text>
    </Pressable>
  );
}

export function RepostButton({ post }: { post: Post }) {
  const { c } = useTheme();
  const toast = useToast();
  const [on, setOn] = useState(post.viewer.reposted);
  const [n, setN] = useState(post.repostCount);
  const busy = useRef(false);

  useEffect(() => {
    setOn(post.viewer.reposted);
    setN(post.repostCount);
  }, [post.viewer.reposted, post.repostCount]);

  const toggle = async () => {
    if (busy.current) return;
    busy.current = true;
    const next = !on;
    setOn(next);
    setN((v) => Math.max(0, v + (next ? 1 : -1)));
    try {
      const r = await (next ? api.repost(post.id) : api.unrepost(post.id));
      setOn(r.reposted);
      setN(r.repostCount);
      if (next) toast("Reposted. Your followers see it, credited to " + post.author.displayName + ".");
    } catch (e) {
      setOn(!next);
      setN((v) => Math.max(0, v + (next ? -1 : 1)));
      toast(e instanceof ApiError ? e.message : "That didn't go through. Try again.");
    } finally {
      busy.current = false;
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? "Undo repost" : "Repost"}
      accessibilityState={{ selected: on }}
      onPress={toggle}
      hitSlop={6}
      style={({ pressed, hovered }: PS) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingRight: space[2], opacity: hovered ? 0.8 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}
    >
      <Icon name="repost" size={24} color={on ? sun.sun : c.ink} strokeWidth={on ? 2 : 1.7} />
      <Text style={[type.name, { color: on ? c.sunInk : c.ink2 }]}>{count(n)}</Text>
    </Pressable>
  );
}

export function SaveButton({ post, light = false }: { post: Post; light?: boolean }) {
  const { c } = useTheme();
  const toast = useToast();
  const [saved, setSaved] = useState(post.viewer.saved);
  const busy = useRef(false);

  useEffect(() => setSaved(post.viewer.saved), [post.viewer.saved]);

  const toggle = async () => {
    if (busy.current) return;
    busy.current = true;
    const next = !saved;
    setSaved(next);
    try {
      setSaved((await (next ? api.save(post.id) : api.unsave(post.id))).saved);
    } catch (e) {
      setSaved(!next);
      toast(e instanceof ApiError ? e.message : "That didn't go through. Try again.");
    } finally {
      busy.current = false;
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save"}
      accessibilityState={{ selected: saved }}
      onPress={toggle}
      hitSlop={6}
      style={({ pressed, hovered }: PS) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: hovered ? 0.8 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}
    >
      <Icon name="bookmark" size={23} color={saved ? sun.sun : light ? "#fff" : c.ink} fill={saved ? sun.sun : "none"} strokeWidth={saved ? 1.9 : 1.7} />
    </Pressable>
  );
}

export function CommentButton({ post }: { post: Post }) {
  const { c } = useTheme();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Comments, ${post.commentCount}`}
      onPress={() => router.push({ pathname: "/comments/[id]", params: { id: post.id } })}
      hitSlop={6}
      style={({ pressed, hovered }: PS) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingRight: space[2], opacity: hovered ? 0.8 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}
    >
      <Icon name="chat" size={23} color={c.ink} />
      <Text style={[type.name, { color: c.ink2 }]}>{count(post.commentCount)}</Text>
    </Pressable>
  );
}

export function ViewCount({ post, stacked = false, light = false }: { post: Post; stacked?: boolean; light?: boolean }) {
  const { c } = useTheme();
  const router = useRouter();
  const n = useViewCount(post);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${n} ${n === 1 ? "person" : "people"} watched. See where the views came from`}
      onPress={() => router.push({ pathname: "/views/[id]", params: { id: post.id } })}
      hitSlop={6}
      style={({ pressed, hovered }: PS) => [stacked ? stackStyle : { flexDirection: "row", alignItems: "center", gap: 6, height: 44, paddingRight: space[2] }, { opacity: hovered ? 0.8 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] }]}
    >
      <Icon name="eye" size={stacked ? 26 : 23} color={light ? "#fff" : c.ink} />
      <Text style={[type.name, { color: light ? "#fff" : c.ink2 }]}>{count(n)}</Text>
    </Pressable>
  );
}

export function EngageBar({ post }: { post: Post }) {
  const { user } = useAuth();
  const video = post.media.some((m) => m.kind === "video");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space[2], marginLeft: -2 }}>
      <LikeButton post={post} />
      <CommentButton post={post} />
      {user?.id !== post.author.id && <RepostButton post={post} />}
      {video && <ViewCount post={post} />}
      <View style={{ flex: 1 }} />
      <SaveButton post={post} />
    </View>
  );
}

export function UnreadDot({ size = 10 }: { size?: number }) {
  const { c } = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: sun.sun, borderWidth: 2, borderColor: c.bg }} />;
}

export function NotificationBell() {
  const { c } = useTheme();
  const router = useRouter();
  const unread = useUnread();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifications, ${unread} unread` : "Notifications"}
      onPress={() => router.push("/notifications")}
      hitSlop={8}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Icon name="bell" size={22} color={c.ink} />
      {unread > 0 && (
        <View style={{ position: "absolute", top: 9, right: 10 }}>
          <UnreadDot />
        </View>
      )}
    </Pressable>
  );
}
