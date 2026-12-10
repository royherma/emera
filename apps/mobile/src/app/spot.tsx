import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { Banner, Button, Field, IconButton } from "@/components/ui";
import { api } from "@/lib/api";
import { alpha, space, type } from "@/lib/theme";
import { ApiError } from "@/lib/types";
import { useTheme } from "@/state/theme";

export default function Spot() {
  const { id = "", handle = "" } = useLocalSearchParams<{ id: string; handle?: string }>();
  const router = useRouter();
  const { c } = useTheme();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"new" | "duplicate" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const maker = handle ? `@${handle}` : "the maker";
  const back = () => (router.canGoBack() ? router.back() : router.replace("/feed"));

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.spotCopy(id, url.trim());
      setDone(r.duplicate ? "duplicate" : "new");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen maxWidth={560}>
      <View style={{ marginBottom: space[3] }}>
        <IconButton icon="back" label="Back" onPress={back} />
      </View>
      {done ? (
        <View style={{ gap: space[3], alignItems: "flex-start" }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: alpha(c.sun, 0.16), alignItems: "center", justifyContent: "center" }}>
            <Icon name="check" size={26} color={c.sunInk} strokeWidth={2.2} />
          </View>
          <Text style={[type.h1, { color: c.ink }]}>{done === "duplicate" ? "Already on their list" : `Sent to ${maker}`}</Text>
          <Text style={[type.body, { color: c.ink2 }]}>
            {done === "duplicate"
              ? `Someone already spotted that page. ${maker} can take it down from Protect.`
              : `${maker} sees it in Protect and can take it down in one tap. They are not told who sent it.`}
          </Text>
          <Button label="Done" onPress={back} style={{ marginTop: space[2] }} />
        </View>
      ) : (
        <View style={{ gap: space[4] }}>
          <View style={{ gap: space[2] }}>
            <Text style={[type.h1, { color: c.ink }]}>Spotted a copy?</Text>
            <Text style={[type.body, { color: c.ink2 }]}>{`Seen this post somewhere else without credit to ${maker}? Paste the link and we pass it to them.`}</Text>
          </View>
          {error && <Banner text={error} />}
          <Field
            label="Link to the copy"
            value={url}
            onChangeText={setUrl}
            placeholder="https://www.instagram.com/p/..."
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            maxLength={2000}
          />
          <Button label="Send to the maker" icon="send" busy={busy} disabled={!url.trim()} onPress={submit} style={{ alignSelf: "flex-start" }} />
        </View>
      )}
    </Screen>
  );
}
