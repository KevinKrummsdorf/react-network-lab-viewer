import { LabScenarioData, ParseResult, DeviceType, CableType } from '../types';

const VALID_DEVICE_TYPES: Set<DeviceType> = new Set([
  'router',
  'switch',
  'multilayer-switch',
  'pc',
  'server',
  'firewall'
]);

const VALID_CABLE_TYPES: Set<CableType> = new Set([
  'copper-straight',
  'copper-crossover',
  'fiber',
  'serial',
  'console'
]);

export function parseLabScenario(input: string | LabScenarioData): ParseResult<LabScenarioData> {
  if (input === null || input === undefined) {
    return { success: false, error: 'Input cannot be null or undefined' };
  }

  let parsed: unknown;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return { success: false, error: 'Input scenario string is empty' };
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, error: `Invalid JSON syntax: ${message}` };
    }
  } else if (typeof input === 'object') {
    parsed = input;
  } else {
    return { success: false, error: 'Input must be a JSON string or LabScenarioData object' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { success: false, error: 'Scenario root must be a valid JSON object' };
  }

  const obj = parsed as Record<string, unknown>;

  // Required root properties
  if (typeof obj.id !== 'string' || !obj.id.trim()) {
    return { success: false, error: 'Missing or invalid required field: "id" must be a non-empty string' };
  }

  if (typeof obj.title !== 'string' || !obj.title.trim()) {
    return { success: false, error: 'Missing or invalid required field: "title" must be a non-empty string' };
  }

  if (!Array.isArray(obj.devices)) {
    return { success: false, error: 'Missing or invalid required field: "devices" must be an array' };
  }

  if (!Array.isArray(obj.links)) {
    return { success: false, error: 'Missing or invalid required field: "links" must be an array' };
  }

  // Validate devices
  const deviceIdSet = new Set<string>();

  for (let i = 0; i < obj.devices.length; i++) {
    const dev = obj.devices[i];
    if (typeof dev !== 'object' || dev === null) {
      return { success: false, error: `Device at index ${i} is not a valid object` };
    }

    if (typeof dev.id !== 'string' || !dev.id.trim()) {
      return { success: false, error: `Device at index ${i} is missing valid "id"` };
    }

    if (deviceIdSet.has(dev.id)) {
      return { success: false, error: `Duplicate device id detected: "${dev.id}"` };
    }
    deviceIdSet.add(dev.id);

    if (typeof dev.name !== 'string' || !dev.name.trim()) {
      return { success: false, error: `Device "${dev.id}" is missing valid "name"` };
    }

    if (!VALID_DEVICE_TYPES.has(dev.type as DeviceType)) {
      return {
        success: false,
        error: `Device "${dev.id}" has invalid type "${dev.type}". Valid types are: ${Array.from(VALID_DEVICE_TYPES).join(', ')}`
      };
    }

    if (typeof dev.x !== 'number' || isNaN(dev.x) || dev.x < 0 || dev.x > 100) {
      return {
        success: false,
        error: `Device "${dev.id}" coordinate "x" must be a number between 0 and 100 (got ${dev.x})`
      };
    }

    if (typeof dev.y !== 'number' || isNaN(dev.y) || dev.y < 0 || dev.y > 100) {
      return {
        success: false,
        error: `Device "${dev.id}" coordinate "y" must be a number between 0 and 100 (got ${dev.y})`
      };
    }

    if (dev.configs !== undefined && !Array.isArray(dev.configs)) {
      return { success: false, error: `Device "${dev.id}" configs must be an array if provided` };
    }
  }

  // Validate links & referential integrity
  const linkIdSet = new Set<string>();

  for (let i = 0; i < obj.links.length; i++) {
    const link = obj.links[i];
    if (typeof link !== 'object' || link === null) {
      return { success: false, error: `Link at index ${i} is not a valid object` };
    }

    if (typeof link.id !== 'string' || !link.id.trim()) {
      return { success: false, error: `Link at index ${i} is missing valid "id"` };
    }

    if (linkIdSet.has(link.id)) {
      return { success: false, error: `Duplicate link id detected: "${link.id}"` };
    }
    linkIdSet.add(link.id);

    if (typeof link.source !== 'string' || !link.source.trim()) {
      return { success: false, error: `Link "${link.id}" is missing valid "source"` };
    }

    if (typeof link.target !== 'string' || !link.target.trim()) {
      return { success: false, error: `Link "${link.id}" is missing valid "target"` };
    }

    // Referential integrity check
    if (!deviceIdSet.has(link.source)) {
      return {
        success: false,
        error: `Link "${link.id}" references non-existent source device id: "${link.source}"`
      };
    }

    if (!deviceIdSet.has(link.target)) {
      return {
        success: false,
        error: `Link "${link.id}" references non-existent target device id: "${link.target}"`
      };
    }

    if (!VALID_CABLE_TYPES.has(link.cableType as CableType)) {
      return {
        success: false,
        error: `Link "${link.id}" has invalid cableType "${link.cableType}". Valid types are: ${Array.from(VALID_CABLE_TYPES).join(', ')}`
      };
    }
  }

  // Validate steps if provided
  if (obj.steps !== undefined) {
    if (!Array.isArray(obj.steps)) {
      return { success: false, error: 'Scenario "steps" must be an array if provided' };
    }

    for (let i = 0; i < obj.steps.length; i++) {
      const step = obj.steps[i];
      if (typeof step !== 'object' || step === null) {
        return { success: false, error: `Step at index ${i} is not a valid object` };
      }

      if (typeof step.step !== 'number') {
        return { success: false, error: `Step at index ${i} must have numeric "step" property` };
      }

      if (typeof step.title !== 'string') {
        return { success: false, error: `Step at index ${i} must have "title" string` };
      }

      if (typeof step.source !== 'string' || !deviceIdSet.has(step.source)) {
        return { success: false, error: `Step at index ${i} references invalid source device: "${step.source}"` };
      }

      if (typeof step.target !== 'string' || !deviceIdSet.has(step.target)) {
        return { success: false, error: `Step at index ${i} references invalid target device: "${step.target}"` };
      }
    }
  }

  return {
    success: true,
    data: parsed as LabScenarioData
  };
}
