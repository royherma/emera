import { Hono } from 'hono';

export type Why = { rule: string; text: string };

const REPO = 'https://github.com/royherma/emera/blob/main/apps/api/src';

export const FEED_RULES = [
  { id: 'following', template: 'You follow @{handle}', source: `${REPO}/viewer.ts`, emittedBy: 'api' },
  { id: 'newest', template: 'Newest posts from everyone, in time order. Nothing is boosted or paid', source: `${REPO}/posts.ts`, emittedBy: 'api' },
  { id: 'repost', template: '@{handle} reposted it, and you follow @{handle}', source: `${REPO}/posts.ts`, emittedBy: 'api' },
  { id: 'search', template: 'Matches your search for "{q}"', source: `${REPO}/search.ts`, emittedBy: 'api' },
  { id: 'profile', template: "On @{handle}'s page", source: `${REPO}/posts.ts`, emittedBy: 'api' },
  { id: 'sponsor', template: 'A sponsor card the app places after every {n} posts. A sponsor paid to be here, and no post is ranked higher for it', source: `${REPO}/fundRules.ts`, emittedBy: 'app' },
] as const;

const fill = (id: (typeof FEED_RULES)[number]['id'], vars: Record<string, string>): Why => ({
  rule: id,
  text: FEED_RULES.find((r) => r.id === id)!.template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''),
});

export const whyFollowing = (handle: string) => fill('following', { handle });
export const whyNewest = () => fill('newest', {});
export const whyRepost = (handle: string) => fill('repost', { handle });
export const whySearch = (q: string) => fill('search', { q });
export const whyProfile = (handle: string) => fill('profile', { handle });

export const whyRoutes = new Hono();

whyRoutes.get('/v1/feed/rules', (c) => {
  c.header('Cache-Control', 'public, max-age=3600');
  return c.json({ rules: FEED_RULES });
});
