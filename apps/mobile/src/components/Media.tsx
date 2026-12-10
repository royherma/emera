import { type ComponentRef, createElement, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dimensions, Platform, Pressable, StyleProp, View, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { VideoView, useVideoPlayer } from "expo-video";
import { useEvent } from "expo";
import { Art } from "./Art";
import { imageSource, isMockArt } from "@/lib/mockPhotos";
import { Icon } from "./Icon";
import { Glass } from "./ui";
import { useTheme } from "@/state/theme";
import { sun, type } from "@/lib/theme";
import { Text } from "react-native";
import type { Media, Post } from "@/lib/types";
import { useProofSheet } from "./ProofSheet";
import { storage } from "@/lib/storage";
import { WATCH_MS } from "@/state/views";
import { cueAt, loadCaptions, type Cue } from "@/lib/captions";

export type Veil = { veiled: boolean; reveal: () => void };

export function useVeil(sensitive?: boolean): Veil {
  const [shown, setShown] = useState(false);
  return { veiled: !!sensitive && !shown, reveal: () => setShown(true) };
}

function VeilCover({ veil, small }: { veil: Veil; small: boolean }) {
  if (!veil.veiled) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Sensitive. Tap to show" onPress={veil.reveal} style={[full, { alignItems: "center", justifyContent: "center", backgroundColor: web ? "rgba(14,10,8,0.3)" : "rgba(14,10,8,0.92)" }]}>
      {!small && <Text style={[type.label, { color: "#fff", fontSize: 15 }]}>Sensitive</Text>}
    </Pressable>
  );
}

export function MediaImage({ media, style, fit = "cover", playSize = 48, sensitive, veil }: { media: Media; style?: StyleProp<ViewStyle>; fit?: "cover" | "contain"; playSize?: number; sensitive?: boolean; veil?: Veil }) {
  const { c } = useTheme();
  const own = useVeil(sensitive && !veil);
  const v = veil ?? own;
  const art = isMockArt(media.url);
  return (
    <View style={[{ overflow: "hidden", backgroundColor: c.sunk }, style]}>
      <View style={[{ width: "100%", height: "100%" }, v.veiled && web ? ({ filter: "blur(28px)", transform: [{ scale: 1.1 }] } as object) : null]}>
        {art ? <Art seed={media.url} /> : media.kind === "video" ? <VideoStill media={media} fit={fit} /> : <Image source={imageSource(media.url)} alt={media.alt || undefined} style={{ width: "100%", height: "100%" }} contentFit={fit} transition={180} />}
      </View>
      <VeilCover veil={v} small={playSize > 0 && playSize < 30} />
      {!v.veiled && media.kind === "video" && playSize > 0 && (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
          <Glass style={{ width: playSize, height: playSize, borderRadius: playSize / 2, paddingLeft: 3 }}>
            <Icon name="play" size={playSize * 0.45} color="#fff" />
          </Glass>
        </View>
      )}
    </View>
  );
}

export function SignedMark({ compact = false, post }: { compact?: boolean; post?: Post }) {
  const openProof = useProofSheet();
  const mark = (
    <Glass style={{ height: compact ? 20 : 28, paddingHorizontal: compact ? 0 : 11, paddingLeft: compact ? 0 : 8, width: compact ? 20 : undefined, borderRadius: 99, gap: 5 }}>
      <Icon name="shield" size={compact ? 12 : 16} color={sun.sunHigh} strokeWidth={2} />
      {!compact && <Text style={[type.label, { color: "#fff", fontSize: 12, letterSpacing: 0.1 }]}>Proof</Text>}
    </Glass>
  );
  if (!post) return mark;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Show proof" hitSlop={8} onPress={() => openProof(post)}>
      {mark}
    </Pressable>
  );
}

export function IndexChip({ index, total }: { index: number; total: number }) {
  return (
    <Glass style={{ height: 24, paddingHorizontal: 9, borderRadius: 99, gap: 5 }}>
      <Icon name="layers" size={13} color="#fff" strokeWidth={2} />
      <Text style={[type.label, { color: "#fff", fontSize: 11, letterSpacing: 0.1 }]}>
        {index}/{total}
      </Text>
    </Glass>
  );
}

const web = Platform.OS === "web";
const full = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;
// expo-video on web hands this style to a raw <video>, which ignores insets and keeps its file size without width/height.
const fill = { ...full, width: "100%", height: "100%" } as const;

function VideoStill({ media, fit }: { media: Media; fit: "cover" | "contain" }) {
  if (media.posterUrl) return <Image source={{ uri: media.posterUrl }} alt={media.alt || undefined} style={{ width: "100%", height: "100%" }} contentFit={fit} transition={180} />;
  if (web) return createElement("video", { src: `${media.url}#t=0.5`, preload: "metadata", muted: true, playsInline: true, style: { width: "100%", height: "100%", objectFit: fit, display: "block", backgroundColor: "#140f0b" } });
  return <View style={{ flex: 1, backgroundColor: "#140f0b" }} />;
}

const SOUND_KEY = "emera.sound";
let soundOn = false;
let unlocked = !web;
const soundListeners = new Set<() => void>();
const notify = () => soundListeners.forEach((l) => l());
const effectiveSound = () => soundOn && unlocked;
function setSound(on: boolean) {
  soundOn = on;
  unlocked = true;
  notify();
  void storage.set(SOUND_KEY, on ? "on" : null);
}
void storage.get(SOUND_KEY).then((v) => {
  if (v === "on") (soundOn = true), notify();
});
function useSound() {
  return useSyncExternalStore((l) => (soundListeners.add(l), () => soundListeners.delete(l)), effectiveSound, () => false);
}

const CAPTIONS_KEY = "emera.captions";
let captionsOn = false;
const captionListeners = new Set<() => void>();
function setCaptions(on: boolean) {
  captionsOn = on;
  captionListeners.forEach((l) => l());
  void storage.set(CAPTIONS_KEY, on ? "on" : null);
}
void storage.get(CAPTIONS_KEY).then((v) => {
  if (v === "on") (captionsOn = true), captionListeners.forEach((l) => l());
});
function useCaptionsOn() {
  return useSyncExternalStore((l) => (captionListeners.add(l), () => captionListeners.delete(l)), () => captionsOn, () => false);
}

if (web && typeof document !== "undefined") {
  // Browsers refuse to autoplay with sound until the first tap or key, so a saved "sound on" waits for it.
  const unlock = (e: Event) => {
    if ((e.target as Element | null)?.closest?.('[data-testid="sound-button"]')) return; // the button sets sound itself; unlocking first flips its toggle
    unlocked = true;
    notify();
    document.removeEventListener("pointerdown", unlock, true);
    document.removeEventListener("keydown", unlock, true);
  };
  document.addEventListener("pointerdown", unlock, true);
  document.addEventListener("keydown", unlock, true);
  for (const t of ["contextmenu", "dragstart"]) document.addEventListener(t, (e) => (e.target as Element | null)?.closest?.("img, video") && e.preventDefault());
  const css = document.createElement("style");
  css.textContent = "img, video { -webkit-user-drag: none; -webkit-touch-callout: none; user-select: none; }";
  document.head.appendChild(css);
}

export function useInView(ratio = 0.6) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current as unknown as Element | null;
    if (web && node && typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(([e]) => setInView(e.intersectionRatio >= ratio), { threshold: [0, ratio, 1] });
      io.observe(node);
      return () => io.disconnect();
    }
    const id = setInterval(() => {
      ref.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        if (!h) return setInView(false);
        const visible = Math.min(y + h, Dimensions.get("window").height) - Math.max(y, 0);
        setInView(visible / h >= ratio);
      });
    }, 350);
    return () => clearInterval(id);
  }, [ratio]);
  return [ref, inView] as const;
}

function LivePlayer({ media, fit, tapToPause, onPlaying }: { media: Media; fit: "cover" | "contain"; tapToPause: boolean; onPlaying: (on: boolean) => void }) {
  const sound = useSound();
  const [started, setStarted] = useState(false);
  const [held, setHeld] = useState(false);
  const player = useVideoPlayer(media.url, (p) => {
    p.loop = true;
    p.muted = !effectiveSound();
    p.play();
  });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  useEffect(() => {
    if (status === "readyToPlay" && !held) player.play();
  }, [player, status, held]);
  useEffect(() => {
    if (isPlaying) setStarted(true);
    onPlaying(isPlaying);
  }, [isPlaying, onPlaying]);
  useEffect(() => {
    player.muted = !sound;
  }, [player, sound]);
  const captionsOn = useCaptionsOn();
  const [cues, setCues] = useState<Cue[]>([]);
  const showCaptions = captionsOn && !!media.captionsUrl;
  useEffect(() => {
    if (!showCaptions) return;
    let live = true;
    void loadCaptions(media.captionsUrl!).then((c) => live && setCues(c));
    return () => void (live = false);
  }, [showCaptions, media.captionsUrl]);
  useEffect(() => {
    player.timeUpdateEventInterval = showCaptions ? 0.25 : 0;
  }, [player, showCaptions]);
  const { currentTime } = useEvent(player, "timeUpdate", { currentTime: 0, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0 });
  const line = showCaptions ? cueAt(cues, currentTime) : null;
  const toggle = () => {
    const was = player.playing;
    if (was) player.pause();
    else player.play();
    setHeld(was);
  };
  return (
    <>
      <VideoView player={player} style={[fill, { opacity: started ? 1 : 0 }]} nativeControls={false} contentFit={fit} playsInline />
      {line && (
        <View pointerEvents="none" style={{ position: "absolute", left: 16, right: 16, bottom: 50, alignItems: "center" }}>
          <Text style={{ color: "#fff", fontSize: 15, lineHeight: 20, fontWeight: "600", textAlign: "center", backgroundColor: "rgba(0,0,0,0.62)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: "hidden" }}>{line}</Text>
        </View>
      )}
      {tapToPause && (
        <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? "Pause" : "Play"} onPress={toggle} style={[full, { alignItems: "center", justifyContent: "center" }]}>
          {started && !isPlaying && (
            <Glass style={{ width: 64, height: 64, borderRadius: 32, paddingLeft: 4 }}>
              <Icon name="play" size={28} color="#fff" />
            </Glass>
          )}
        </Pressable>
      )}
    </>
  );
}

function SoundButton() {
  const sound = useSound();
  return (
    <Pressable testID="sound-button" accessibilityRole="button" accessibilityLabel={sound ? "Turn sound off" : "Turn sound on"} hitSlop={12} onPress={() => setSound(!sound)} style={{ position: "absolute", right: 10, bottom: 10 }}>
      <Glass style={{ width: 30, height: 30, borderRadius: 15 }}>
        <Icon name={sound ? "sound" : "muted"} size={15} color="#fff" strokeWidth={2} />
      </Glass>
    </Pressable>
  );
}

function CaptionsButton() {
  const on = useCaptionsOn();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={on ? "Turn captions off" : "Turn captions on"} hitSlop={12} onPress={() => setCaptions(!on)} style={{ position: "absolute", right: 48, bottom: 10 }}>
      <Glass style={{ width: 30, height: 30, borderRadius: 15, opacity: on ? 1 : 0.7 }}>
        <Icon name="captions" size={16} color={on ? sun.sunHigh : "#fff"} strokeWidth={2} />
      </Glass>
    </Pressable>
  );
}

export function InlineVideo({ media, style, fit = "cover", tapToPause = false, onWatched, sensitive }: { media: Media; style?: StyleProp<ViewStyle>; fit?: "cover" | "contain"; tapToPause?: boolean; onWatched?: () => void; sensitive?: boolean }) {
  const [ref, inView] = useInView();
  const [playing, setPlaying] = useState(false);
  const veil = useVeil(sensitive);
  const live = inView && !veil.veiled && !media.url.startsWith("mock:");
  useEffect(() => {
    if (!live) setPlaying(false);
  }, [live]);
  const watchedRef = useRef(onWatched);
  watchedRef.current = onWatched;
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => watchedRef.current?.(), WATCH_MS);
    return () => clearTimeout(t);
  }, [playing]);
  return (
    <View ref={ref} style={[{ overflow: "hidden", backgroundColor: "#140f0b" }, style]}>
      <MediaImage media={media} style={full} fit={fit} playSize={playing || live ? 0 : 56} veil={veil} />
      {live && <LivePlayer media={media} fit={fit} tapToPause={tapToPause} onPlaying={setPlaying} />}
      {live && <SoundButton />}
      {live && media.captionsUrl && <CaptionsButton />}
    </View>
  );
}

export function VideoPreview({ uri, style }: { uri: string; style?: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    p.loop = true;
    p.play();
  });
  return <VideoView player={player} style={[{ backgroundColor: "#000", width: "100%", height: "100%" }, style]} nativeControls={false} contentFit="cover" playsInline />;
}

export function MediaFull({ media, style, onWatched, sensitive }: { media: Media; style?: StyleProp<ViewStyle>; onWatched?: () => void; sensitive?: boolean }) {
  if (media.kind === "video") return <InlineVideo media={media} style={style} fit="contain" tapToPause onWatched={onWatched} sensitive={sensitive} />;
  return <MediaImage media={media} style={style} fit="contain" playSize={60} sensitive={sensitive} />;
}
