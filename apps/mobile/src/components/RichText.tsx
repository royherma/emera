import { Text, type TextProps } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "@/state/theme";

const TOKEN = /(?<![\p{L}\p{N}_&#/@])([#@])([\p{L}\p{N}_]{1,50})(?![\p{L}\p{N}_])/gu;
const HANDLE = /^[a-z0-9_]{3,20}$/i;

export function splitRich(text: string) {
  const parts: { text: string; kind?: "tag" | "handle"; value?: string }[] = [];
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    const isTag = m[1] === "#";
    if (isTag ? /^\d+$/.test(m[2]) : !HANDLE.test(m[2])) continue;
    if (m.index! > at) parts.push({ text: text.slice(at, m.index) });
    parts.push({ text: m[0], kind: isTag ? "tag" : "handle", value: m[2].toLowerCase() });
    at = m.index! + m[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}

export function RichText({ text, linkColor, ...rest }: { text: string; linkColor?: string } & TextProps) {
  const router = useRouter();
  const { c } = useTheme();
  return (
    <Text {...rest}>
      {splitRich(text).map((p, i) =>
        p.kind ? (
          <Text
            key={i}
            accessibilityRole="link"
            style={{ color: linkColor ?? c.sunInk, fontWeight: "600" }}
            onPress={() => (p.kind === "tag" ? router.push({ pathname: "/tags/[tag]", params: { tag: p.value! } }) : router.push({ pathname: "/u/[handle]", params: { handle: p.value! } }))}
          >
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      )}
    </Text>
  );
}
