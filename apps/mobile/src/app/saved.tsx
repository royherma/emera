import { useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { GridSkeleton, SquareGrid } from "@/components/Grid";
import { Screen } from "@/components/Screen";
import { Button, EmptyState, ErrorState, IconButton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLayout } from "@/lib/layout";
import { space, type } from "@/lib/theme";
import type { Post } from "@/lib/types";
import { useResource } from "@/state/resource";
import { useTheme } from "@/state/theme";

export default function Saved() {
  const router = useRouter();
  const { c } = useTheme();
  const { column } = useLayout();
  const { data, error, loading, retry, refreshing, reload } = useResource(() => api.saved(), "saved");
  const [more, setMore] = useState<{ posts: Post[]; cursor: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const posts = [...(data?.posts ?? []), ...(more?.posts ?? [])];
  const cursor = more ? more.cursor : data?.cursor ?? null;

  const loadMore = async () => {
    if (!cursor) return;
    setBusy(true);
    try {
      const next = await api.saved(cursor);
      setMore({ posts: [...(more?.posts ?? []), ...next.posts], cursor: next.cursor });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen onRefresh={() => (setMore(null), reload())} refreshing={refreshing} maxWidth={column + 64}>
      <View style={{ width: column, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], marginBottom: space[4] }}>
          <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/me"))} />
          <Text style={[type.h1, { color: c.ink }]}>Saved</Text>
        </View>
        {error && !data ? (
          <ErrorState message={error} onRetry={retry} />
        ) : loading || !data ? (
          <GridSkeleton width={column} />
        ) : posts.length === 0 ? (
          <EmptyState icon="bookmark" title="Nothing saved yet" body="Tap the bookmark on any post to keep it here. Only you can see this." />
        ) : (
          <>
            <SquareGrid posts={posts} width={column} from="saved" cursor={cursor} />
            {cursor ? <Button label="Show more" kind="secondary" busy={busy} onPress={loadMore} style={{ marginTop: space[4] }} /> : null}
          </>
        )}
      </View>
    </Screen>
  );
}
