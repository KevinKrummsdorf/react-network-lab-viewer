import { describe, it, expect } from 'vitest';
import Ajv2020 from 'ajv/dist/2020';
import fs from 'fs';
import path from 'path';
import { parseLabScenario } from './labParser';
import { campusScenario } from '../../dev/mockData';

const schemaPath = path.resolve(__dirname, '../../labScenario.schema.json');
const templatePath = path.resolve(__dirname, '../../labScenarioTemplate.json');
const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf-8')) as Record<string, unknown>;
const templateRaw = fs.readFileSync(templatePath, 'utf-8');
const templateJson = JSON.parse(templateRaw) as Record<string, unknown>;

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validateSchema = ajv.compile(schema);

function validateWithAjv(data: unknown): string[] {
  const ok = validateSchema(data);
  if (ok) return [];
  return (validateSchema.errors ?? []).map(
    (err) => `${err.instancePath || '/'}: ${err.message ?? err.keyword}`
  );
}

describe('labScenario.schema.json validation (ajv Draft 2020-12 strict)', () => {
  const baseScenario = {
    id: 'schema-test',
    title: 'Schema Test Scenario',
    devices: [
      { id: 'r1', name: 'Router1', type: 'router', x: 20, y: 30 },
      { id: 'sw1', name: 'Switch1', type: 'switch', x: 60, y: 70 }
    ],
    links: [
      { id: 'l1', source: 'r1', target: 'sw1', cableType: 'copper-straight' }
    ]
  };

  it('validates labScenarioTemplate.json against both parseLabScenario and labScenario.schema.json', () => {
    const parseResult = parseLabScenario(templateRaw);
    expect(parseResult.success).toBe(true);

    const schemaErrors = validateWithAjv(templateJson);
    expect(schemaErrors).toEqual([]);
  });

  it('validates campusScenario (dev/mockData.ts) against both parseLabScenario and labScenario.schema.json', () => {
    const parseResult = parseLabScenario(campusScenario);
    expect(parseResult.success).toBe(true);

    const schemaErrors = validateWithAjv(campusScenario);
    expect(schemaErrors).toEqual([]);
  });

  it('rejects missing required root fields and unknown non-underscore root properties', () => {
    const missing = { id: 'only-id', devices: [], links: [] };
    expect(
      validateWithAjv(missing).some((e) => e.includes("must have required property 'title'"))
    ).toBe(true);

    const unknown = { ...baseScenario, unexpectedKey: true };
    expect(
      validateWithAjv(unknown).some((e) => e.includes('must NOT have additional properties'))
    ).toBe(true);

    const underscoreAllowed = { ...baseScenario, _note: 'metadata' };
    expect(validateWithAjv(underscoreAllowed)).toEqual([]);
  });

  it('rejects invalid pdu.layer1 and pdu.layer7 fields', () => {
    const badL1 = {
      ...baseScenario,
      steps: [
        {
          step: 1,
          title: 'Bad L1',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'Frame',
          result: 'delivered',
          explanation: 'Test',
          pdu: {
            layer1: {
              physicalStandard: '1000BASE-T',
              frameLengthBytes: 0
            }
          }
        }
      ]
    };
    const l1Errors = validateWithAjv(badL1);
    expect(
      l1Errors.some(
        (e) =>
          e.includes('/steps/0/pdu/layer1') &&
          e.includes("must have required property 'interfacePath'")
      )
    ).toBe(true);
    expect(
      l1Errors.some((e) => e.includes('/steps/0/pdu/layer1/frameLengthBytes'))
    ).toBe(true);

    const badL7 = {
      ...baseScenario,
      steps: [
        {
          step: 1,
          title: 'Bad L7',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'HTTP',
          result: 'delivered',
          explanation: 'Test',
          pdu: {
            layer7: {
              protocol: 'HTTP',
              fields: { nested: { a: 1 } }
            }
          }
        }
      ]
    };
    const l7Errors = validateWithAjv(badL7);
    expect(l7Errors.some((e) => e.includes('/steps/0/pdu/layer7/fields/nested'))).toBe(true);
  });

  it('rejects invalid IPv4, CIDR, and MAC values in tables, overrides, and matchedRoutePrefix', () => {
    const badTables = {
      ...baseScenario,
      devices: [
        {
          ...baseScenario.devices[0],
          tables: {
            macTable: [{ vlan: 10, macAddress: 'BAD-MAC', type: 'DYNAMIC', port: 'Fa0/1' }],
            routingTable: [{ prefix: '192.168.1.1', protocol: 'C', interface: 'Gi0/0' }],
            arpTable: [
              {
                ipAddress: '999.0.0.1',
                macAddress: 'ZZ:00:00:00:00:00',
                interface: 'Gi0/0',
                state: 'REACHABLE'
              }
            ]
          }
        },
        baseScenario.devices[1]
      ],
      steps: [
        {
          step: 1,
          title: 'Bad LPM',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'IP',
          result: 'delivered',
          explanation: 'Test',
          matchedRoutePrefix: '10.0.0.0/33'
        }
      ],
      variants: [
        {
          id: 'hardened',
          label: 'Hardened',
          deviceOverrides: [
            {
              deviceId: 'r1',
              tables: {
                arpTable: [
                  {
                    ipAddress: '10.0.0.1',
                    macAddress: 'invalid',
                    interface: 'Gi0/0',
                    state: 'STATIC'
                  }
                ]
              }
            }
          ],
          steps: []
        }
      ]
    };

    const errs = validateWithAjv(badTables);
    expect(errs.some((e) => e.includes('/devices/0/tables/macTable/0/macAddress'))).toBe(true);
    expect(errs.some((e) => e.includes('/devices/0/tables/routingTable/0/prefix'))).toBe(true);
    expect(errs.some((e) => e.includes('/devices/0/tables/arpTable/0/ipAddress'))).toBe(true);
    expect(errs.some((e) => e.includes('/devices/0/tables/arpTable/0/macAddress'))).toBe(true);
    expect(errs.some((e) => e.includes('/steps/0/matchedRoutePrefix'))).toBe(true);
    expect(
      errs.some((e) => e.includes('/variants/0/deviceOverrides/0/tables/arpTable/0/macAddress'))
    ).toBe(true);
  });

  it('rejects invalid step.challenge (too few options or no correct option)', () => {
    const tooFew = {
      ...baseScenario,
      steps: [
        {
          step: 1,
          title: 'Quiz',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'Pkt',
          result: 'delivered',
          explanation: 'Test',
          challenge: {
            category: 'L2',
            question: 'Q?',
            options: [{ id: 'a', text: 'Only', isCorrect: true, explanation: 'Yes' }]
          }
        }
      ]
    };
    expect(validateWithAjv(tooFew).some((e) => e.includes('/steps/0/challenge/options'))).toBe(
      true
    );

    const noCorrect = {
      ...baseScenario,
      steps: [
        {
          step: 1,
          title: 'Quiz',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'Pkt',
          result: 'delivered',
          explanation: 'Test',
          challenge: {
            category: 'L2',
            question: 'Q?',
            options: [
              { id: 'a', text: 'A', isCorrect: false, explanation: 'No' },
              { id: 'b', text: 'B', isCorrect: false, explanation: 'No' }
            ]
          }
        }
      ]
    };
    expect(validateWithAjv(noCorrect).some((e) => e.includes('/steps/0/challenge/options'))).toBe(
      true
    );
  });

  it('allows non-MAC strings only for ARP state INCOMPLETE', () => {
    const withArp = (macAddress: unknown, state: string) => ({
      ...baseScenario,
      devices: [
        {
          ...baseScenario.devices[0],
          tables: {
            arpTable: [{ ipAddress: '192.168.10.1', macAddress, interface: 'Gi0/0', state }]
          }
        },
        baseScenario.devices[1]
      ]
    });

    for (const mac of ['Incomplete', '', '-', '00:00:00:00:00:00']) {
      expect(validateWithAjv(withArp(mac, 'INCOMPLETE'))).toEqual([]);
    }

    for (const nonStr of [null, 123]) {
      expect(
        validateWithAjv(withArp(nonStr, 'INCOMPLETE')).some((e) =>
          e.includes('/devices/0/tables/arpTable/0/macAddress')
        )
      ).toBe(true);
    }

    for (const strictState of ['REACHABLE', 'STALE', 'STATIC']) {
      expect(
        validateWithAjv(withArp('Incomplete', strictState)).some((e) =>
          e.includes('/devices/0/tables/arpTable/0/macAddress')
        )
      ).toBe(true);
    }
  });
});

describe('parser vs. schema documented divergences', () => {
  const baseScenario = {
    id: 'divergence-test',
    title: 'Divergence Test Scenario',
    devices: [
      { id: 'r1', name: 'Router1', type: 'router', x: 20, y: 30 },
      { id: 'sw1', name: 'Switch1', type: 'switch', x: 60, y: 70 }
    ],
    links: [
      { id: 'l1', source: 'r1', target: 'sw1', cableType: 'copper-straight' }
    ]
  };

  const validStep = {
    step: 1,
    title: 'Test Step',
    source: 'r1',
    target: 'sw1',
    packetLabel: 'IP',
    result: 'delivered',
    explanation: 'Step explanation'
  };

  describe('rejected by both parser and schema (aligned validations)', () => {
    it.each([
      ['non-CIDR vlans[].subnet', { ...baseScenario, vlans: [{ id: 10, name: 'Users', color: '#38bdf8', subnet: 'not-a-cidr' }] }],
      ['invalid devices[].configs[] item', { ...baseScenario, devices: [{ ...baseScenario.devices[0], configs: [{ title: 123 }] }, baseScenario.devices[1]] }],
      [
        'invalid variants[].deviceOverrides[].initialState[] item',
        {
          ...baseScenario,
          variants: [
            {
              id: 'hardened',
              label: 'Hardened',
              deviceOverrides: [{ deviceId: 'r1', initialState: [{ command: '', output: 123 }] }],
              steps: []
            }
          ]
        }
      ],
      ['invalid links[].status', { ...baseScenario, links: [{ ...baseScenario.links[0], status: 'broken' }] }],
      ['step missing packetLabel/result/explanation', { ...baseScenario, steps: [{ step: 1, title: 'Minimal', source: 'r1', target: 'sw1' }] }],
      ['step with invalid result', { ...baseScenario, steps: [{ ...validStep, result: 'queued' }] }],
      ['step with invalid newLinkStatus', { ...baseScenario, steps: [{ ...validStep, newLinkStatus: 'offline' }] }],
      ['non-integer pdu.layer2.vlanId', { ...baseScenario, steps: [{ ...validStep, pdu: { layer2: { srcMac: '00:11:22:33:44:55', dstMac: 'FF:FF:FF:FF:FF:FF', etherType: '802.1Q', vlanId: 10.5 } } }] }],
      ['non-integer pdu.layer3.ttl', { ...baseScenario, steps: [{ ...validStep, pdu: { layer3: { srcIp: '10.0.0.1', dstIp: '10.0.0.2', protocol: 'TCP', ttl: 64.5 } } }] }],
      ['non-integer pdu.layer4.srcPort', { ...baseScenario, steps: [{ ...validStep, pdu: { layer4: { srcPort: 80.5 } } }] }],
      ['non-integer pdu.layer4.dstPort', { ...baseScenario, steps: [{ ...validStep, pdu: { layer4: { dstPort: 443.5 } } }] }]
    ])('%s', (_label, candidate) => {
      expect(parseLabScenario(candidate as unknown as Parameters<typeof parseLabScenario>[0]).success).toBe(false);
      expect(validateWithAjv(candidate).length).toBeGreaterThan(0);
    });
  });

  describe('accepted by parser, rejected by schema', () => {
    it.each([
      ['unknown non-underscore root property', { ...baseScenario, unexpectedKey: true }],
      ['invalid root description type', { ...baseScenario, description: 123 }],
      ['invalid links[].speed type', { ...baseScenario, links: [{ ...baseScenario.links[0], speed: 1000 }] }],
      ['invalid steps[].consoleLog', { ...baseScenario, steps: [{ ...validStep, consoleLog: { deviceId: '', message: 123 } }] }],
      ['cross-mode links[].vlanConfig field', { ...baseScenario, links: [{ ...baseScenario.links[0], vlanConfig: { mode: 'routed', accessVlan: 99999 } }] }]
    ])('%s', (_label, candidate) => {
      expect(parseLabScenario(candidate as unknown as Parameters<typeof parseLabScenario>[0]).success).toBe(true);
      expect(validateWithAjv(candidate).length).toBeGreaterThan(0);
    });
  });

  describe('accepted by schema, rejected by parser (referential integrity & uniqueness)', () => {
    it.each([
      ['links[].target referencing non-existent device', { ...baseScenario, links: [{ id: 'l1', source: 'r1', target: 'missing-dev', cableType: 'copper-straight' }] }],
      ['steps[].affectedLinkId referencing non-existent link', { ...baseScenario, steps: [{ ...validStep, affectedLinkId: 'missing-link' }] }],
      ['steps[].source referencing non-existent device', { ...baseScenario, steps: [{ ...validStep, source: 'missing-dev' }] }],
      ['steps[].deviceStates[].deviceId referencing non-existent device', { ...baseScenario, steps: [{ ...validStep, deviceStates: [{ deviceId: 'missing-dev', commands: [{ command: 'show version', output: '' }] }] }] }],
      ['variants[].deviceOverrides[].deviceId referencing non-existent device', { ...baseScenario, variants: [{ id: 'vulnerable', label: 'Vuln', deviceOverrides: [{ deviceId: 'missing-dev' }], steps: [] }] }],
      ['duplicate devices[].id', { ...baseScenario, devices: [baseScenario.devices[0], { ...baseScenario.devices[1], id: 'r1' }] }],
      ['duplicate links[].id', { ...baseScenario, links: [baseScenario.links[0], { ...baseScenario.links[0] }] }],
      ['duplicate vlans[].id', { ...baseScenario, vlans: [{ id: 10, name: 'A', color: '#fff' }, { id: 10, name: 'B', color: '#000' }] }],
      ['duplicate variants[].id', { ...baseScenario, variants: [{ id: 'vulnerable', label: 'A', steps: [] }, { id: 'vulnerable', label: 'B', steps: [] }] }],
      [
        'duplicate step.challenge.options[].id',
        {
          ...baseScenario,
          steps: [
            {
              ...validStep,
              challenge: {
                category: 'L2',
                question: 'Q?',
                options: [
                  { id: 'dup', text: 'A', isCorrect: true, explanation: 'Yes' },
                  { id: 'dup', text: 'B', isCorrect: false, explanation: 'No' }
                ]
              }
            }
          ]
        }
      ]
    ])('%s', (_label, candidate) => {
      expect(validateWithAjv(candidate)).toEqual([]);
      expect(parseLabScenario(candidate as unknown as Parameters<typeof parseLabScenario>[0]).success).toBe(false);
    });
  });
});
