import { Linking, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { ErrorState, IconButton, Pulse } from "@/components/ui";
import { api } from "@/lib/api";
import { radius, space, type } from "@/lib/theme";
import { useResource } from "@/state/resource";
import { useTheme } from "@/state/theme";

export default function FeedRules() {
  const router = useRouter();
  const { c } = useTheme();
  const { data, error, loading, retry } = useResource(() => api.feedRules(), "feed-rules");

  return (
    <Screen maxWidth={640}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], marginBottom: space[4] }}>
        <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <Text style={[type.h1, { color: c.ink }]}>How feeds work</Text>
      </View>
      <Text style={[type.body, { color: c.ink2, marginBottom: space[4] }]}>Nothing here is ranked for you. Every post is in your feed for one of these reasons, and the code that decides is open.</Text>
      {error && !data ? (
        <ErrorState message={error} onRetry={retry} />
      ) : loading || !data ? (
        <View style={{ gap: space[3] }}>
          {[0, 1, 2].map((i) => (
            <Pulse key={i} style={{ height: 64, borderRadius: 14 }} />
          ))}
        </View>
      ) : (
        <View style={{ gap: space[3] }}>
          {data.map((r) => (
            <View key={r.id} style={{ gap: space[1], padding: space[4], borderRadius: radius.field, backgroundColor: c.sunk }}>
              <Text style={[type.body, { color: c.ink }]}>{r.template.replace("{handle}", "@maker").replace("{q}", "your words").replace("{n}", "12")}</Text>
              <Text accessibilityRole="link" style={[type.meta, { color: c.ink3 }]} onPress={() => void Linking.openURL(r.source)}>
                Read the code
              </Text>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
