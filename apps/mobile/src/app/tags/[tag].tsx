import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { GridSkeleton, SquareGrid } from "@/components/Grid";
import { Screen } from "@/components/Screen";
import { Button, EmptyState, ErrorState, IconButton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLayout } from "@/lib/layout";
import { space, type } from "@/lib/theme";
import type { Post } from "@/lib/types";
import { useResource } from "@/state/resource";
import { useTheme } from "@/state/theme";

type Page = { posts: Post[]; cursor: string | null };

export default function TagPage() {
  const { tag: raw } = useLocalSearchParams<{ tag: string }>();
  const tag = String(raw ?? "").replace(/^#/, "").toLowerCase();
  const router = useRouter();
  const { c } = useTheme();
  const { wide, column } = useLayout();
  const { data, error, loading, refreshing, reload, retry, setData } = useResource<Page>(() => api.tag(tag), `tag:${tag}`);
  const [more, setMore] = useState(false);

  const loadMore = async () => {
    if (!data?.cursor) return;
    setMore(true);
    try {
      const next = await api.tag(tag, data.cursor);
      const seen = new Set(data.posts.map((p) => p.id));
      setData({ posts: [...data.posts, ...next.posts.filter((p) => !seen.has(p.id))], cursor: next.cursor });
    } finally {
      setMore(false);
    }
  };

  return (
    <Screen onRefresh={reload} refreshing={refreshing} maxWidth={wide ? column + 64 : undefined}>
      <View style={{ width: column, alignSelf: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[2], marginBottom: space[3] }}>
        <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/feed"))} />
        <Text style={[type.h2, { color: c.ink, flex: 1 }]}>#{tag}</Text>
      </View>
      {error && !data ? (
        <ErrorState message={error} onRetry={retry} />
      ) : loading || !data ? (
        <GridSkeleton width={column} />
      ) : data.posts.length === 0 ? (
        <EmptyState icon="image" title="Nothing here yet" body={`Posts with #${tag} show up here.`} />
      ) : (
        <>
          <SquareGrid posts={data.posts} width={column} from={`#${tag}`} cursor={data.cursor} />
          {data.cursor ? (
            <View style={{ alignItems: "center", paddingTop: space[3] }}>
              <Button label="Show more" kind="secondary" busy={more} onPress={loadMore} />
            </View>
          ) : null}
        </>
      )}
      </View>
    </Screen>
  );
}
