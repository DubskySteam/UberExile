import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { scrubPersonal } from './scrub';

// Shared with the Rust log formatter tests: input<TAB>expected per line.
const pathCases = readFileSync(
  fileURLToPath(new URL('../../fixtures/diagnostics/syn-user-paths.tsv', import.meta.url)),
  'utf8',
)
  .split(/\r?\n/)
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('\t') as [string, string]);

describe('scrubPersonal', () => {
  it.each(pathCases)('user path: %s', (input, expected) => {
    expect(scrubPersonal(input)).toBe(expected);
  });

  it('removes player and guild names from whispers', () => {
    expect(scrubPersonal('@From <GG> Seller_One: Hi, I would like to buy your Tabula')).toBe(
      '@From <player>: Hi, I would like to buy your Tabula',
    );
    expect(scrubPersonal('could not read "@To Buyer2: sold, ty"')).toBe(
      'could not read "@To <player>: sold, ty"',
    );
  });

  it('removes names from area, level and death lines', () => {
    const text = [
      ': Someone has joined the area.',
      ': Someone has left the area.',
      ': MyChar (Witch) is now level 92',
      ': MyChar has been slain.',
      'Someone has joined the area.',
    ].join('\n');
    expect(scrubPersonal(text)).toBe(
      [
        ': <player> has joined the area.',
        ': <player> has left the area.',
        ': <player> (Witch) is now level 92',
        ': <player> has been slain.',
        '<player> has joined the area.',
      ].join('\n'),
    );
  });

  it('removes IPv4 and IPv6 addresses but keeps times and versions', () => {
    expect(scrubPersonal('ping 192.168.1.20:6112 failed at 14:03:12 in 0.13.0')).toBe(
      'ping <ip>:6112 failed at 14:03:12 in 0.13.0',
    );
    expect(scrubPersonal('peer 2001:db8:85a3:0:0:8a2e:370:7334 and fe80::1 and ::1')).toBe(
      'peer <ip> and <ip> and <ip>',
    );
    expect(scrubPersonal('Windows 10.0.26200.1, octets 300.1.1.1, at 10.0.0.5.')).toBe(
      'Windows 10.0.26200.1, octets 300.1.1.1, at <ip>.',
    );
    expect(scrubPersonal('target uberexile_lib::services::log_tail')).toBe(
      'target uberexile_lib::services::log_tail',
    );
  });

  it('replaces the names the player set, as whole words only', () => {
    const names = ['MyChar', 'acct#1234', ' ', 'x'];
    expect(scrubPersonal('price check by MyChar (acct#1234), not MyCharacter', { names })).toBe(
      'price check by <player> (<player>), not MyCharacter',
    );
  });

  it('matches names in any case and next to accented letters', () => {
    const names = ['Éowyn', 'MyChar'];
    expect(scrubPersonal('éowyn and ÉOWYN, not Éowyné; mychar', { names })).toBe(
      '<player> and <player>, not Éowyné; <player>',
    );
  });

  it('cuts very long text before scrubbing', () => {
    const out = scrubPersonal(`C:\\Users\\Alice\\${'x'.repeat(50_000)}`);
    expect(out.startsWith('C:\\Users\\<user>\\')).toBe(true);
    expect(out.endsWith('… (cut)')).toBe(true);
    expect(out.length).toBeLessThan(20_100);
  });

  it('leaves item text alone and never throws on odd input', () => {
    const item =
      'Item Class: Rings\nRarity: Rare\nDoom Loop\nTwo-Stone Ring\n--------\n+12% to Fire Resistance';
    expect(scrubPersonal(item)).toBe(item);
    expect(scrubPersonal('')).toBe('');
    expect(() => scrubPersonal('\u0000\uFFFF C:\\Users\\')).not.toThrow();
  });
});
