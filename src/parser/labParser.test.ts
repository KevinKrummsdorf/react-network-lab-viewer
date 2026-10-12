import { describe, it, expect } from 'vitest';
import { parseLabScenario } from './labParser';
import { LabScenarioData } from '../types';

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
});
