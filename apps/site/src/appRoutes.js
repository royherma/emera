// Must mirror every file route in apps/mobile/src/app (test/soft404.test.mjs fails on drift), plus /offline from the app's service worker.
const FIXED = new Set([
  "", "blocked", "chat", "code", "connect", "earnings", "edit-profile", "explore", "feed", "flag", "fund", "handle", "invites", "me",
  "messages", "messages/compose", "notifications", "offline", "protect", "protect-step", "report", "reports", "roles", "search",
  "settings", "sign-in", "upload", "watch", "welcome",
]);

const WITH_PARAM = /^(comments|followers|following|fund|invite|messages|p|posts|u|views)\/[^/]+$/;

const API_PAGE = /^(@[A-Za-z0-9_]+(\/feed\.xml)?|p\/[^/]+\/spotted)$/;

export function isKnownRoute(pathname) {
  const path = pathname
    .replace(/%40/g, "@")
    .replace(/%28/gi, "(")
    .replace(/%29/g, ")")
    .replace(/\/\((auth|tabs)\)(?=\/|$)/g, "")
    .replace(/^\/+|\/+$/g, "");
  return FIXED.has(path) || WITH_PARAM.test(path) || API_PAGE.test(path);
}
