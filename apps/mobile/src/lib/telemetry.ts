import { Platform } from "react-native";
import { API_URL } from "./config";

export async function trackAppEvent(
  event: "app_open_first" | "protect_opt_in" | "asset_protected" | "receipt_shared" | "onboarding_step" | "impersonator_report",
  meta?: Record<string, unknown>,
) {
  if (!API_URL) return;
  try {
    await fetch(`${API_URL}/v1/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        event,
        platform: Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : "web",
        appVersion: "1.1.0",
        meta,
      }),
    });
  } catch {
    // Telemetry is best-effort and never blocks UX.
  }
}
