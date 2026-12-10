import { useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Pressable } from "react-native";
import { Avatar } from "./Avatar";
import { Button, ErrorState, Pulse } from "./ui";
import { api } from "@/lib/api";
import { space, type } from "@/lib/theme";
import { ApiError, type Suggestion } from "@/lib/types";
import { useResource } from "@/state/resource";
import { useTheme } from "@/state/theme";
import { useToast } from "@/state/toast";

function Row({ person, following, onToggle }: { person: Suggestion; following: boolean; onToggle: (p: Suggestion) => Promise<void> }) {
  const router = useRouter();
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  const press = async () => {
    setBusy(true);
    try {
      await onToggle(person);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], minHeight: 60 }}>
      <Pressable accessibilityRole="link" accessibilityLabel={`${person.displayName}'s profile`} onPress={() => router.push({ pathname: "/u/[handle]", params: { handle: person.handle } })} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: space[3] }}>
        <Avatar user={person} size={48} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[type.title, { fontSize: 16, color: c.ink }]}>{person.displayName}</Text>
          <Text numberOfLines={1} style={[type.meta, { color: c.ink3 }]}>{person.reason}</Text>
        </View>
      </Pressable>
      <Button label={following ? "Following" : "Follow"} kind={following ? "secondary" : "primary"} size="sm" busy={busy} onPress={press} />
    </View>
  );
}

export function SuggestedPeople({ onFollowed }: { onFollowed?: () => void }) {
  const toast = useToast();
  const { c } = useTheme();
  const { data, error, loading, retry } = useResource(() => api.suggestions(), "suggestions");
  const [followed, setFollowed] = useState<Set<string>>(new Set());

  const toggle = async (p: Suggestion) => {
    const was = followed.has(p.id);
    const flip = (on: boolean) => setFollowed((s) => { const n = new Set(s); if (on) n.add(p.id); else n.delete(p.id); return n; });
    flip(!was);
    try {
      await (was ? api.unfollow(p.handle) : api.follow(p.handle));
      if (!was) onFollowed?.();
    } catch (e) {
      flip(was);
      toast(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    }
  };

  if (error && !data) return <ErrorState message={error} onRetry={retry} />;
  if (loading || !data) return <View style={{ gap: space[3] }}>{[0, 1, 2].map((i) => <Pulse key={i} style={{ height: 52, borderRadius: 14 }} />)}</View>;
  if (!data.length) return null;
  return (
    <View style={{ gap: space[2] }}>
      <Text style={[type.title, { color: c.ink }]}>People to follow</Text>
      {data.map((p) => (
        <Row key={p.id} person={p} following={followed.has(p.id)} onToggle={toggle} />
      ))}
    </View>
  );
}
