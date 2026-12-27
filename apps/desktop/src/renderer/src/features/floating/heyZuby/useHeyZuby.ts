// Hey Zuby's state for the island: read once the gateway is up and again on every reconnect, then kept from the
// `heyZuby.state` events (sent whole on each change). The browser preview's scenes (`?ha=<scene>`) come from
// dev/heyZubyDemo.ts instead.
import { useEffect, useState } from 'react';
import type { HeyZubyState } from '@zuby/protocol';
import { initGateway, rpc } from '../../../lib/gateway';
import { useStore } from '../../../lib/store';

export function useHeyZuby(demo: HeyZubyState | null): HeyZubyState | null {
  const [state, setState] = useState<HeyZubyState | null>(demo);
  const conn = useStore((s) => s.conn);
  useEffect(() => {
    if (demo) return;
    let gone = false;
    let off: (() => void) | undefined;
    void initGateway().then((client) => {
      if (gone) return;
      off = client.onAny((event, payload) => { if (event === 'heyZuby.state') setState(payload as HeyZubyState); });
    }).catch(() => undefined);
    return () => { gone = true; off?.(); };
  }, [demo]);
  useEffect(() => {
    if (demo || conn !== 'connected') return;
    let gone = false;
    rpc('heyZuby.get', {}).then((s) => { if (!gone) setState(s); }, () => undefined);
    return () => { gone = true; };
  }, [demo, conn]);
  return demo ?? state;
}
