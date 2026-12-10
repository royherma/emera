import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { MediaImage } from "@/components/Media";
import { Banner, Button, EmptyState, ErrorState, IconButton, Pulse } from "@/components/ui";
import { api } from "@/lib/api";
import { confirmAsk } from "@/lib/share";
import { radius, space, type } from "@/lib/theme";
import { ApiError } from "@/lib/types";
import type { Post } from "@/lib/types";
import { useResource } from "@/state/resource";
import { useTheme } from "@/state/theme";

const COLS = 3;
const GAP = 3;

export default function Drafts() {
  const router = useRouter();
  const { c } = useTheme();
  const { data, error, loading, retry, setData } = useResource(api.drafts, "drafts");
  const [open, setOpen] = useState<Post | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const close = () => {
    setOpen(null);
    setProblem(null);
  };
  const drop = (id: string) => {
    setData((data ?? []).filter((d) => d.id !== id));
    close();
  };
  const choose = (p: Post) => {
    setOpen(p);
    setCaption(p.caption);
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await fn();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const publish = (p: Post) =>
    run(async () => {
      const live = await api.publishDraft(p.id, caption);
      drop(p.id);
      router.replace({ pathname: "/p/[id]", params: { id: live.id } });
    });
  const remove = (p: Post) => confirmAsk("Delete this draft?", "It is gone for good.", "Delete", () => void run(async () => { await api.deletePost(p.id); drop(p.id); }));

  const back = () => (open ? close() : router.canGoBack() ? router.back() : router.replace("/me"));

  return (
    <Screen maxWidth={760}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], marginBottom: space[4] }}>
        <IconButton icon="back" label="Back" onPress={back} />
        <Text style={[type.h1, { color: c.ink }]}>Drafts</Text>
      </View>
      {open ? (
        <View style={{ gap: space[4] }}>
          <View style={{ height: 360, borderRadius: radius.media, overflow: "hidden" }}>
            <MediaImage media={open.media[0]} style={{ flex: 1 }} fit="contain" />
          </View>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            placeholder="Write a caption"
            placeholderTextColor={c.ink3}
            selectionColor={c.sun}
            multiline
            maxLength={500}
            style={[{ minHeight: 96, borderRadius: radius.field, backgroundColor: c.sunk, padding: space[4], fontFamily: type.body.fontFamily, fontSize: 16, lineHeight: 24, color: c.ink, textAlignVertical: "top" }, { outlineStyle: "none" } as object]}
          />
          {problem && <Banner text={problem} />}
          <Button label="Post" size="lg" busy={busy} onPress={() => publish(open)} />
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => remove(open)} hitSlop={8} style={{ alignSelf: "center", paddingVertical: space[2] }}>
            <Text style={[type.name, { color: c.ink2 }]}>Delete</Text>
          </Pressable>
        </View>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={retry} />
      ) : loading || !data ? (
        <Pulse style={{ height: 160, borderRadius: radius.card }} />
      ) : data.length === 0 ? (
        <EmptyState icon="image" title="No drafts" body="Pick something to share, then tap Save draft." action={<Button label="New post" icon="plus" onPress={() => router.push("/upload")} />} />
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
          {data.map((p) => (
            <Pressable key={p.id} accessibilityRole="button" accessibilityLabel="Open draft" onPress={() => choose(p)} style={{ width: `${100 / COLS - 1}%`, aspectRatio: 3 / 4, borderRadius: radius.tile - 4, overflow: "hidden" }}>
              <MediaImage media={p.media[0]} style={{ flex: 1 }} playSize={28} />
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}
