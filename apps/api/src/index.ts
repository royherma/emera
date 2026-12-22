import { Hono } from 'hono';
import * as Sentry from '@sentry/cloudflare';
import { captureError, repeatable } from './cron';
import { cors } from 'hono/cors';
import type { AppEnv, Env } from './env';
import { ApiError } from './http';
import { auth } from './auth';
import { mediaRoutes, runVideoJob, type VideoJob } from './media';
import { postRoutes } from './posts';
import { whyRoutes } from './why';
import { reportRoutes } from './reports';
import { proofRoutes } from './proof';
import { social } from './social';
import { suggestionRoutes } from './suggestions';
import { engageRoutes } from './engage';
import { saveRoutes } from './saves';
import { repostRoutes } from './repost';
import { notificationRoutes } from './notifications';
import { searchRoutes } from './search';
import { profileRoutes } from './profile';
import { flagRoutes } from './flags';
import { fundRoutes, runFundCron } from './fund';
import { stripeRoutes } from './stripe';
import { protectRoutes } from './protect';
import { adviseRoutes } from './advise';
import { scanRoutes, runScan } from './scan';
import { takedownRoutes, runTakedownRecheck } from './takedown';
import { chatRoutes } from './chat';
import { adminRoutes } from './admin';
import { modQueueRoutes } from './modqueue';
import { modLogRoutes } from './modlog';
import { liveSocket } from './live';
import { pages, notFoundPage } from './pages';
import { wallRoutes } from './wall';
import { cardRoutes } from './card';
import { embedRoutes } from './embed';
import { feedRoutes } from './feeds';
import { ingestRoutes, runAutoImports, useApp } from './ingest';
import { oauthRoutes } from './oauth';
import { mcpRoutes } from './mcp';
import { instagramRoutes } from './instagram';
import { writeLimits } from './limits';
import { accountRoutes } from './account';
import { exportRoutes } from './export';
import { spottedRoutes } from './spotted';
import { badgeRoutes } from './badge';
import { brandRoutes } from './brands';
import { telemetryRoutes } from './telemetry';

const app = new Hono<AppEnv>();

app.use('*', async (c, next) => {
  const placeholder = (v: string) => !v || v === 'REPLACE_WITH_SECRET';
  if (c.env.ENVIRONMENT !== 'dev' && c.env.ENVIRONMENT !== 'test' && placeholder(c.env.PROOF_SECRET)) {
    return c.json({ error: { code: 'misconfigured', message: 'Server secrets are not set.' } }, 500);
  }
  await next();
  c.res.headers.set('X-Content-Type-Options', 'nosniff');
});
app.use('/v1/*', cors({ origin: '*', allowHeaders: ['Authorization', 'Content-Type', 'X-TG-Tester'], allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], maxAge: 600 }));
app.use('/media/*', cors({ origin: '*', allowMethods: ['GET', 'HEAD', 'OPTIONS'] }));

app.use('*', writeLimits);

app.get('/health', (c) => c.json({ ok: true, commit: c.env.GIT_SHA ?? null }));
app.route('/', auth);
app.route('/', mediaRoutes);
app.route('/', postRoutes);
app.route('/', whyRoutes);
app.route('/', reportRoutes);
app.route('/', proofRoutes);
app.route('/', social);
app.route('/', suggestionRoutes);
app.route('/', engageRoutes);
app.route('/', saveRoutes);
app.route('/', repostRoutes);
app.route('/', notificationRoutes);
app.route('/', searchRoutes);
app.route('/', profileRoutes);
app.route('/', adminRoutes);
app.route('/', modQueueRoutes);
app.route('/', modLogRoutes);
app.route('/', flagRoutes);
app.route('/', fundRoutes);
app.route('/', stripeRoutes);
app.route('/', protectRoutes);
app.route('/', scanRoutes);
app.route('/', takedownRoutes);
app.route('/', chatRoutes);
app.route('/', cardRoutes);
app.route('/', embedRoutes);
app.route('/', feedRoutes);
app.route('/', ingestRoutes);
app.route('/', oauthRoutes);
app.route('/', mcpRoutes);
app.route('/', instagramRoutes);
app.route('/', accountRoutes);
app.route('/', exportRoutes);
app.route('/', spottedRoutes);
app.route('/', badgeRoutes);
app.route('/', brandRoutes);
app.route('/', telemetryRoutes);
app.route('/', wallRoutes);
app.route('/', pages);
app.route('/', adviseRoutes);

app.onError((err, c) => {
  if (err instanceof ApiError) return c.json({ error: { code: err.code, message: err.message } }, err.status as 400);
  console.error('[error]', err);
  captureError(err);
  return c.json({ error: { code: 'internal', message: 'Something went wrong on our side.' } }, 500);
});

app.notFound((c) => {
  const p = new URL(c.req.url).pathname;
  if (p.startsWith('/v1/') || p.startsWith('/media/')) return c.json({ error: { code: 'not_found', message: 'No such endpoint.' } }, 404);
  return notFoundPage();
});

useApp(app.fetch);

const FUND_CRON = '0 1 3 * *';
const SCAN_CRON = '*/30 * * * *';
const TAKEDOWN_CRON = '0 3 * * *';

export default Sentry.withSentry(
  (env: Env) => ({ dsn: env.SENTRY_DSN, environment: env.ENVIRONMENT, tracesSampleRate: 0.1 }),
  {
    fetch: (req: Request, env: Env, ctx?: ExecutionContext) => (new URL(req.url).pathname === '/v1/chat/live' && req.method === 'GET' ? liveSocket(req, env) : app.fetch(req, env, ctx)),
    async scheduled(event: ScheduledController, env: Env) {
      if (event.cron === FUND_CRON) {
        const closed = await runFundCron(env);
        if (closed) console.log('fund month closed', closed.month, closed.sha256);
        return;
      }
      if (event.cron === SCAN_CRON) {
        console.log('scan', JSON.stringify(await repeatable('scan', () => runScan(env), 1)));
        return;
      }
      if (event.cron === TAKEDOWN_CRON) {
        console.log('takedown recheck', JSON.stringify(await repeatable('takedown recheck', () => runTakedownRecheck(env))));
        return;
      }
      console.log('auto-import', JSON.stringify(await repeatable('auto-import', () => runAutoImports(env, 'https://internal.emera'))));
    },
    async queue(batch: MessageBatch<VideoJob>, env: Env) {
      for (const msg of batch.messages) {
        try {
          console.log('video job', msg.body.mediaId, await runVideoJob(env, msg.body));
          msg.ack();
        } catch (e) {
          console.error('video job failed', msg.body.mediaId, e);
          msg.retry();
        }
      }
    },
  } satisfies ExportedHandler<Env, VideoJob>,
);

export { ChatLive } from './live';
