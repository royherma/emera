import { useState } from "react";
import { TextInput, View } from "react-native";
import { Banner, Button } from "./ui";
import { api } from "@/lib/api";
import { radius, space, type } from "@/lib/theme";
import { ApiError, type Post } from "@/lib/types";
import { useSheetBody, type SheetBody } from "@/state/sheet";
import { useTheme } from "@/state/theme";

function CaptionBody({ post, close, onSaved }: { post: Post; close: (then?: () => void) => void; onSaved: (p: Post) => void }) {
  const { c } = useTheme();
  const [text, setText] = useState(post.caption);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await api.updatePost(post.id, text.trim());
      close(() => onSaved(next));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: space[3], paddingHorizontal: space[2], paddingBottom: space[2] }}>
      <TextInput
        value={text}
        onChangeText={setText}
        autoFocus
        multiline
        maxLength={2200}
        placeholder="Write a caption"
        placeholderTextColor={c.ink3}
        selectionColor={c.sun}
        accessibilityLabel="Caption"
        style={[type.body, { minHeight: 110, maxHeight: 220, borderRadius: radius.field, backgroundColor: c.sunk, padding: space[3], color: c.ink, textAlignVertical: "top", outlineStyle: "none" } as object]}
      />
      {error ? <Banner tone="error" text={error} /> : null}
      <Button label="Save" onPress={save} busy={busy} disabled={text.trim() === post.caption} />
    </View>
  );
}

export function useCaptionSheet(onSaved: (p: Post) => void) {
  const open = useSheetBody();
  return (post: Post) => open(((close) => <CaptionBody post={post} close={close} onSaved={onSaved} />) as SheetBody);
}
