import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Icon } from "@/components/Icon";
import { api } from "@/lib/api";
import { alpha, radius, space, type } from "@/lib/theme";
import type { ProtectPlan } from "@/lib/types";
import { useTheme } from "@/state/theme";

const PLAN_LINE = { free: "We check your newest posts every month", creator: "Creator plan, we check every week", pro: "Pro plan, unlimited checks" } as const;

export function ProtectStrip() {
  const router = useRouter();
  const { c } = useTheme();
  const [plan, setPlan] = useState<ProtectPlan | null>(null);
  const [spotted, setSpotted] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      api
        .protectMe()
        .then(async (me) => {
          if (!live) return;
          setPlan(me);
          if (me.optedIn || me.plan !== "free") {
            const s = await api.spotted();
            if (live) setSpotted(s.filter((x) => x.status === "new").length);
          }
        })
        .catch(() => {});
      return () => {
        live = false;
      };
    }, []),
  );

  if (!plan) return null;
  const off = plan.plan === "free" && !plan.optedIn;
  const title = off ? "Get free representation" : spotted > 0 ? `${spotted} ${spotted === 1 ? "copy" : "copies"} spotted for you` : "Your work is protected";
  const body = off ? "We watch the web for copies of your work and file takedowns for you" : spotted > 0 ? "Take them down in one tap" : PLAN_LINE[plan.plan];
  const hot = off || spotted > 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      onPress={() => router.push(off ? { pathname: "/protect", params: { optin: "1" } } : "/protect")}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space[3],
        padding: space[3],
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: hot ? c.sun : c.hair,
        backgroundColor: hot ? alpha(c.sun, 0.1) : c.surface,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: alpha(c.sun, 0.18) }}>
        <Icon name="shield" size={20} color={c.sunInk} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.title, { color: c.ink }]}>{title}</Text>
        <Text numberOfLines={2} style={[type.bodySm, { color: c.ink2 }]}>{body}</Text>
      </View>
    </Pressable>
  );
}
