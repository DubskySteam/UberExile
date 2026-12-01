// Settings → Network: game server monitor, request timeline,
// request identity (fixed).
import { APP_URL, buildUserAgent } from '@/core/net/main';
import { Card } from '@/shared/ui';
import { GameServerCard } from './GameServerCard';
import { RequestTimeline } from './RequestTimeline';

export function NetworkSection() {
  return (
    <div className="flex flex-col gap-4">
      <GameServerCard />
      <RequestTimeline />
      <Card title="Requests">
        <p className="text-xs text-muted">
          Requests to GGG and poe.ninja go through one shared rate limiter and identify the app as{' '}
          <code className="text-text">{buildUserAgent(__APP_VERSION__)}</code>. Nothing about you is
          sent. Questions go to <span className="text-text">{APP_URL}</span>.
        </p>
      </Card>
    </div>
  );
}
