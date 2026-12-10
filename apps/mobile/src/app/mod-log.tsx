import { useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { Button, EmptyState, ErrorState, IconButton, Pulse } from "@/components/ui";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { alpha, radius, space, type } from "@/lib/theme";
import type { ModAction } from "@/lib/types";
import { useResource } from "@/state/resource";
import { useTheme } from "@/state/theme";

type Page = { actions: ModAction[]; cursor: string | null };

const TITLE: Record<ModAction["action"], string> = { remove_post: "Removed", appeal_upheld: "Appeal upheld", appeal_reversed: "Appeal reversed" };
const APPEAL: Record<string, string> = { open: "Appeal open", upheld: "Appealed, removal kept", reversed: "Appealed, reversed" };

export default function ModLog() {
  const router = useRouter();
  const { c } = useTheme();
  const { data, error, loading, retry, setData } = useResource<Page>(() => api.modLog(), "modlog");
  const [more, setMore] = useState(false);

  const loadMore = async () => {
    if (!data?.cursor) return;
    setMore(true);
    try {
      const next = await api.modLog(data.cursor);
      setData({ actions: [...data.actions, ...next.actions], cursor: next.cursor });
    } finally {
      setMore(false);
    }
  };

  return (
    <Screen maxWidth={640}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], marginBottom: space[2] }}>
        <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/settings"))} />
        <Text style={[type.h1, { color: c.ink, flex: 1 }]}>Moderation log</Text>
      </View>
      <Text style={[type.body, { color: c.ink2, marginBottom: space[4] }]}>Everything we remove, with the rule and the reason. We never show who reported it, who decided, or what was removed.</Text>
      {error && !data ? (
        <ErrorState message={error} onRetry={retry} />
      ) : loading || !data ? (
        <View style={{ gap: space[3] }}>
          <Pulse style={{ height: 96 }} />
          <Pulse style={{ height: 96 }} />
        </View>
      ) : data.actions.length === 0 ? (
        <EmptyState icon="shield" title="Nothing removed yet" body="When we remove something, it shows up here with the reason." />
      ) : (
        <View style={{ gap: space[3] }}>
          {data.actions.map((a) => (
            <View key={a.id} style={{ gap: 6, backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.hair, padding: space[3] }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
                <Text style={[type.name, { color: c.ink, flex: 1 }]}>{TITLE[a.action]}: {a.target}</Text>
                <Text style={[type.meta, { color: c.ink3 }]}>{timeAgo(a.createdAt)}</Text>
              </View>
              <Text style={[type.meta, { color: c.ink2 }]}>Rule: {a.rule.replace("_", " ")}</Text>
              <Text style={[type.bodySm, { color: c.ink }]}>{a.reason}</Text>
              {a.appeal ? (
                <View style={{ alignSelf: "flex-start", height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: "center", backgroundColor: alpha(c.sun, 0.18) }}>
                  <Text style={[type.label, { fontSize: 12, color: c.sunInk }]}>{APPEAL[a.appeal.status]}</Text>
                </View>
              ) : null}
            </View>
          ))}
          {data.cursor && <Button label="Show more" kind="secondary" busy={more} onPress={loadMore} style={{ alignSelf: "center" }} />}
        </View>
      )}
    </Screen>
  );
}
