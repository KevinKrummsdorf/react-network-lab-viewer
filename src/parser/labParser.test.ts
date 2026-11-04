import { describe, it, expect } from 'vitest';
import { parseLabScenario } from './labParser';
import { LabScenarioData } from '../types';
import fs from 'fs';
import path from 'path';

describe('parseLabScenario', () => {
  const validData: LabScenarioData = {
    id: 'test-lab',
    title: 'Test Topology',
    devices: [
      { id: 'r1', name: 'Router1', type: 'router', x: 20, y: 30 },
      { id: 'sw1', name: 'Switch1', type: 'switch', x: 60, y: 70 }
    ],
    links: [
      {
        id: 'l1',
        source: 'r1',
        target: 'sw1',
        cableType: 'copper-straight',
        standard: '1000BASE-T',
        sourcePort: 'Gi0/0',
        targetPort: 'Gi0/1'
      }
    ]
  };

  it('parses valid JS object successfully', () => {
    const result = parseLabScenario(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.id).toBe('test-lab');
      expect(result.data.devices.length).toBe(2);
      expect(result.data.links.length).toBe(1);
    }
  });

  it('parses valid JSON string successfully', () => {
    const jsonStr = JSON.stringify(validData);
    const result = parseLabScenario(jsonStr);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe('Test Topology');
    }
  });

  it('handles null or undefined input gracefully', () => {
    // @ts-expect-error testing invalid input
    expect(parseLabScenario(null).success).toBe(false);
    // @ts-expect-error testing invalid input
    expect(parseLabScenario(undefined).success).toBe(false);
  });

  it('handles empty or malformed JSON string', () => {
    const emptyResult = parseLabScenario('   ');
    expect(emptyResult.success).toBe(false);

    const malformed = parseLabScenario('{ id: "broken", invalid }');
    expect(malformed.success).toBe(false);
    if (!malformed.success) {
      expect(malformed.error).toContain('Invalid JSON syntax');
    }
  });

  it('detects missing required top-level keys', () => {
    const noTitle = { id: 'lab1', devices: [], links: [] };
    // @ts-expect-error testing missing title
    const res = parseLabScenario(noTitle);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain('title');
    }
  });

  it('detects out-of-bounds device coordinates', () => {
    const invalidCoords = {
      id: 'lab1',
      title: 'Lab 1',
      devices: [{ id: 'd1', name: 'D1', type: 'router', x: 150, y: 20 }],
      links: []
    };
    // @ts-expect-error testing invalid coord
    const res = parseLabScenario(invalidCoords);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain('between 0 and 100');
    }
  });

  it('detects broken link referential integrity (non-existent source/target)', () => {
    const brokenLink = {
      id: 'lab1',
      title: 'Lab 1',
      devices: [{ id: 'd1', name: 'D1', type: 'router', x: 10, y: 20 }],
      links: [
        {
          id: 'l1',
          source: 'd1',
          target: 'non-existent-device',
          cableType: 'copper-straight'
        }
      ]
    };
    // @ts-expect-error testing broken link
    const res = parseLabScenario(brokenLink);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain('non-existent target device id');
    }
  });

  it('detects duplicate device IDs', () => {
    const duplicateDevices = {
      id: 'lab1',
      title: 'Lab 1',
      devices: [
        { id: 'd1', name: 'D1', type: 'router', x: 10, y: 20 },
        { id: 'd1', name: 'D2', type: 'switch', x: 30, y: 40 }
      ],
      links: []
    };
    // @ts-expect-error testing duplicate id
    const res = parseLabScenario(duplicateDevices);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain('Duplicate device id');
    }
  });

  it('validates scenario with complete step.pdu block successfully', () => {
    const scenarioWithPdu: LabScenarioData = {
      ...validData,
      steps: [
        {
          step: 1,
          title: 'ARP Broadcast Probe',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'ARP',
          result: 'delivered',
          explanation: 'Router sends ARP request.',
          pdu: {
            layer2: {
              srcMac: '00:50:79:66:68:01',
              dstMac: 'FF:FF:FF:FF:FF:FF',
              etherType: 'ARP',
              vlanId: 10
            },
            layer3: {
              srcIp: '192.168.10.15',
              dstIp: '192.168.10.1',
              protocol: 'ARP',
              ttl: 64
            },
            layer4: {
              srcPort: 49152,
              dstPort: 80,
              flags: ['SYN'],
              typeOrCode: 'Echo Request',
              payloadSummary: 'Test payload'
            },
            notes: 'Test packet notes'
          }
        }
      ]
    };

    const res = parseLabScenario(scenarioWithPdu);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.steps?.[0].pdu?.layer2?.srcMac).toBe('00:50:79:66:68:01');
      expect(res.data.steps?.[0].pdu?.layer4?.flags).toEqual(['SYN']);
    }
  });

  it('detects invalid PDU fields gracefully', () => {
    const badPdu = {
      ...validData,
      steps: [
        {
          step: 1,
          title: 'Bad PDU Step',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'Test',
          result: 'delivered',
          explanation: 'Test',
          pdu: {
            layer2: {
              srcMac: '', // invalid empty
              dstMac: 'FF:FF:FF:FF:FF:FF',
              etherType: 'IPv4'
            }
          }
        }
      ]
    };

    const res = parseLabScenario(badPdu as unknown as LabScenarioData);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain('pdu.layer2.srcMac');
    }
  });

  it('detects out-of-range port numbers in PDU layer4', () => {
    const badPort = {
      ...validData,
      steps: [
        {
          step: 1,
          title: 'Bad Port',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'Test',
          result: 'delivered',
          explanation: 'Test',
          pdu: {
            layer4: {
              srcPort: 999999 // invalid port > 65535
            }
          }
        }
      ]
    };

    const res = parseLabScenario(badPort as unknown as LabScenarioData);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain('pdu.layer4.srcPort');
    }
  });

  it('validates device initialState and step deviceStates successfully', () => {
    const validScenarioWithStates: LabScenarioData = {
      ...validData,
      devices: [
        {
          ...validData.devices[0],
          initialState: [
            { command: 'show ip route', output: 'C 10.0.0.0/24 is directly connected' }
          ]
        },
        validData.devices[1]
      ],
      steps: [
        {
          step: 1,
          title: 'Route Learned',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'OSPF Hello',
          result: 'delivered',
          explanation: 'Route learned dynamically',
          deviceStates: [
            {
              deviceId: 'r1',
              commands: [
                { command: 'show ip route', output: 'O 192.168.1.0/24 [110/2] via 10.0.0.2' }
              ]
            }
          ]
        }
      ]
    };

    const res = parseLabScenario(validScenarioWithStates);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.devices[0].initialState?.[0].command).toBe('show ip route');
      expect(res.data.steps?.[0].deviceStates?.[0].commands[0].output).toContain('192.168.1.0/24');
    }
  });

  it('detects invalid deviceStates referencing non-existent device', () => {
    const invalidDeviceState = {
      ...validData,
      steps: [
        {
          step: 1,
          title: 'Test',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'Test',
          result: 'delivered',
          explanation: 'Test',
          deviceStates: [
            {
              deviceId: 'non-existent-device',
              commands: [{ command: 'show ip route', output: 'test' }]
            }
          ]
        }
      ]
    };

    const res = parseLabScenario(invalidDeviceState as unknown as LabScenarioData);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain('invalid deviceId "non-existent-device"');
    }
  });

  it('validates scenario variants and defaultVariant successfully', () => {
    const scenarioWithVariants = {
      ...validData,
      defaultVariant: 'vulnerable',
      variants: [
        {
          id: 'vulnerable',
          label: 'Ungehärtet',
          steps: [
            {
              step: 1,
              title: 'Vuln step',
              source: 'r1',
              target: 'sw1',
              packetLabel: 'Pkt',
              result: 'delivered',
              explanation: 'Exploit succeeds'
            }
          ]
        },
        {
          id: 'hardened',
          label: 'Gehärtet',
          deviceOverrides: [
            {
              deviceId: 'sw1',
              configs: [{ title: 'sec', content: 'port-security' }]
            }
          ],
          steps: [
            {
              step: 1,
              title: 'Hardened step',
              source: 'r1',
              target: 'sw1',
              packetLabel: 'Pkt',
              result: 'dropped',
              explanation: 'Mitigation blocks attack'
            }
          ]
        }
      ]
    };

    const res = parseLabScenario(scenarioWithVariants as unknown as LabScenarioData);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.variants?.length).toBe(2);
      expect(res.data.defaultVariant).toBe('vulnerable');
    }
  });

  it('rejects invalid defaultVariant and duplicate variant ids', () => {
    const invalidDefault = {
      ...validData,
      defaultVariant: 'unknown-mode'
    };
    const res1 = parseLabScenario(invalidDefault as unknown as LabScenarioData);
    expect(res1.success).toBe(false);
    if (!res1.success) {
      expect(res1.error).toContain('Invalid "defaultVariant"');
    }

    const duplicateVariants = {
      ...validData,
      variants: [
        { id: 'vulnerable', label: 'Mode 1', steps: [] },
        { id: 'vulnerable', label: 'Mode 2', steps: [] }
      ]
    };
    const res2 = parseLabScenario(duplicateVariants as unknown as LabScenarioData);
    expect(res2.success).toBe(false);
    if (!res2.success) {
      expect(res2.error).toContain('Duplicate variant id');
    }
  });

  it('validates scenario with multi-VLAN definitions and link vlanConfig successfully', () => {
    const vlanScenario: LabScenarioData = {
      ...validData,
      vlans: [
        { id: 10, name: 'Clients', color: '#38bdf8', subnet: '192.168.10.0/24' },
        { id: 20, name: 'Servers', color: '#34d399', subnet: '192.168.20.0/24' }
      ],
      links: [
        {
          ...validData.links[0],
          vlanConfig: {
            mode: 'trunk',
            allowedVlans: [10, 20],
            nativeVlan: 1
          }
        }
      ],
      steps: [
        {
          step: 1,
          title: 'VLAN 10 Traffic',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'HTTP',
          result: 'delivered',
          explanation: 'Access',
          vlanId: 10
        }
      ]
    };

    const res = parseLabScenario(vlanScenario);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.vlans).toHaveLength(2);
      expect(res.data.links[0].vlanConfig?.mode).toBe('trunk');
      expect(res.data.links[0].vlanConfig?.allowedVlans).toEqual([10, 20]);
      expect(res.data.steps?.[0].vlanId).toBe(10);
    }
  });

  it('rejects duplicate VLAN IDs and invalid VLAN attributes', () => {
    const dupVlans = {
      ...validData,
      vlans: [
        { id: 10, name: 'VLAN 10', color: '#38bdf8' },
        { id: 10, name: 'Duplicate VLAN 10', color: '#34d399' }
      ]
    };
    const res1 = parseLabScenario(dupVlans as unknown as LabScenarioData);
    expect(res1.success).toBe(false);
    if (!res1.success) {
      expect(res1.error).toContain('Duplicate VLAN id detected');
    }

    const invalidVlanId = {
      ...validData,
      vlans: [
        { id: 5000, name: 'Invalid ID', color: '#38bdf8' }
      ]
    };
    const res2 = parseLabScenario(invalidVlanId as unknown as LabScenarioData);
    expect(res2.success).toBe(false);
    if (!res2.success) {
      expect(res2.error).toContain('between 1 and 4094');
    }

    const invalidLinkPortMode = {
      ...validData,
      links: [
        {
          ...validData.links[0],
          vlanConfig: {
            mode: 'invalid-mode'
          }
        }
      ]
    };
    const res3 = parseLabScenario(invalidLinkPortMode as unknown as LabScenarioData);
    expect(res3.success).toBe(false);
    if (!res3.success) {
      expect(res3.error).toContain('invalid port mode');
    }
  });

  it('successfully parses and validates the root labScenarioTemplate.json', () => {
    const templatePath = path.resolve(__dirname, '../../labScenarioTemplate.json');
    expect(fs.existsSync(templatePath)).toBe(true);
    const rawContent = fs.readFileSync(templatePath, 'utf-8');
    const result = parseLabScenario(rawContent);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.id).toBe('enterprise-campus-zerotrust-lab');
      expect(result.data.devices.length).toBeGreaterThanOrEqual(6);
      expect(result.data.links.length).toBeGreaterThanOrEqual(5);
      expect(result.data.vlans?.length).toBe(3);
      expect(result.data.variants?.length).toBe(2);

      // Verify hardened variant
      const hardened = result.data.variants?.find((v) => v.id === 'hardened');
      expect(hardened).toBeDefined();
      expect(hardened?.steps.length).toBeGreaterThanOrEqual(3);

      // Verify vulnerable variant
      const vulnerable = result.data.variants?.find((v) => v.id === 'vulnerable');
      expect(vulnerable).toBeDefined();
      expect(vulnerable?.steps.length).toBeGreaterThanOrEqual(3);

      // Verify challenges are attached to steps
      const hasChallenges = hardened?.steps.some((s) => s.challenge !== undefined);
      expect(hasChallenges).toBe(true);
    }
  });
});
