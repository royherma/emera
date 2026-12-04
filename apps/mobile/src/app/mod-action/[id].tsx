import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { Banner, Button, ErrorState, Field, IconButton, Pulse } from "@/components/ui";
import { api } from "@/lib/api";
import { space, type } from "@/lib/theme";
import { ApiError } from "@/lib/types";
import { useResource } from "@/state/resource";
import { useTheme } from "@/state/theme";

const HEAD = { remove_post: "We removed your post", appeal_upheld: "Your appeal was reviewed: removal kept", appeal_reversed: "Your appeal was reviewed: removal reversed" } as const;

export default function ModActionScreen() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { c } = useTheme();
  const { data, error, loading, retry, reload } = useResource(() => api.modAction(id), `modaction-${id}`);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.appealModAction(id, text.trim());
      await reload();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const a = data?.action;
  return (
    <Screen maxWidth={560}>
      <View style={{ marginBottom: space[3] }}>
        <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/notifications"))} />
      </View>
      {error && !data ? (
        <ErrorState message={error} onRetry={retry} />
      ) : loading || !a ? (
        <Pulse style={{ height: 160 }} />
      ) : (
        <View style={{ gap: space[4] }}>
          <Text style={[type.h1, { color: c.ink }]}>{HEAD[a.action]}</Text>
          <View style={{ gap: space[2] }}>
            <Text style={[type.label, { color: c.ink2, textTransform: "uppercase", letterSpacing: 0.8 }]}>Rule</Text>
            <Text style={[type.body, { color: c.ink }]}>{a.rule.replace("_", " ")}</Text>
            <Text style={[type.label, { color: c.ink2, textTransform: "uppercase", letterSpacing: 0.8 }]}>Why</Text>
            <Text style={[type.body, { color: c.ink }]}>{a.reason}</Text>
          </View>
          {a.appeal ? (
            <Banner text={a.appeal.status === "open" ? "Your appeal is with a moderator. You will get a notification with the answer." : a.appeal.status === "upheld" ? "A moderator reviewed your appeal and kept the removal." : "A moderator reviewed your appeal and reversed the removal."} />
          ) : data.canAppeal ? (
            <View style={{ gap: space[3] }}>
              <Field label="Appeal" value={text} onChangeText={setText} placeholder="Tell us what we got wrong" maxLength={1000} multiline />
              {err && <Banner text={err} />}
              <Button label="Send" size="lg" busy={busy} disabled={text.trim().length < 3} onPress={send} />
            </View>
          ) : null}
          <Button label="See the public log" kind="secondary" onPress={() => router.push("/mod-log")} style={{ alignSelf: "flex-start" }} />
        </View>
      )}
    </Screen>
  );
}
