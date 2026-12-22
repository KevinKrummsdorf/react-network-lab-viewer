import { describe, it, expect } from 'vitest';
import { parseLabScenario } from './labParser';
import { LabScenarioData } from '../types';
import { campusScenario } from '../../dev/mockData';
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

  describe('pdu.layer1 validation', () => {
    const makeStep = (layer1: unknown) => ({
      ...validData,
      steps: [
        {
          step: 1,
          title: 'L1 Test',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'Frame',
          result: 'delivered',
          explanation: 'Test',
          pdu: { layer1 }
        }
      ]
    });

    it('accepts valid full and minimal pdu.layer1 objects', () => {
      const fullRes = parseLabScenario(
        makeStep({
          interfacePath: 'Gi0/0 -> Gi0/1',
          physicalStandard: '1000BASE-T',
          frameLengthBytes: 64,
          encapsulationType: 'Ethernet II'
        }) as unknown as LabScenarioData
      );
      expect(fullRes.success).toBe(true);

      const minRes = parseLabScenario(
        makeStep({
          interfacePath: 'Gi0/0 -> Gi0/1',
          physicalStandard: '1000BASE-T'
        }) as unknown as LabScenarioData
      );
      expect(minRes.success).toBe(true);
    });

    it('rejects invalid pdu.layer1 with exact JSON paths', () => {
      const nonObj = parseLabScenario(makeStep('invalid') as unknown as LabScenarioData);
      expect(nonObj.success).toBe(false);
      if (!nonObj.success) expect(nonObj.error).toContain('steps[0].pdu.layer1');

      const emptyIf = parseLabScenario(
        makeStep({ interfacePath: '  ', physicalStandard: '1000BASE-T' }) as unknown as LabScenarioData
      );
      expect(emptyIf.success).toBe(false);
      if (!emptyIf.success) expect(emptyIf.error).toContain('steps[0].pdu.layer1.interfacePath');

      const emptyStd = parseLabScenario(
        makeStep({ interfacePath: 'Gi0/0 -> Gi0/1', physicalStandard: '' }) as unknown as LabScenarioData
      );
      expect(emptyStd.success).toBe(false);
      if (!emptyStd.success) expect(emptyStd.error).toContain('steps[0].pdu.layer1.physicalStandard');

      for (const badLen of [0, -10, 64.5, '64']) {
        const res = parseLabScenario(
          makeStep({
            interfacePath: 'Gi0/0 -> Gi0/1',
            physicalStandard: '1000BASE-T',
            frameLengthBytes: badLen
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('steps[0].pdu.layer1.frameLengthBytes');
      }

      const emptyEncap = parseLabScenario(
        makeStep({
          interfacePath: 'Gi0/0 -> Gi0/1',
          physicalStandard: '1000BASE-T',
          encapsulationType: ' '
        }) as unknown as LabScenarioData
      );
      expect(emptyEncap.success).toBe(false);
      if (!emptyEncap.success) expect(emptyEncap.error).toContain('steps[0].pdu.layer1.encapsulationType');

      const variantBad = {
        ...validData,
        variants: [
          {
            id: 'vulnerable',
            label: 'Vuln',
            steps: [
              {
                step: 1,
                title: 'L1 Variant',
                source: 'r1',
                target: 'sw1',
                packetLabel: 'Frame',
                result: 'delivered',
                explanation: 'Test',
                pdu: {
                  layer1: {
                    interfacePath: 'Gi0/0 -> Gi0/1',
                    physicalStandard: '1000BASE-T',
                    frameLengthBytes: 0
                  }
                }
              }
            ]
          }
        ]
      };
      const variantRes = parseLabScenario(variantBad as unknown as LabScenarioData);
      expect(variantRes.success).toBe(false);
      if (!variantRes.success) expect(variantRes.error).toContain('variants[0].steps[0].pdu.layer1.frameLengthBytes');
    });
  });

  describe('pdu.layer7 validation', () => {
    const makeStep = (layer7: unknown) => ({
      ...validData,
      steps: [
        {
          step: 1,
          title: 'L7 Test',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'HTTP',
          result: 'delivered',
          explanation: 'Test',
          pdu: { layer7 }
        }
      ]
    });

    it('accepts valid pdu.layer7 with string, number, and boolean fields', () => {
      const res = parseLabScenario(
        makeStep({
          protocol: 'HTTP',
          summary: 'GET /index.html',
          fields: {
            Method: 'GET',
            StatusCode: 200,
            KeepAlive: true
          }
        }) as unknown as LabScenarioData
      );
      expect(res.success).toBe(true);
    });

    it('rejects invalid pdu.layer7 with exact JSON paths', () => {
      const nonObj = parseLabScenario(makeStep(null) as unknown as LabScenarioData);
      expect(nonObj.success).toBe(false);
      if (!nonObj.success) expect(nonObj.error).toContain('steps[0].pdu.layer7');

      const emptyProto = parseLabScenario(makeStep({ protocol: ' ' }) as unknown as LabScenarioData);
      expect(emptyProto.success).toBe(false);
      if (!emptyProto.success) expect(emptyProto.error).toContain('steps[0].pdu.layer7.protocol');

      const badSummary = parseLabScenario(makeStep({ protocol: 'HTTP', summary: 42 }) as unknown as LabScenarioData);
      expect(badSummary.success).toBe(false);
      if (!badSummary.success) expect(badSummary.error).toContain('steps[0].pdu.layer7.summary');

      const badFieldsObj = parseLabScenario(makeStep({ protocol: 'HTTP', fields: ['a'] }) as unknown as LabScenarioData);
      expect(badFieldsObj.success).toBe(false);
      if (!badFieldsObj.success) expect(badFieldsObj.error).toContain('steps[0].pdu.layer7.fields');

      for (const badVal of [{ nested: true }, ['arr'], null, Number.NaN, Number.POSITIVE_INFINITY]) {
        const res = parseLabScenario(
          makeStep({ protocol: 'HTTP', fields: { badKey: badVal } }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('steps[0].pdu.layer7.fields.badKey');
      }
    });
  });

  describe('step.affectedLinkId validation', () => {
    it('accepts existing link ID in root steps and variant steps', () => {
      const rootOk = parseLabScenario({
        ...validData,
        steps: [
          {
            step: 1,
            title: 'Link ref',
            source: 'r1',
            target: 'sw1',
            packetLabel: 'Pkt',
            result: 'delivered',
            explanation: 'Test',
            affectedLinkId: 'l1'
          }
        ]
      });
      expect(rootOk.success).toBe(true);

      const variantOk = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'hardened',
            label: 'Hardened',
            steps: [
              {
                step: 1,
                title: 'Link ref',
                source: 'r1',
                target: 'sw1',
                packetLabel: 'Pkt',
                result: 'dropped',
                explanation: 'Test',
                affectedLinkId: 'l1'
              }
            ]
          }
        ]
      });
      expect(variantOk.success).toBe(true);
    });

    it('rejects missing, empty, or non-string affectedLinkId with exact JSON path', () => {
      const missingLink = parseLabScenario({
        ...validData,
        steps: [
          {
            step: 1,
            title: 'Bad link ref',
            source: 'r1',
            target: 'sw1',
            packetLabel: 'Pkt',
            result: 'delivered',
            explanation: 'Test',
            affectedLinkId: 'does-not-exist'
          }
        ]
      });
      expect(missingLink.success).toBe(false);
      if (!missingLink.success) {
        expect(missingLink.error).toContain('steps[0].affectedLinkId');
        expect(missingLink.error).toContain('does-not-exist');
      }

      const emptyLink = parseLabScenario({
        ...validData,
        steps: [
          {
            step: 1,
            title: 'Empty link ref',
            source: 'r1',
            target: 'sw1',
            packetLabel: 'Pkt',
            result: 'delivered',
            explanation: 'Test',
            affectedLinkId: '  '
          }
        ]
      });
      expect(emptyLink.success).toBe(false);
      if (!emptyLink.success) expect(emptyLink.error).toContain('steps[0].affectedLinkId');

      const variantMissing = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'hardened',
            label: 'Hardened',
            steps: [
              {
                step: 1,
                title: 'Bad link ref',
                source: 'r1',
                target: 'sw1',
                packetLabel: 'Pkt',
                result: 'dropped',
                explanation: 'Test',
                affectedLinkId: 'ghost-link'
              }
            ]
          }
        ]
      });
      expect(variantMissing.success).toBe(false);
      if (!variantMissing.success) {
        expect(variantMissing.error).toContain('variants[0].steps[0].affectedLinkId');
        expect(variantMissing.error).toContain('ghost-link');
      }
    });
  });

  describe('step.matchedRoutePrefix validation', () => {
    const makeStep = (matchedRoutePrefix: unknown) => ({
      ...validData,
      steps: [
        {
          step: 1,
          title: 'LPM Test',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'IP',
          result: 'delivered',
          explanation: 'Test',
          matchedRoutePrefix
        }
      ]
    });

    it('accepts valid IPv4 CIDRs', () => {
      for (const prefix of ['0.0.0.0/0', '192.168.10.0/24', '10.0.0.1/32']) {
        const res = parseLabScenario(makeStep(prefix) as unknown as LabScenarioData);
        expect(res.success).toBe(true);
      }
    });

    it('rejects invalid IPv4 CIDRs with exact JSON path', () => {
      for (const badPrefix of ['192.168.10.1', '10.0.0.0/33', '10.0.0.0/-1', '256.0.0.0/24', 12345]) {
        const res = parseLabScenario(makeStep(badPrefix) as unknown as LabScenarioData);
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('steps[0].matchedRoutePrefix');
      }
    });
  });

  describe('step.challenge validation', () => {
    const validChallenge = {
      id: 'quiz-1',
      category: 'Switching',
      question: 'What happens to unknown unicast?',
      options: [
        { id: 'a', text: 'Flood', isCorrect: true, explanation: 'Correct.' },
        { id: 'b', text: 'Drop', isCorrect: false, explanation: 'Incorrect.' }
      ],
      explanation: 'Standard IEEE 802.1D bridging.'
    };

    const makeStep = (challenge: unknown) => ({
      ...validData,
      steps: [
        {
          step: 1,
          title: 'Quiz Step',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'Frame',
          result: 'delivered',
          explanation: 'Test',
          challenge
        }
      ]
    });

    it('accepts valid challenge with and without optional id and explanation', () => {
      expect(parseLabScenario(makeStep(validChallenge) as unknown as LabScenarioData).success).toBe(true);
      const { id: _id, explanation: _exp, ...minimal } = validChallenge;
      expect(parseLabScenario(makeStep(minimal) as unknown as LabScenarioData).success).toBe(true);
    });

    it('rejects invalid challenge structures with exact JSON paths', () => {
      const nonObj = parseLabScenario(makeStep('quiz') as unknown as LabScenarioData);
      expect(nonObj.success).toBe(false);
      if (!nonObj.success) expect(nonObj.error).toContain('steps[0].challenge');

      const emptyId = parseLabScenario(makeStep({ ...validChallenge, id: ' ' }) as unknown as LabScenarioData);
      expect(emptyId.success).toBe(false);
      if (!emptyId.success) expect(emptyId.error).toContain('steps[0].challenge.id');

      const emptyCat = parseLabScenario(makeStep({ ...validChallenge, category: '' }) as unknown as LabScenarioData);
      expect(emptyCat.success).toBe(false);
      if (!emptyCat.success) expect(emptyCat.error).toContain('steps[0].challenge.category');

      const emptyQ = parseLabScenario(makeStep({ ...validChallenge, question: '  ' }) as unknown as LabScenarioData);
      expect(emptyQ.success).toBe(false);
      if (!emptyQ.success) expect(emptyQ.error).toContain('steps[0].challenge.question');

      const badExp = parseLabScenario(makeStep({ ...validChallenge, explanation: 123 }) as unknown as LabScenarioData);
      expect(badExp.success).toBe(false);
      if (!badExp.success) expect(badExp.error).toContain('steps[0].challenge.explanation');

      const nonArrayOpts = parseLabScenario(makeStep({ ...validChallenge, options: {} }) as unknown as LabScenarioData);
      expect(nonArrayOpts.success).toBe(false);
      if (!nonArrayOpts.success) expect(nonArrayOpts.error).toContain('steps[0].challenge.options');

      const tooFewOpts = parseLabScenario(
        makeStep({ ...validChallenge, options: [validChallenge.options[0]] }) as unknown as LabScenarioData
      );
      expect(tooFewOpts.success).toBe(false);
      if (!tooFewOpts.success) expect(tooFewOpts.error).toContain('steps[0].challenge.options');

      const dupOptId = parseLabScenario(
        makeStep({
          ...validChallenge,
          options: [
            validChallenge.options[0],
            { ...validChallenge.options[1], id: 'a' }
          ]
        }) as unknown as LabScenarioData
      );
      expect(dupOptId.success).toBe(false);
      if (!dupOptId.success) expect(dupOptId.error).toContain('steps[0].challenge.options[1].id');

      const emptyOptText = parseLabScenario(
        makeStep({
          ...validChallenge,
          options: [
            validChallenge.options[0],
            { ...validChallenge.options[1], text: '' }
          ]
        }) as unknown as LabScenarioData
      );
      expect(emptyOptText.success).toBe(false);
      if (!emptyOptText.success) expect(emptyOptText.error).toContain('steps[0].challenge.options[1].text');

      const badIsCorrect = parseLabScenario(
        makeStep({
          ...validChallenge,
          options: [
            validChallenge.options[0],
            { ...validChallenge.options[1], isCorrect: 'yes' }
          ]
        }) as unknown as LabScenarioData
      );
      expect(badIsCorrect.success).toBe(false);
      if (!badIsCorrect.success) expect(badIsCorrect.error).toContain('steps[0].challenge.options[1].isCorrect');

      const emptyOptExp = parseLabScenario(
        makeStep({
          ...validChallenge,
          options: [
            validChallenge.options[0],
            { ...validChallenge.options[1], explanation: ' ' }
          ]
        }) as unknown as LabScenarioData
      );
      expect(emptyOptExp.success).toBe(false);
      if (!emptyOptExp.success) expect(emptyOptExp.error).toContain('steps[0].challenge.options[1].explanation');

      const noCorrectOpt = parseLabScenario(
        makeStep({
          ...validChallenge,
          options: [
            { ...validChallenge.options[0], isCorrect: false },
            { ...validChallenge.options[1], isCorrect: false }
          ]
        }) as unknown as LabScenarioData
      );
      expect(noCorrectOpt.success).toBe(false);
      if (!noCorrectOpt.success) expect(noCorrectOpt.error).toContain('steps[0].challenge.options');
    });
  });

  describe('forwarding tables validation (device.tables and variant.deviceOverrides[].tables)', () => {
    const validTables = {
      macTable: [
        { vlan: 10, macAddress: '00:50:79:66:68:01', type: 'STICKY', port: 'Fa0/1', ageSeconds: 0 },
        { vlan: 20, macAddress: '00-50-79-aa-bb-cc', type: 'DYNAMIC', port: 'Fa0/2', ageSeconds: 120 },
        { vlan: 99, macAddress: '0050.79de.ad01', type: 'STATIC', port: 'Gi0/1' }
      ],
      routingTable: [
        { prefix: '192.168.10.0/24', nextHop: 'Directly Connected', protocol: 'C', interface: 'Gi0/0.10' },
        { prefix: '0.0.0.0/0', nextHop: '10.0.0.2', protocol: 'S', metric: '[1/0]', interface: 'Se0/0', isDefaultGateway: true },
        { prefix: '172.16.0.0/16', protocol: 'OSPF', interface: 'Gi0/1' }
      ],
      arpTable: [
        { ipAddress: '192.168.10.15', macAddress: '00:0C:CF:88:11:01', interface: 'Gi0/0.10', state: 'REACHABLE' },
        { ipAddress: '192.168.10.16', macAddress: '00-0C-CF-88-11-02', interface: 'Gi0/0.10', state: 'STALE' },
        { ipAddress: '192.168.10.17', macAddress: '000c.cf88.1103', interface: 'Gi0/0.10', state: 'STATIC' },
        { ipAddress: '192.168.10.18', macAddress: '00:00:00:00:00:00', interface: 'Gi0/0.10', state: 'INCOMPLETE' }
      ]
    };

    const withDeviceTables = (tables: unknown) => ({
      ...validData,
      devices: [
        { ...validData.devices[0], tables },
        validData.devices[1]
      ]
    });

    it('accepts valid macTable, routingTable, and arpTable with colon, hyphen, and Cisco MAC formats', () => {
      const res = parseLabScenario(withDeviceTables(validTables) as unknown as LabScenarioData);
      expect(res.success).toBe(true);
    });

    it('rejects non-object device.tables with JSON path', () => {
      const res = parseLabScenario(withDeviceTables('invalid') as unknown as LabScenarioData);
      expect(res.success).toBe(false);
      if (!res.success) expect(res.error).toContain('devices[0].tables');
    });

    it('rejects invalid macTable entries with JSON paths', () => {
      const nonArray = parseLabScenario(withDeviceTables({ macTable: {} }) as unknown as LabScenarioData);
      expect(nonArray.success).toBe(false);
      if (!nonArray.success) expect(nonArray.error).toContain('devices[0].tables.macTable');

      const badEntry = parseLabScenario(withDeviceTables({ macTable: [null] }) as unknown as LabScenarioData);
      expect(badEntry.success).toBe(false);
      if (!badEntry.success) expect(badEntry.error).toContain('devices[0].tables.macTable[0]');

      for (const badVlan of [0, 4095, 10.5, '10']) {
        const res = parseLabScenario(
          withDeviceTables({
            macTable: [{ vlan: badVlan, macAddress: '00:50:79:66:68:01', type: 'DYNAMIC', port: 'Fa0/1' }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('devices[0].tables.macTable[0].vlan');
      }

      for (const badMac of ['00:50:79:66:68', 'GG:50:79:66:68:01', '00:50:79:66:68:01 (ROGUE)', 123]) {
        const res = parseLabScenario(
          withDeviceTables({
            macTable: [{ vlan: 10, macAddress: badMac, type: 'DYNAMIC', port: 'Fa0/1' }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('devices[0].tables.macTable[0].macAddress');
      }

      const badType = parseLabScenario(
        withDeviceTables({
          macTable: [{ vlan: 10, macAddress: '00:50:79:66:68:01', type: 'LEARNED', port: 'Fa0/1' }]
        }) as unknown as LabScenarioData
      );
      expect(badType.success).toBe(false);
      if (!badType.success) expect(badType.error).toContain('devices[0].tables.macTable[0].type');

      const emptyPort = parseLabScenario(
        withDeviceTables({
          macTable: [{ vlan: 10, macAddress: '00:50:79:66:68:01', type: 'DYNAMIC', port: ' ' }]
        }) as unknown as LabScenarioData
      );
      expect(emptyPort.success).toBe(false);
      if (!emptyPort.success) expect(emptyPort.error).toContain('devices[0].tables.macTable[0].port');

      for (const badAge of [-1, 1.5, '10']) {
        const res = parseLabScenario(
          withDeviceTables({
            macTable: [{ vlan: 10, macAddress: '00:50:79:66:68:01', type: 'DYNAMIC', port: 'Fa0/1', ageSeconds: badAge }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('devices[0].tables.macTable[0].ageSeconds');
      }
    });

    it('rejects invalid routingTable entries with JSON paths', () => {
      const nonArray = parseLabScenario(withDeviceTables({ routingTable: 'bad' }) as unknown as LabScenarioData);
      expect(nonArray.success).toBe(false);
      if (!nonArray.success) expect(nonArray.error).toContain('devices[0].tables.routingTable');

      for (const badPrefix of ['192.168.1.1', '256.0.0.0/24', '10.0.0.0/33', 'not-a-cidr']) {
        const res = parseLabScenario(
          withDeviceTables({
            routingTable: [{ prefix: badPrefix, protocol: 'C', interface: 'Gi0/0' }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('devices[0].tables.routingTable[0].prefix');
      }

      for (const badNextHop of ['999.1.1.1', '10.0.0.1/24', 'gateway', 123]) {
        const res = parseLabScenario(
          withDeviceTables({
            routingTable: [{ prefix: '10.0.0.0/24', nextHop: badNextHop, protocol: 'S', interface: 'Gi0/0' }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('devices[0].tables.routingTable[0].nextHop');
      }

      const badProto = parseLabScenario(
        withDeviceTables({
          routingTable: [{ prefix: '10.0.0.0/24', protocol: 'RIP', interface: 'Gi0/0' }]
        }) as unknown as LabScenarioData
      );
      expect(badProto.success).toBe(false);
      if (!badProto.success) expect(badProto.error).toContain('devices[0].tables.routingTable[0].protocol');

      const badMetric = parseLabScenario(
        withDeviceTables({
          routingTable: [{ prefix: '10.0.0.0/24', protocol: 'S', metric: 10, interface: 'Gi0/0' }]
        }) as unknown as LabScenarioData
      );
      expect(badMetric.success).toBe(false);
      if (!badMetric.success) expect(badMetric.error).toContain('devices[0].tables.routingTable[0].metric');

      const emptyIf = parseLabScenario(
        withDeviceTables({
          routingTable: [{ prefix: '10.0.0.0/24', protocol: 'S', interface: '' }]
        }) as unknown as LabScenarioData
      );
      expect(emptyIf.success).toBe(false);
      if (!emptyIf.success) expect(emptyIf.error).toContain('devices[0].tables.routingTable[0].interface');

      const badDefault = parseLabScenario(
        withDeviceTables({
          routingTable: [{ prefix: '0.0.0.0/0', protocol: 'S', interface: 'Gi0/0', isDefaultGateway: 'yes' }]
        }) as unknown as LabScenarioData
      );
      expect(badDefault.success).toBe(false);
      if (!badDefault.success) expect(badDefault.error).toContain('devices[0].tables.routingTable[0].isDefaultGateway');
    });

    it('rejects invalid arpTable entries with JSON paths', () => {
      const nonArray = parseLabScenario(withDeviceTables({ arpTable: 123 }) as unknown as LabScenarioData);
      expect(nonArray.success).toBe(false);
      if (!nonArray.success) expect(nonArray.error).toContain('devices[0].tables.arpTable');

      for (const badIp of ['256.1.1.1', '192.168.1', '192.168.1.1/24', 'abc']) {
        const res = parseLabScenario(
          withDeviceTables({
            arpTable: [{ ipAddress: badIp, macAddress: '00:50:79:66:68:01', interface: 'Gi0/0', state: 'REACHABLE' }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('devices[0].tables.arpTable[0].ipAddress');
      }

      const badMac = parseLabScenario(
        withDeviceTables({
          arpTable: [{ ipAddress: '192.168.10.1', macAddress: 'invalid-mac', interface: 'Gi0/0', state: 'REACHABLE' }]
        }) as unknown as LabScenarioData
      );
      expect(badMac.success).toBe(false);
      if (!badMac.success) expect(badMac.error).toContain('devices[0].tables.arpTable[0].macAddress');

      const emptyIf = parseLabScenario(
        withDeviceTables({
          arpTable: [{ ipAddress: '192.168.10.1', macAddress: '00:50:79:66:68:01', interface: ' ', state: 'REACHABLE' }]
        }) as unknown as LabScenarioData
      );
      expect(emptyIf.success).toBe(false);
      if (!emptyIf.success) expect(emptyIf.error).toContain('devices[0].tables.arpTable[0].interface');

      const badState = parseLabScenario(
        withDeviceTables({
          arpTable: [{ ipAddress: '192.168.10.1', macAddress: '00:50:79:66:68:01', interface: 'Gi0/0', state: 'UNKNOWN' }]
        }) as unknown as LabScenarioData
      );
      expect(badState.success).toBe(false);
      if (!badState.success) expect(badState.error).toContain('devices[0].tables.arpTable[0].state');
    });

    it('allows non-MAC strings only for ARP state INCOMPLETE', () => {
      for (const mac of ['Incomplete', '<incomplete>', '-', '', '00:00:00:00:00:00']) {
        const res = parseLabScenario(
          withDeviceTables({
            arpTable: [{ ipAddress: '192.168.10.1', macAddress: mac, interface: 'Gi0/0', state: 'INCOMPLETE' }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(true);
      }

      for (const nonStrMac of [null, 123]) {
        const res = parseLabScenario(
          withDeviceTables({
            arpTable: [{ ipAddress: '192.168.10.1', macAddress: nonStrMac, interface: 'Gi0/0', state: 'INCOMPLETE' }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('devices[0].tables.arpTable[0].macAddress');
      }

      for (const strictState of ['REACHABLE', 'STALE', 'STATIC'] as const) {
        const res = parseLabScenario(
          withDeviceTables({
            arpTable: [{ ipAddress: '192.168.10.1', macAddress: 'Incomplete', interface: 'Gi0/0', state: strictState }]
          }) as unknown as LabScenarioData
        );
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('devices[0].tables.arpTable[0].macAddress');
      }

      const overrideOk = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'hardened',
            label: 'Hardened',
            deviceOverrides: [
              {
                deviceId: 'r1',
                tables: {
                  arpTable: [{ ipAddress: '192.168.10.1', macAddress: 'Incomplete', interface: 'Gi0/0', state: 'INCOMPLETE' }]
                }
              }
            ],
            steps: []
          }
        ]
      } as unknown as LabScenarioData);
      expect(overrideOk.success).toBe(true);

      const overrideRejected = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'hardened',
            label: 'Hardened',
            deviceOverrides: [
              {
                deviceId: 'r1',
                tables: {
                  arpTable: [{ ipAddress: '192.168.10.1', macAddress: 'Incomplete', interface: 'Gi0/0', state: 'REACHABLE' }]
                }
              }
            ],
            steps: []
          }
        ]
      } as unknown as LabScenarioData);
      expect(overrideRejected.success).toBe(false);
      if (!overrideRejected.success) {
        expect(overrideRejected.error).toContain('variants[0].deviceOverrides[0].tables.arpTable[0].macAddress');
      }
    });

    it('validates variant.deviceOverrides[].tables with exact JSON paths', () => {
      const validOverride = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'hardened',
            label: 'Hardened',
            deviceOverrides: [{ deviceId: 'r1', tables: validTables }],
            steps: []
          }
        ]
      } as unknown as LabScenarioData);
      expect(validOverride.success).toBe(true);

      const badOverrideArp = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'hardened',
            label: 'Hardened',
            deviceOverrides: [
              {
                deviceId: 'r1',
                tables: {
                  arpTable: [
                    { ipAddress: '192.168.10.1', macAddress: 'NOT:A:MAC', interface: 'Gi0/0', state: 'REACHABLE' }
                  ]
                }
              }
            ],
            steps: []
          }
        ]
      } as unknown as LabScenarioData);
      expect(badOverrideArp.success).toBe(false);
      if (!badOverrideArp.success) {
        expect(badOverrideArp.error).toContain('variants[0].deviceOverrides[0].tables.arpTable[0].macAddress');
      }

      const badOverrideRoute = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'vulnerable',
            label: 'Vuln',
            deviceOverrides: [
              {
                deviceId: 'r1',
                tables: {
                  routingTable: [{ prefix: '10.0.0.1', protocol: 'S', interface: 'Gi0/0' }]
                }
              }
            ],
            steps: []
          }
        ]
      } as unknown as LabScenarioData);
      expect(badOverrideRoute.success).toBe(false);
      if (!badOverrideRoute.success) {
        expect(badOverrideRoute.error).toContain('variants[0].deviceOverrides[0].tables.routingTable[0].prefix');
      }
    });

    it('successfully validates campusScenario from dev/mockData.ts', () => {
      const res = parseLabScenario(campusScenario);
      expect(res.success).toBe(true);
    });
  });

  describe('tightened validations (integers, status, step requireds, VLAN subnet, configs/initialState)', () => {
    const baseStep = {
      step: 1,
      title: 'Step 1',
      source: 'r1',
      target: 'sw1',
      packetLabel: 'IP',
      result: 'delivered' as const,
      explanation: 'Valid step'
    };

    it('rejects non-integer floats in pdu.layer2.vlanId, layer3.ttl, layer4.srcPort, layer4.dstPort', () => {
      const badVlan = parseLabScenario({
        ...validData,
        steps: [
          {
            ...baseStep,
            pdu: { layer2: { srcMac: '00:11:22:33:44:55', dstMac: 'FF:FF:FF:FF:FF:FF', etherType: '802.1Q', vlanId: 10.5 } }
          }
        ]
      });
      expect(badVlan.success).toBe(false);
      if (!badVlan.success) expect(badVlan.error).toContain('pdu.layer2.vlanId');

      const badTtl = parseLabScenario({
        ...validData,
        steps: [
          {
            ...baseStep,
            pdu: { layer3: { srcIp: '10.0.0.1', dstIp: '10.0.0.2', protocol: 'TCP', ttl: 64.5 } }
          }
        ]
      });
      expect(badTtl.success).toBe(false);
      if (!badTtl.success) expect(badTtl.error).toContain('pdu.layer3.ttl');

      const badSrcPort = parseLabScenario({
        ...validData,
        steps: [{ ...baseStep, pdu: { layer4: { srcPort: 80.5 } } }]
      });
      expect(badSrcPort.success).toBe(false);
      if (!badSrcPort.success) expect(badSrcPort.error).toContain('pdu.layer4.srcPort');

      const badDstPort = parseLabScenario({
        ...validData,
        steps: [{ ...baseStep, pdu: { layer4: { dstPort: 443.5 } } }]
      });
      expect(badDstPort.success).toBe(false);
      if (!badDstPort.success) expect(badDstPort.error).toContain('pdu.layer4.dstPort');
    });

    it('validates step.packetLabel, step.result, step.explanation, and step.newLinkStatus', () => {
      const missingLabel = { ...baseStep } as Record<string, unknown>;
      delete missingLabel.packetLabel;
      const resLabel = parseLabScenario({ ...validData, steps: [missingLabel] } as unknown as LabScenarioData);
      expect(resLabel.success).toBe(false);
      if (!resLabel.success) expect(resLabel.error).toContain('steps[0].packetLabel');

      const badResult = parseLabScenario({
        ...validData,
        steps: [{ ...baseStep, result: 'queued' }]
      } as unknown as LabScenarioData);
      expect(badResult.success).toBe(false);
      if (!badResult.success) expect(badResult.error).toContain('steps[0].result');

      const missingExp = { ...baseStep } as Record<string, unknown>;
      delete missingExp.explanation;
      const resExp = parseLabScenario({ ...validData, steps: [missingExp] } as unknown as LabScenarioData);
      expect(resExp.success).toBe(false);
      if (!resExp.success) expect(resExp.error).toContain('steps[0].explanation');

      for (const status of ['up', 'down', 'err-disabled', 'negotiating'] as const) {
        expect(parseLabScenario({ ...validData, steps: [{ ...baseStep, newLinkStatus: status }] }).success).toBe(true);
      }

      const badNewStatus = parseLabScenario({
        ...validData,
        variants: [{ id: 'hardened', label: 'Hardened', steps: [{ ...baseStep, newLinkStatus: 'offline' }] }]
      } as unknown as LabScenarioData);
      expect(badNewStatus.success).toBe(false);
      if (!badNewStatus.success) expect(badNewStatus.error).toContain('variants[0].steps[0].newLinkStatus');
    });

    it('validates links[].status and vlans[].subnet CIDR', () => {
      for (const status of ['up', 'down', 'err-disabled', 'negotiating'] as const) {
        expect(parseLabScenario({ ...validData, links: [{ ...validData.links[0], status }] }).success).toBe(true);
      }

      const badLinkStatus = parseLabScenario({
        ...validData,
        links: [{ ...validData.links[0], status: 'broken' }]
      } as unknown as LabScenarioData);
      expect(badLinkStatus.success).toBe(false);
      if (!badLinkStatus.success) expect(badLinkStatus.error).toContain('links[0].status');

      expect(
        parseLabScenario({
          ...validData,
          vlans: [{ id: 10, name: 'Clients', color: '#38bdf8', subnet: '192.168.10.0/24' }]
        }).success
      ).toBe(true);

      for (const badSubnet of ['not-a-cidr', '192.168.10.1', '192.168.10.0/33']) {
        const res = parseLabScenario({
          ...validData,
          vlans: [{ id: 10, name: 'Clients', color: '#38bdf8', subnet: badSubnet }]
        });
        expect(res.success).toBe(false);
        if (!res.success) expect(res.error).toContain('vlans[0].subnet');
      }
    });

    it('validates items in configs[] and initialState[] on devices and deviceOverrides', () => {
      const badDevCfgItem = parseLabScenario({
        ...validData,
        devices: [{ ...validData.devices[0], configs: [null] }, validData.devices[1]]
      } as unknown as LabScenarioData);
      expect(badDevCfgItem.success).toBe(false);
      if (!badDevCfgItem.success) expect(badDevCfgItem.error).toContain('devices[0].configs[0]');

      const badDevCfgTitle = parseLabScenario({
        ...validData,
        devices: [{ ...validData.devices[0], configs: [{ title: 123, content: 'abc' }] }, validData.devices[1]]
      } as unknown as LabScenarioData);
      expect(badDevCfgTitle.success).toBe(false);
      if (!badDevCfgTitle.success) expect(badDevCfgTitle.error).toContain('devices[0].configs[0].title');

      const badDevCfgContent = parseLabScenario({
        ...validData,
        devices: [{ ...validData.devices[0], configs: [{ title: 'run', content: false }] }, validData.devices[1]]
      } as unknown as LabScenarioData);
      expect(badDevCfgContent.success).toBe(false);
      if (!badDevCfgContent.success) expect(badDevCfgContent.error).toContain('devices[0].configs[0].content');

      const badDevInitCmd = parseLabScenario({
        ...validData,
        devices: [{ ...validData.devices[0], initialState: [{ command: ' ', output: 'ok' }] }, validData.devices[1]]
      });
      expect(badDevInitCmd.success).toBe(false);
      if (!badDevInitCmd.success) expect(badDevInitCmd.error).toContain('devices[0].initialState[0].command');

      const badOverrideCfg = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'hardened',
            label: 'Hardened',
            deviceOverrides: [{ deviceId: 'r1', configs: [{ title: 'run', content: 99 }] }],
            steps: []
          }
        ]
      } as unknown as LabScenarioData);
      expect(badOverrideCfg.success).toBe(false);
      if (!badOverrideCfg.success) expect(badOverrideCfg.error).toContain('variants[0].deviceOverrides[0].configs[0].content');

      const badOverrideInit = parseLabScenario({
        ...validData,
        variants: [
          {
            id: 'hardened',
            label: 'Hardened',
            deviceOverrides: [{ deviceId: 'r1', initialState: [{ command: 'show ver', output: 42 }] }],
            steps: []
          }
        ]
      } as unknown as LabScenarioData);
      expect(badOverrideInit.success).toBe(false);
      if (!badOverrideInit.success) expect(badOverrideInit.error).toContain('variants[0].deviceOverrides[0].initialState[0].output');
    });

    it('continues to accept unknown root properties', () => {
      const res = parseLabScenario({
        ...validData,
        _comment: 'metadata',
        customProperty: { nested: true }
      } as unknown as LabScenarioData);
      expect(res.success).toBe(true);
    });
  });
});
