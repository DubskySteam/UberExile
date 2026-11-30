import type { LogPattern } from '../types';

// Game server connection lines, checked against real PoE1 logs (fixture rec-server-lines.txt).
// The instance line ends with a space, and the port is parsed too. PoE2 reportedly uses other
// ports, but we have no real PoE2 lines yet, so this is PoE1 only.
// DEBUG level, not chat: no `: ` prefix.
const INSTANCE_RE = /^Connecting to instance server at (\d{1,3}(?:\.\d{1,3}){3}):(\d{1,5})\s*$/;
const CONNECT_TIME_RE = /^Connect time to instance server was (\d+)ms\s*$/;

const validIpv4 = (ip: string) => ip.split('.').every((p) => Number(p) <= 255);

export const serverInstancePattern: LogPattern = {
  id: 'server-instance',
  games: ['poe1'],
  match(message) {
    const m = INSTANCE_RE.exec(message);
    if (!m) return null;
    const [, ip = '', port = ''] = m;
    if (!validIpv4(ip) || Number(port) > 65535) return null;
    return { type: 'server.instance', ip, port: Number(port) };
  },
};

export const serverConnectTimePattern: LogPattern = {
  id: 'server-connect-time',
  games: ['poe1'],
  match(message) {
    const ms = CONNECT_TIME_RE.exec(message)?.[1];
    return ms ? { type: 'server.connect-time', ms: Number(ms) } : null;
  },
};
