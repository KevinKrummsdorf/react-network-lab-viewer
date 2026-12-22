// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  NetworkLabPlayer,
  createPcapBlob,
  downloadPcapBlob,
  evaluateLpmRoute,
  parseLabScenario,
  type LabScenarioData
} from '../index';
import * as core from '../core';

const validScenario: LabScenarioData = {
  id: 'ssr-smoke-lab',
  title: 'SSR Verification Lab',
  vlans: [
    {
      id: 10,
      name: 'Clients',
      color: '#38bdf8',
      subnet: '192.168.10.0/24'
    }
  ],
  devices: [
    {
      id: 'r1',
      name: 'Edge-Router',
      type: 'router',
      x: 25,
      y: 50,
      configs: [
        {
          title: 'running-config',
          content: 'interface GigabitEthernet0/0\n ip address 192.168.10.1 255.255.255.0'
        }
      ],
      tables: {
        routingTable: [
          {
            prefix: '192.168.10.0/24',
            protocol: 'C',
            interface: 'Gi0/0',
            nextHop: 'Directly Connected'
          }
        ]
      }
    },
    {
      id: 'pc1',
      name: 'Client-PC',
      type: 'pc',
      x: 75,
      y: 50
    }
  ],
  links: [
    {
      id: 'l1',
      source: 'r1',
      target: 'pc1',
      sourcePort: 'Gi0/0',
      targetPort: 'Fa0',
      cableType: 'copper-straight',
      status: 'up',
      vlanConfig: {
        mode: 'access',
        accessVlan: 10
      }
    }
  ],
  variants: [
    {
      id: 'vulnerable',
      label: 'Baseline',
      steps: [
        {
          step: 1,
          title: 'ICMP Echo',
          source: 'pc1',
          target: 'r1',
          packetLabel: 'ICMP',
          result: 'delivered',
          explanation: 'Echo request reaches default gateway.',
          vlanId: 10
        }
      ]
    },
    {
      id: 'hardened',
      label: 'Hardened',
      steps: [
        {
          step: 1,
          title: 'Filtered ICMP',
          source: 'pc1',
          target: 'r1',
          packetLabel: 'ICMP',
          result: 'dropped',
          explanation: 'Packet dropped by ACL.',
          vlanId: 10
        }
      ]
    }
  ],
  defaultVariant: 'vulnerable'
};

describe('Node SSR compatibility and packaging metadata', () => {
  it('imports public exports without window or document defined', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    expect(typeof NetworkLabPlayer).toBe('function');
    expect(typeof parseLabScenario).toBe('function');
    expect(typeof downloadPcapBlob).toBe('function');
    expect(typeof createPcapBlob).toBe('function');
    expect(typeof evaluateLpmRoute).toBe('function');
  });

  it('renders a valid scenario with VLANs and variants via renderToString', () => {
    const html = renderToString(<NetworkLabPlayer scenario={validScenario} />);

    expect(html).toContain('data-testid="rnlv-root"');
    expect(html).toContain('SSR Verification Lab');
    expect(html).toContain('Edge-Router');
    expect(html).toContain('Client-PC');
  });

  it('renders the error display via renderToString for invalid JSON', () => {
    const html = renderToString(<NetworkLabPlayer scenario="{ invalid" />);

    expect(html).toContain('data-testid="rnlv-error-display"');
  });

  it('treats downloadPcapBlob as a safe no-op in Node SSR', () => {
    const blob = createPcapBlob(new Uint8Array([1, 2, 3]));
    expect(() => downloadPcapBlob(blob, 'ssr-test.pcap')).not.toThrow();
  });

  it('exposes React-free helpers from the /core entry and works in Node', () => {
    expect(typeof core.parseLabScenario).toBe('function');
    expect(typeof core.ipMatchesPrefix).toBe('function');
    expect(typeof core.evaluateLpmRoute).toBe('function');
    expect(typeof core.resolveStepPdu).toBe('function');
    expect(typeof core.generatePcapBinary).toBe('function');
    expect(typeof core.createPcapBlob).toBe('function');
    expect(typeof core.downloadPcapBlob).toBe('function');
    expect(typeof core.exportScenarioPcap).toBe('function');
    expect('NetworkLabPlayer' in core).toBe(false);

    const parsed = core.parseLabScenario(JSON.stringify(validScenario));
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const routes = parsed.data.devices[0].tables?.routingTable ?? [];
    expect(core.evaluateLpmRoute('192.168.10.42', routes)?.prefix).toBe('192.168.10.0/24');

    const step = parsed.data.variants?.[0].steps[0];
    expect(step).toBeDefined();
    const pdu = core.resolveStepPdu(step!, parsed.data.devices, parsed.data.links);
    expect(pdu.layer3?.srcIp).toBeDefined();

    const pcap = core.generatePcapBinary([step!], parsed.data.devices, parsed.data.links);
    expect(pcap).toBeInstanceOf(Uint8Array);
    expect(pcap.byteLength).toBeGreaterThan(24);
  });

  it('declares Next.js-compatible package metadata in package.json', () => {
    const pkgPath = resolve(process.cwd(), 'package.json');
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as {
      exports?: Record<string, unknown>;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
      sideEffects?: unknown;
      files?: string[];
      scripts?: Record<string, string>;
    };

    expect(pkg.exports?.['./core']).toEqual({
      import: {
        types: './dist/core.d.ts',
        default: './dist/core.es.js'
      },
      require: {
        types: './dist/core.d.cts',
        default: './dist/core.cjs'
      }
    });

    expect(pkg.dependencies?.['lucide-react']).toBeUndefined();
    expect(pkg.devDependencies?.['lucide-react']).toBeDefined();

    expect(pkg.peerDependencies?.react).toContain('18');
    expect(pkg.peerDependencies?.react).toContain('19');
    expect(pkg.peerDependencies?.['react-dom']).toContain('18');
    expect(pkg.peerDependencies?.['react-dom']).toContain('19');

    expect(Array.isArray(pkg.sideEffects)).toBe(true);
    expect(pkg.sideEffects).toEqual(expect.arrayContaining(['**/*.css', '*.css']));

    expect(pkg.files).toEqual(
      expect.arrayContaining([
        'dist',
        'labScenario.schema.json',
        'README.md',
        'LICENSE',
        'THIRD_PARTY_NOTICES'
      ])
    );

    const noticesPath = resolve(process.cwd(), 'THIRD_PARTY_NOTICES');
    const notices = readFileSync(noticesPath, 'utf8');
    expect(notices).toContain('lucide-react');
    expect(notices).toContain('ISC License');

    const prepublish = pkg.scripts?.prepublishOnly ?? '';
    expect(prepublish).toContain('lint');
    expect(prepublish).toContain('test');
    expect(prepublish).toContain('build');
  });
});
