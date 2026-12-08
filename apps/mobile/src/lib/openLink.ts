import { Alert, Linking } from "react-native";

export function openLink(url: string): void {
  const target = /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
  Linking.openURL(target).catch(() => Alert.alert("Could not open this link", target));
}
