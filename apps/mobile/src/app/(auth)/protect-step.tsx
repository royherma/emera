import { useState } from "react";
import { Pressable, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AuthShell } from "@/components/AuthShell";
import { Banner, Button, Field } from "@/components/ui";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/types";
import { safeNext } from "@/lib/next";
import { pendingSignup } from "@/lib/signup";
import { space, type } from "@/lib/theme";
import { useAuth } from "@/state/auth";
import { useTheme } from "@/state/theme";

export default function ProtectStep() {
  const { finishHandle } = useAuth();
  const router = useRouter();
  const { c } = useTheme();
  const next = safeNext(useLocalSearchParams<{ next?: string }>().next);
  const [instagramUrl, setInstagramUrl] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = () => {
    const user = pendingSignup.user;
    pendingSignup.user = null;
    if (user) finishHandle(user);
    router.replace((next ?? "/feed") as never);
  };

  const turnOn = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.protectOptIn({
        instagramUrl: instagramUrl.trim() || undefined,
        note: note.trim() || undefined,
      });
      done();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Get free representation"
      lead="Add your Instagram so we can start watching for copies and helping you. Free, turn off any time."
      back={false}
    >
      <Field
        label="Instagram"
        value={instagramUrl}
        onChangeText={setInstagramUrl}
        placeholder="instagram.com/yourhandle or @handle"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={200}
      />
      <Field
        label="Anything we should help with? (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Someone reposted my art, selling my design, or just want protection"
        multiline
        numberOfLines={2}
        maxLength={500}
      />
      {error && <Banner text={error} />}
      <Button label="Turn on free representation" size="lg" busy={busy} onPress={turnOn} />
      <Pressable accessibilityRole="button" onPress={done} disabled={busy} style={{ alignSelf: "center", paddingVertical: space[2] }}>
        <Text style={[type.bodySm, { color: c.ink2 }]}>Not now</Text>
      </Pressable>
    </AuthShell>
  );
}
