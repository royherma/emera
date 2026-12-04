import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Button } from "./ui";
import { space, type } from "@/lib/theme";
import type { Post } from "@/lib/types";
import { useSheetBody, type SheetBody } from "@/state/sheet";
import { useTheme } from "@/state/theme";

function WhyBody({ why, close }: { why: NonNullable<Post["why"]>; close: (then?: () => void) => void }) {
  const { c } = useTheme();
  const router = useRouter();
  return (
    <View style={{ gap: space[4], paddingHorizontal: space[3], paddingTop: space[2], paddingBottom: space[2] }}>
      <View style={{ gap: 2 }}>
        <Text style={[type.title, { color: c.ink }]}>Why am I seeing this</Text>
        <Text style={[type.meta, { color: c.ink3 }]}>The rule that put this post here</Text>
      </View>
      <Text style={[type.body, { color: c.ink }]}>{why.text}</Text>
      <Button label="How feeds work" kind="secondary" onPress={() => close(() => router.push("/feed-rules"))} />
    </View>
  );
}

export function useWhySheet() {
  const open = useSheetBody();
  return (why: NonNullable<Post["why"]>) => open(((close) => <WhyBody why={why} close={close} />) as SheetBody);
}
