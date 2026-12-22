import { describe, it, expect } from 'vitest';
import { ipMatchesPrefix, evaluateLpmRoute } from './routing';
import {
  ipMatchesPrefix as reexportedIpMatchesPrefix,
  evaluateLpmRoute as reexportedEvaluateLpmRoute
} from '../components/ForwardingTablesView';
import {
  ipMatchesPrefix as indexIpMatchesPrefix,
  evaluateLpmRoute as indexEvaluateLpmRoute
} from '../index';
import type { RoutingTableEntry } from '../types';

function makeRoute(overrides: Partial<RoutingTableEntry> & Pick<RoutingTableEntry, 'prefix'>): RoutingTableEntry {
  return {
    protocol: 'S',
    interface: 'Gi0/0',
    ...overrides
  };
}

describe('routing utilities', () => {
  describe('re-exports', () => {
    it('re-exports ipMatchesPrefix and evaluateLpmRoute from ForwardingTablesView and package entrypoint', () => {
      expect(reexportedIpMatchesPrefix).toBe(ipMatchesPrefix);
      expect(reexportedEvaluateLpmRoute).toBe(evaluateLpmRoute);
      expect(indexIpMatchesPrefix).toBe(ipMatchesPrefix);
      expect(indexEvaluateLpmRoute).toBe(evaluateLpmRoute);
    });
  });

  describe('ipMatchesPrefix', () => {
    it('matches standard octet-aligned subnets', () => {
      expect(ipMatchesPrefix('10.255.0.1', '10.0.0.0/8')).toBe(true);
      expect(ipMatchesPrefix('11.0.0.1', '10.0.0.0/8')).toBe(false);

      expect(ipMatchesPrefix('172.16.42.9', '172.16.0.0/16')).toBe(true);
      expect(ipMatchesPrefix('172.17.0.1', '172.16.0.0/16')).toBe(false);

      expect(ipMatchesPrefix('192.168.10.15', '192.168.10.0/24')).toBe(true);
      expect(ipMatchesPrefix('192.168.10.0', '192.168.10.0/24')).toBe(true);
      expect(ipMatchesPrefix('192.168.10.255', '192.168.10.0/24')).toBe(true);
      expect(ipMatchesPrefix('192.168.20.15', '192.168.10.0/24')).toBe(false);
    });

    it('matches non-octet prefix boundaries and non-canonical host bits', () => {
      expect(ipMatchesPrefix('127.255.255.255', '0.0.0.0/1')).toBe(true);
      expect(ipMatchesPrefix('128.0.0.0', '0.0.0.0/1')).toBe(false);

      expect(ipMatchesPrefix('10.1.15.200', '10.1.0.0/20')).toBe(true);
      expect(ipMatchesPrefix('10.1.16.0', '10.1.0.0/20')).toBe(false);

      expect(ipMatchesPrefix('192.168.10.127', '192.168.10.0/25')).toBe(true);
      expect(ipMatchesPrefix('192.168.10.128', '192.168.10.0/25')).toBe(false);

      expect(ipMatchesPrefix('192.0.2.0', '192.0.2.0/31')).toBe(true);
      expect(ipMatchesPrefix('192.0.2.1', '192.0.2.0/31')).toBe(true);
      expect(ipMatchesPrefix('192.0.2.2', '192.0.2.0/31')).toBe(false);

      // Host bits in CIDR prefix are masked off
      expect(ipMatchesPrefix('192.168.10.1', '192.168.10.99/24')).toBe(true);
      expect(ipMatchesPrefix('192.168.11.1', '192.168.10.99/24')).toBe(false);
    });

    it('handles /0 default routes strictly', () => {
      expect(ipMatchesPrefix('0.0.0.0', '0.0.0.0/0')).toBe(true);
      expect(ipMatchesPrefix('10.0.0.1', '0.0.0.0/0')).toBe(true);
      expect(ipMatchesPrefix('255.255.255.255', '0.0.0.0/0')).toBe(true);
      expect(ipMatchesPrefix('192.168.1.5', '10.0.0.0/0')).toBe(true);

      // Must validate both IP and network even for /0
      expect(ipMatchesPrefix('invalid', '0.0.0.0/0')).toBe(false);
      expect(ipMatchesPrefix('', '0.0.0.0/0')).toBe(false);
      expect(ipMatchesPrefix('256.0.0.1', '0.0.0.0/0')).toBe(false);
      expect(ipMatchesPrefix('10.0.0.1', 'invalid/0')).toBe(false);
      expect(ipMatchesPrefix('10.0.0.1', '999.0.0.0/0')).toBe(false);
    });

    it('handles /32 host routes accurately including high-bit addresses', () => {
      expect(ipMatchesPrefix('192.168.10.15', '192.168.10.15/32')).toBe(true);
      expect(ipMatchesPrefix('192.168.10.14', '192.168.10.15/32')).toBe(false);
      expect(ipMatchesPrefix('0.0.0.0', '0.0.0.0/32')).toBe(true);
      expect(ipMatchesPrefix('0.0.0.1', '0.0.0.0/32')).toBe(false);
      expect(ipMatchesPrefix('128.0.0.1', '128.0.0.1/32')).toBe(true);
      expect(ipMatchesPrefix('128.0.0.0', '128.0.0.1/32')).toBe(false);
      expect(ipMatchesPrefix('255.255.255.255', '255.255.255.255/32')).toBe(true);
      expect(ipMatchesPrefix('255.255.255.254', '255.255.255.255/32')).toBe(false);
    });

    it('rejects malformed CIDRs and missing masks', () => {
      const invalidCidrs = [
        '192.168.10.15',
        '192.168.10.0/',
        '192.168.10.0/24/8',
        '192.168.10.0/-1',
        '192.168.10.0/33',
        '192.168.10.0/99',
        '192.168.10.0/08',
        '192.168.10.0/00',
        '192.168.10.0/abc',
        '192.168.10.0/24abc',
        '192.168.10.0/ 24',
        '192.168.10.0/24 ',
        '',
        '/24',
        '192.168.10.256/24',
        '192.168..1/24'
      ];

      for (const cidr of invalidCidrs) {
        expect(ipMatchesPrefix('192.168.10.15', cidr), `expected false for cidr="${cidr}"`).toBe(false);
      }
    });

    it('rejects malformed IPv4 addresses', () => {
      const invalidIps = [
        '',
        '192.168.1',
        '192.168.1.1.1',
        '256.0.0.1',
        '-1.0.0.1',
        '192.168..1',
        'a.b.c.d',
        '01.02.03.04',
        ' 192.168.1.1',
        '192.168.1.1 ',
        '::1',
        '192.168.1.1/24'
      ];

      for (const ip of invalidIps) {
        expect(ipMatchesPrefix(ip, '0.0.0.0/24'), `expected false for ip="${ip}" vs /24`).toBe(false);
        expect(ipMatchesPrefix(ip, '0.0.0.0/0'), `expected false for ip="${ip}" vs /0`).toBe(false);
      }
    });

    it('rejects non-string inputs at runtime', () => {
      expect(ipMatchesPrefix(null as unknown as string, '0.0.0.0/0')).toBe(false);
      expect(ipMatchesPrefix(undefined as unknown as string, '10.0.0.0/8')).toBe(false);
      expect(ipMatchesPrefix(12345 as unknown as string, '0.0.0.0/0')).toBe(false);
      expect(ipMatchesPrefix('10.0.0.1', null as unknown as string)).toBe(false);
      expect(ipMatchesPrefix('10.0.0.1', undefined as unknown as string)).toBe(false);
      expect(ipMatchesPrefix('10.0.0.1', {} as unknown as string)).toBe(false);
    });
  });

  describe('evaluateLpmRoute', () => {
    it('selects the longest matching prefix regardless of route order', () => {
      const routes: RoutingTableEntry[] = [
        makeRoute({ prefix: '0.0.0.0/0', interface: 'Serial1/0', isDefaultGateway: true }),
        makeRoute({ prefix: '192.168.0.0/16', interface: 'Gi0/1' }),
        makeRoute({ prefix: '192.168.10.0/24', interface: 'Gi0/0.10' }),
        makeRoute({ prefix: '192.168.10.42/32', interface: 'Loopback0' })
      ];

      expect(evaluateLpmRoute('192.168.10.42', routes)?.prefix).toBe('192.168.10.42/32');
      expect(evaluateLpmRoute('192.168.10.42', [...routes].reverse())?.prefix).toBe('192.168.10.42/32');
      expect(evaluateLpmRoute('192.168.10.99', routes)?.prefix).toBe('192.168.10.0/24');
      expect(evaluateLpmRoute('192.168.20.1', routes)?.prefix).toBe('192.168.0.0/16');
      expect(evaluateLpmRoute('1.1.1.1', routes)?.prefix).toBe('0.0.0.0/0');
    });

    it('keeps the first matching route deterministically on equal prefix lengths', () => {
      const first24 = makeRoute({ prefix: '192.168.10.0/24', nextHop: '10.0.0.1', interface: 'Gi0/0' });
      const second24 = makeRoute({ prefix: '192.168.10.0/24', nextHop: '10.0.0.2', interface: 'Gi0/1' });
      expect(evaluateLpmRoute('192.168.10.5', [first24, second24])).toBe(first24);

      const firstDefault = makeRoute({ prefix: '0.0.0.0/0', interface: 'Gi0/0', isDefaultGateway: true });
      const secondDefault = makeRoute({ prefix: '0.0.0.0/0', interface: 'Gi0/1', isDefaultGateway: true });
      expect(evaluateLpmRoute('8.8.8.8', [firstDefault, secondDefault])).toBe(firstDefault);

      const firstHost = makeRoute({ prefix: '10.0.0.5/32', interface: 'Lo0' });
      const secondHost = makeRoute({ prefix: '10.0.0.5/32', interface: 'Lo1' });
      expect(evaluateLpmRoute('10.0.0.5', [firstHost, secondHost])).toBe(firstHost);

      // Strictly longer prefix later in the table still beats earlier equal-length matches
      const hostRoute = makeRoute({ prefix: '192.168.10.5/32', interface: 'Lo0' });
      expect(evaluateLpmRoute('192.168.10.5', [first24, second24, hostRoute])).toBe(hostRoute);

      // When first /24 does not match, second matching /24 is chosen
      const nonMatching24 = makeRoute({ prefix: '192.168.20.0/24', interface: 'Gi0/2' });
      expect(evaluateLpmRoute('192.168.10.5', [nonMatching24, second24])).toBe(second24);
    });

    it('returns null for empty tables, no match, or invalid destination IPs', () => {
      const defaultRoute = makeRoute({ prefix: '0.0.0.0/0', interface: 'Serial1/0' });
      const lanRoute = makeRoute({ prefix: '192.168.10.0/24', interface: 'Gi0/0' });

      expect(evaluateLpmRoute('192.168.10.1', [])).toBeNull();
      expect(evaluateLpmRoute('10.0.0.1', [lanRoute])).toBeNull();
      expect(evaluateLpmRoute('invalid', [defaultRoute])).toBeNull();
      expect(evaluateLpmRoute('256.0.0.1', [defaultRoute])).toBeNull();
      expect(evaluateLpmRoute('', [defaultRoute])).toBeNull();
      expect(evaluateLpmRoute(null as unknown as string, [defaultRoute])).toBeNull();
      expect(evaluateLpmRoute('10.0.0.1', null as unknown as RoutingTableEntry[])).toBeNull();
    });

    it('skips routes with invalid prefixes while still matching valid routes', () => {
      const routes = [
        null as unknown as RoutingTableEntry,
        makeRoute({ prefix: '192.168.10.1', interface: 'InvalidNoMask' }),
        makeRoute({ prefix: '192.168.10.0/33', interface: 'InvalidMask' }),
        makeRoute({ prefix: 'not-a-cidr', interface: 'Garbage' }),
        makeRoute({ prefix: '192.168.10.0/24', interface: 'Gi0/0.10' }),
        makeRoute({ prefix: '0.0.0.0/0', interface: 'Serial1/0' })
      ];

      expect(evaluateLpmRoute('192.168.10.5', routes)?.interface).toBe('Gi0/0.10');
      expect(evaluateLpmRoute('1.2.3.4', routes)?.interface).toBe('Serial1/0');
      expect(evaluateLpmRoute('192.168.10.5', routes.slice(0, 4))).toBeNull();
    });
  });
});
