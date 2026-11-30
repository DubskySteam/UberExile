import type { LogLine } from './types';

// 2026/11/21 14:03:12 123456789 cff94598 [INFO Client 12345] <message>
const LINE_RE =
  /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) (\d+) (\S+) \[(\w+) Client (\d+)\] (.*)$/s;

/** Splits a raw Client.txt line. Returns null for lines without the standard prefix. */
export function parseLine(raw: string): LogLine | null {
  const m = LINE_RE.exec(raw.endsWith('\r') ? raw.slice(0, -1) : raw);
  if (!m) return null;
  const [, timestamp = '', uptime = '', hash = '', level = '', pid = '', message = ''] = m;
  return { timestamp, uptimeMs: Number(uptime), hash, level, pid: Number(pid), message };
}
