import { Text } from "react-native";
import { font, sun } from "@/lib/theme";
import type { Role } from "@/lib/types";
import { useTheme } from "@/state/theme";

const LABEL: Record<Role, string> = { admin: "Admin", mod: "Mod", creator: "Creator" };

export function RoleBadge({ role, automated }: { role?: Role | null; automated?: boolean }) {
  const { c } = useTheme();
  const pill = { fontFamily: font.body.semibold, fontSize: 10, lineHeight: 16, letterSpacing: 0.2, borderRadius: 999, paddingHorizontal: 6, overflow: "hidden" as const };
  const auto = automated ? <Text accessibilityLabel="Automated account" style={[pill, { backgroundColor: c.sunk, color: c.ink2 }]}>Automated</Text> : null;
  if (!role || !LABEL[role]) return auto;
  const look = role === "admin" ? { backgroundColor: sun.sun, color: sun.onSun } : role === "mod" ? { backgroundColor: c.ink, color: c.bg } : { backgroundColor: c.sunk, color: c.sunInk };
  const badge = (
    <Text accessibilityLabel={LABEL[role]} style={[pill, look]}>
      {LABEL[role]}
    </Text>
  );
  return auto ? <>{badge} {auto}</> : badge;
}
