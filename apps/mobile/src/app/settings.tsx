import { useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Avatar } from "@/components/Avatar";
import { Screen } from "@/components/Screen";
import { Banner, Button, IconButton, Segmented } from "@/components/ui";
import { api } from "@/lib/api";
import brand from "@/lib/brand";
import { API_URL, MOCK } from "@/lib/config";
import { copyText, saveJsonFile, shareLink } from "@/lib/share";
import { radius, space, type } from "@/lib/theme";
import { ApiError } from "@/lib/types";
import { useAuth } from "@/state/auth";
import { resetChatSettings, saveChatSettings, useChatSettings } from "@/state/chatSettings";
import { useTheme } from "@/state/theme";
import { useToast } from "@/state/toast";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space[3], paddingVertical: space[4] }}>
      <Text style={[type.section, { color: c.ink }]}>{title}</Text>
      {children}
    </View>
  );
}

export default function Settings() {
  const router = useRouter();
  const toast = useToast();
  const { c, mode, setMode } = useTheme();
  const { user, signOut, deleteAccount } = useAuth();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [invite, setInvite] = useState<{ code: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chat = useChatSettings();
  const saveChat = (input: Parameters<typeof saveChatSettings>[0]) => saveChatSettings(input).catch(() => toast("Couldn't save that. Try again."));

  const makeInvite = async () => {
    setBusy(true);
    setError(null);
    try {
      setInvite(await api.createInvite());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen maxWidth={640}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], marginBottom: space[4] }}>
        <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/me"))} />
        <Text style={[type.h1, { color: c.ink }]}>Settings</Text>
      </View>

      {user && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], backgroundColor: c.surface, borderRadius: radius.card, padding: space[4], borderWidth: 1, borderColor: c.hair }}>
          <Avatar user={user} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={[type.title, { color: c.ink }]}>{user.displayName}</Text>
            <Text style={[type.meta, { color: c.ink3 }]}>@{user.handle}</Text>
          </View>
          <Button label="Edit profile" kind="secondary" onPress={() => router.push("/edit-profile")} />
        </View>
      )}

      <Section title="Protection">
        <Text style={[type.body, { color: c.ink2 }]}>Found what you made somewhere else? We help file the takedown.</Text>
        <View style={{ flexDirection: "row", gap: space[2], flexWrap: "wrap" }}>
          <Button label="I found a copy" icon="flag" onPress={() => router.push("/report")} />
          <Button label="My reports" kind="secondary" onPress={() => router.push("/reports")} />
        </View>
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="Moderation">
        <Text style={[type.body, { color: c.ink2 }]}>Every removal is public with its rule and reason, and anyone it affects can appeal.</Text>
        <Button label="Moderation log" icon="shield" kind="secondary" onPress={() => router.push("/mod-log")} style={{ alignSelf: "flex-start" }} />
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="Appearance">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "day", label: "Day", icon: "sun" },
            { value: "night", label: "Night", icon: "moon" },
            { value: "auto", label: "Auto", icon: "auto" },
          ]}
        />
        <Text style={[type.meta, { color: c.ink2 }]}>Auto follows your device.</Text>
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="Messages">
        <Text style={[type.bodySm, { color: c.ink2 }]}>Who can start a conversation with you</Text>
        <Segmented
          value={chat.dmFrom}
          onChange={(dmFrom) => saveChat({ dmFrom })}
          options={[
            { value: "everyone", label: "Everyone" },
            { value: "following", label: "People I follow" },
            { value: "nobody", label: "No one" },
          ]}
        />
        <Text style={[type.bodySm, { color: c.ink2, marginTop: space[2] }]}>Channels next to your feed</Text>
        <Segmented
          value={chat.channelsHidden ? "hide" : "show"}
          onChange={(v) => saveChat({ channelsHidden: v === "hide" })}
          options={[
            { value: "show", label: "Show" },
            { value: "hide", label: "Hide" },
          ]}
        />
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="Invite a friend">
        <Text style={[type.body, { color: c.ink2 }]}>Send a link to someone whose creations you love.</Text>
        {invite ? (
          <View style={{ gap: space[3], backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.hair, padding: space[4] }}>
            <Text selectable style={[type.h1, { color: c.ink, letterSpacing: 2 }]}>{invite.code}</Text>
            <Text selectable style={[type.bodySm, { color: c.ink2 }]}>{invite.url}</Text>
            <View style={{ flexDirection: "row", gap: space[2], flexWrap: "wrap" }}>
              <Button label="Copy link" icon="copy" kind="secondary" onPress={async () => (await copyText(invite.url), toast("Invite link copied"))} />
              <Button label="Share" icon="share" kind="secondary" onPress={async () => (await shareLink(invite.url, `Join me on ${brand.name}`)) === "copied" && toast("Invite link copied")} />
            </View>
          </View>
        ) : (
          <Button label="Get my invite link" icon="userplus" busy={busy} onPress={makeInvite} style={{ alignSelf: "flex-start" }} />
        )}
        {error && <Banner text={error} />}
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="Bring your posts">
        <Text style={[type.body, { color: c.ink2 }]}>Bring posts over from Bluesky, Mastodon, Pixelfed or your blog, and keep new ones coming.</Text>
        <Button label="Bring your posts" icon="layers" kind="secondary" onPress={() => router.push("/connect")} style={{ alignSelf: "flex-start" }} />
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="Protect">
        <Text style={[type.body, { color: c.ink2 }]}>We scan the web for copies of what you create and help you take them down.</Text>
        <Button label="Emera Protect" icon="shield" kind="secondary" onPress={() => router.push("/protect")} style={{ alignSelf: "flex-start" }} />
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="Privacy">
        <Text style={[type.body, { color: c.ink2 }]}>See who you have blocked or muted, and undo it any time.</Text>
        <Button label="Blocked and muted" icon="shield" kind="secondary" onPress={() => router.push("/blocked")} style={{ alignSelf: "flex-start" }} />
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      {user?.admin ? (
        <Section title="Admin">
          <Button label="Roles" icon="shield" kind="secondary" onPress={() => router.push("/roles")} style={{ alignSelf: "flex-start" }} />
        </Section>
      ) : null}

      <Section title="Your data">
        <Text style={[type.body, { color: c.ink2 }]}>Everything you posted and said, as one file you keep.</Text>
        <Button
          label="Download my data"
          icon="share"
          kind="secondary"
          busy={exporting}
          style={{ alignSelf: "flex-start" }}
          onPress={async () => {
            setExporting(true);
            try {
              const file = await api.exportData();
              await saveJsonFile(file.filename, file.json);
            } catch (e) {
              toast(e instanceof ApiError ? e.message : "Couldn't prepare your data. Try again.");
            } finally {
              setExporting(false);
            }
          }}
        />
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="Account">
        <Button label="Sign out" icon="logout" kind="secondary" onPress={() => (resetChatSettings(), signOut())} style={{ alignSelf: "flex-start" }} />
        {!confirmDelete ? (
          <Button label="Delete account" kind="danger" onPress={() => setConfirmDelete(true)} style={{ alignSelf: "flex-start" }} />
        ) : (
          <View style={{ gap: space[3] }}>
            <Text style={[type.body, { color: c.ink }]}>This deletes your account, posts, photos, videos and messages for good.</Text>
            <View style={{ flexDirection: "row", gap: space[3], flexWrap: "wrap" }}>
              <Button
                label="Delete for good"
                kind="danger"
                busy={deleting}
                onPress={async () => {
                  setDeleting(true);
                  try {
                    resetChatSettings();
                    await deleteAccount();
                  } catch (e) {
                    setDeleting(false);
                    toast(e instanceof ApiError ? e.message : "Couldn't delete your account. Try again.");
                  }
                }}
              />
              <Button label="Keep my account" kind="secondary" onPress={() => setConfirmDelete(false)} />
            </View>
          </View>
        )}
      </Section>

      <View style={{ height: 1, backgroundColor: c.hair }} />
      <Section title="About">
        <Text style={[type.body, { color: c.ink }]}>{brand.name}: {brand.tagline}</Text>
        <Text style={[type.bodySm, { color: c.ink2 }]}>Open source and nonprofit. {MOCK ? "Preview mode: everything stays on this device and resets when you reload." : `Connected to ${API_URL}`}</Text>
      </Section>
    </Screen>
  );
}
