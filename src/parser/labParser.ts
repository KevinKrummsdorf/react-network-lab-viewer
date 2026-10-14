import { LabScenarioData, ParseResult, DeviceType, CableType, PortMode } from '../types';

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

const VALID_PORT_MODES: Set<PortMode> = new Set([
  'access',
  'trunk',
  'routed'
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

  // Validate optional vlans
  if (obj.vlans !== undefined) {
    if (!Array.isArray(obj.vlans)) {
      return { success: false, error: 'Optional field "vlans" must be an array if provided' };
    }
    const vlanIdSet = new Set<number>();
    for (let i = 0; i < obj.vlans.length; i++) {
      const v = obj.vlans[i];
      if (typeof v !== 'object' || v === null || Array.isArray(v)) {
        return { success: false, error: `VLAN at index ${i} is not a valid object` };
      }
      const vlanObj = v as Record<string, unknown>;
      if (
        typeof vlanObj.id !== 'number' ||
        !Number.isInteger(vlanObj.id) ||
        vlanObj.id < 1 ||
        vlanObj.id > 4094
      ) {
        return {
          success: false,
          error: `VLAN at index ${i} has invalid "id": must be an integer between 1 and 4094 (got ${vlanObj.id})`
        };
      }
      if (vlanIdSet.has(vlanObj.id)) {
        return { success: false, error: `Duplicate VLAN id detected: ${vlanObj.id}` };
      }
      vlanIdSet.add(vlanObj.id);

      if (typeof vlanObj.name !== 'string' || !vlanObj.name.trim()) {
        return { success: false, error: `VLAN at index ${i} is missing valid "name"` };
      }

      if (typeof vlanObj.color !== 'string' || !vlanObj.color.trim()) {
        return { success: false, error: `VLAN at index ${i} is missing valid "color"` };
      }

      if (vlanObj.subnet !== undefined && typeof vlanObj.subnet !== 'string') {
        return { success: false, error: `VLAN at index ${i} "subnet" must be a string` };
      }

      if (vlanObj.description !== undefined && typeof vlanObj.description !== 'string') {
        return { success: false, error: `VLAN at index ${i} "description" must be a string` };
      }
    }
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

    if (dev.initialState !== undefined) {
      if (!Array.isArray(dev.initialState)) {
        return { success: false, error: `Device "${dev.id}" initialState must be an array if provided` };
      }
      for (let j = 0; j < dev.initialState.length; j++) {
        const cmd = dev.initialState[j] as Record<string, unknown>;
        if (typeof cmd !== 'object' || cmd === null) {
          return { success: false, error: `Device "${dev.id}" initialState at index ${j} must be an object` };
        }
        if (typeof cmd.command !== 'string' || !cmd.command.trim()) {
          return { success: false, error: `Device "${dev.id}" initialState command at index ${j} must be a non-empty string` };
        }
        if (typeof cmd.output !== 'string') {
          return { success: false, error: `Device "${dev.id}" initialState output at index ${j} must be a string` };
        }
      }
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

    // Validate optional vlanConfig (or alias vlan)
    const rawVlanCfg = (link as Record<string, unknown>).vlanConfig ?? (link as Record<string, unknown>).vlan;
    if (rawVlanCfg !== undefined) {
      if (typeof rawVlanCfg !== 'object' || rawVlanCfg === null || Array.isArray(rawVlanCfg)) {
        return { success: false, error: `Link "${link.id}" has invalid vlanConfig: must be an object` };
      }
      const vlanCfg = rawVlanCfg as Record<string, unknown>;
      if (!VALID_PORT_MODES.has(vlanCfg.mode as PortMode)) {
        return {
          success: false,
          error: `Link "${link.id}" has invalid port mode "${vlanCfg.mode}". Valid modes are: ${Array.from(VALID_PORT_MODES).join(', ')}`
        };
      }
      if (vlanCfg.mode === 'access') {
        if (
          vlanCfg.accessVlan !== undefined &&
          (typeof vlanCfg.accessVlan !== 'number' ||
            !Number.isInteger(vlanCfg.accessVlan) ||
            vlanCfg.accessVlan < 1 ||
            vlanCfg.accessVlan > 4094)
        ) {
          return {
            success: false,
            error: `Link "${link.id}" has invalid accessVlan: must be an integer between 1 and 4094 (got ${vlanCfg.accessVlan})`
          };
        }
      } else if (vlanCfg.mode === 'trunk') {
        if (vlanCfg.allowedVlans !== undefined) {
          if (!Array.isArray(vlanCfg.allowedVlans)) {
            return { success: false, error: `Link "${link.id}" trunk allowedVlans must be an array of numbers` };
          }
          for (let a = 0; a < vlanCfg.allowedVlans.length; a++) {
            const vId = vlanCfg.allowedVlans[a];
            if (typeof vId !== 'number' || !Number.isInteger(vId) || vId < 1 || vId > 4094) {
              return {
                success: false,
                error: `Link "${link.id}" trunk allowedVlans contains invalid VLAN ID at index ${a}: ${vId}`
              };
            }
          }
        }
        if (
          vlanCfg.nativeVlan !== undefined &&
          (typeof vlanCfg.nativeVlan !== 'number' ||
            !Number.isInteger(vlanCfg.nativeVlan) ||
            vlanCfg.nativeVlan < 1 ||
            vlanCfg.nativeVlan > 4094)
        ) {
          return {
            success: false,
            error: `Link "${link.id}" trunk nativeVlan must be an integer between 1 and 4094 (got ${vlanCfg.nativeVlan})`
          };
        }
      }
      // Normalize onto link.vlanConfig
      (link as Record<string, unknown>).vlanConfig = vlanCfg;
    }
  }

function validateStep(
  step: unknown,
  deviceIdSet: Set<string>,
  i: number,
  contextLabel: string = 'Step'
): { success: true } | { success: false; error: string } {
  if (typeof step !== 'object' || step === null) {
    return { success: false, error: `${contextLabel} at index ${i} is not a valid object` };
  }

  const stepObj = step as Record<string, unknown>;

  if (typeof stepObj.step !== 'number') {
    return { success: false, error: `${contextLabel} at index ${i} must have numeric "step" property` };
  }

  if (typeof stepObj.title !== 'string') {
    return { success: false, error: `${contextLabel} at index ${i} must have "title" string` };
  }

  if (typeof stepObj.source !== 'string' || !deviceIdSet.has(stepObj.source)) {
    return { success: false, error: `${contextLabel} at index ${i} references invalid source device: "${stepObj.source}"` };
  }

  if (typeof stepObj.target !== 'string' || !deviceIdSet.has(stepObj.target)) {
    return { success: false, error: `${contextLabel} at index ${i} references invalid target device: "${stepObj.target}"` };
  }

  // Validate optional PDU details block
  if (stepObj.pdu !== undefined) {
    if (typeof stepObj.pdu !== 'object' || stepObj.pdu === null || Array.isArray(stepObj.pdu)) {
      return { success: false, error: `${contextLabel} at index ${i} has invalid "pdu" block: must be an object` };
    }

    const pdu = stepObj.pdu as Record<string, unknown>;

    // Validate Layer 2 if provided
    if (pdu.layer2 !== undefined) {
      if (typeof pdu.layer2 !== 'object' || pdu.layer2 === null || Array.isArray(pdu.layer2)) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer2" must be an object` };
      }
      const l2 = pdu.layer2 as Record<string, unknown>;
      if (typeof l2.srcMac !== 'string' || !l2.srcMac.trim()) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer2.srcMac" must be a non-empty string` };
      }
      if (typeof l2.dstMac !== 'string' || !l2.dstMac.trim()) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer2.dstMac" must be a non-empty string` };
      }
      if (typeof l2.etherType !== 'string' || !l2.etherType.trim()) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer2.etherType" must be a non-empty string` };
      }
      if (l2.vlanId !== undefined && (typeof l2.vlanId !== 'number' || isNaN(l2.vlanId) || l2.vlanId < 0 || l2.vlanId > 4095)) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer2.vlanId" must be an integer between 0 and 4095` };
      }
    }

    // Validate Layer 3 if provided
    if (pdu.layer3 !== undefined) {
      if (typeof pdu.layer3 !== 'object' || pdu.layer3 === null || Array.isArray(pdu.layer3)) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer3" must be an object` };
      }
      const l3 = pdu.layer3 as Record<string, unknown>;
      if (typeof l3.srcIp !== 'string' || !l3.srcIp.trim()) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer3.srcIp" must be a non-empty string` };
      }
      if (typeof l3.dstIp !== 'string' || !l3.dstIp.trim()) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer3.dstIp" must be a non-empty string` };
      }
      if (typeof l3.protocol !== 'string' || !l3.protocol.trim()) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer3.protocol" must be a non-empty string` };
      }
      if (l3.ttl !== undefined && (typeof l3.ttl !== 'number' || isNaN(l3.ttl) || l3.ttl < 0 || l3.ttl > 255)) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer3.ttl" must be an integer between 0 and 255` };
      }
    }

    // Validate Layer 4 if provided
    if (pdu.layer4 !== undefined) {
      if (typeof pdu.layer4 !== 'object' || pdu.layer4 === null || Array.isArray(pdu.layer4)) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer4" must be an object` };
      }
      const l4 = pdu.layer4 as Record<string, unknown>;
      if (l4.srcPort !== undefined && (typeof l4.srcPort !== 'number' || isNaN(l4.srcPort) || l4.srcPort < 0 || l4.srcPort > 65535)) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer4.srcPort" must be an integer between 0 and 65535` };
      }
      if (l4.dstPort !== undefined && (typeof l4.dstPort !== 'number' || isNaN(l4.dstPort) || l4.dstPort < 0 || l4.dstPort > 65535)) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer4.dstPort" must be an integer between 0 and 65535` };
      }
      if (l4.flags !== undefined && (!Array.isArray(l4.flags) || !l4.flags.every((f) => typeof f === 'string'))) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer4.flags" must be an array of strings` };
      }
      if (l4.typeOrCode !== undefined && typeof l4.typeOrCode !== 'string') {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer4.typeOrCode" must be a string` };
      }
      if (l4.payloadSummary !== undefined && typeof l4.payloadSummary !== 'string') {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer4.payloadSummary" must be a string` };
      }
    }

    // Validate notes if provided
    if (pdu.notes !== undefined && typeof pdu.notes !== 'string') {
      return { success: false, error: `${contextLabel} at index ${i} "pdu.notes" must be a string` };
    }
  }

  // Validate deviceStates if provided
  if (stepObj.deviceStates !== undefined) {
    if (!Array.isArray(stepObj.deviceStates)) {
      return { success: false, error: `${contextLabel} at index ${i} "deviceStates" must be an array if provided` };
    }
    for (let j = 0; j < stepObj.deviceStates.length; j++) {
      const ds = stepObj.deviceStates[j] as Record<string, unknown>;
      if (typeof ds !== 'object' || ds === null) {
        return { success: false, error: `${contextLabel} at index ${i} deviceStates at index ${j} must be an object` };
      }
      if (typeof ds.deviceId !== 'string' || !deviceIdSet.has(ds.deviceId)) {
        return { success: false, error: `${contextLabel} at index ${i} deviceStates at index ${j} references invalid deviceId "${ds.deviceId}"` };
      }
      if (!Array.isArray(ds.commands)) {
        return { success: false, error: `${contextLabel} at index ${i} deviceStates for "${ds.deviceId}" must have a "commands" array` };
      }
      for (let k = 0; k < ds.commands.length; k++) {
        const cmd = ds.commands[k] as Record<string, unknown>;
        if (typeof cmd !== 'object' || cmd === null) {
          return { success: false, error: `${contextLabel} at index ${i} deviceStates for "${ds.deviceId}" command at index ${k} must be an object` };
        }
        if (typeof cmd.command !== 'string' || !cmd.command.trim()) {
          return { success: false, error: `${contextLabel} at index ${i} deviceStates for "${ds.deviceId}" command at index ${k} must have non-empty "command"` };
        }
        if (typeof cmd.output !== 'string') {
          return { success: false, error: `${contextLabel} at index ${i} deviceStates for "${ds.deviceId}" command at index ${k} must have "output" string` };
        }
      }
    }
  }

  // Validate optional step vlanId
  if (stepObj.vlanId !== undefined) {
    if (
      typeof stepObj.vlanId !== 'number' ||
      !Number.isInteger(stepObj.vlanId) ||
      stepObj.vlanId < 0 ||
      stepObj.vlanId > 4095
    ) {
      return {
        success: false,
        error: `${contextLabel} at index ${i} has invalid "vlanId": must be an integer between 0 and 4095 (got ${stepObj.vlanId})`
      };
    }
  }

  return { success: true };
}

  // Validate defaultVariant if provided
  if (obj.defaultVariant !== undefined) {
    if (obj.defaultVariant !== 'vulnerable' && obj.defaultVariant !== 'hardened') {
      return {
        success: false,
        error: `Invalid "defaultVariant": "${obj.defaultVariant}". Must be "vulnerable" or "hardened"`
      };
    }
  }

  // Validate steps if provided
  if (obj.steps !== undefined) {
    if (!Array.isArray(obj.steps)) {
      return { success: false, error: 'Scenario "steps" must be an array if provided' };
    }

    for (let i = 0; i < obj.steps.length; i++) {
      const stepRes = validateStep(obj.steps[i], deviceIdSet, i, 'Step');
      if (!stepRes.success) {
        return stepRes;
      }
    }
  }

  // Validate variants if provided
  if (obj.variants !== undefined) {
    if (!Array.isArray(obj.variants)) {
      return { success: false, error: 'Scenario "variants" must be an array if provided' };
    }

    const variantIdSet = new Set<string>();

    for (let i = 0; i < obj.variants.length; i++) {
      const v = obj.variants[i];
      if (typeof v !== 'object' || v === null) {
        return { success: false, error: `Variant at index ${i} is not a valid object` };
      }

      if (v.id !== 'vulnerable' && v.id !== 'hardened') {
        return {
          success: false,
          error: `Variant at index ${i} has invalid "id": "${v.id}". Must be "vulnerable" or "hardened"`
        };
      }

      if (variantIdSet.has(v.id)) {
        return { success: false, error: `Duplicate variant id detected: "${v.id}"` };
      }
      variantIdSet.add(v.id);

      if (typeof v.label !== 'string' || !v.label.trim()) {
        return { success: false, error: `Variant at index ${i} must have non-empty "label"` };
      }

      if (v.description !== undefined && typeof v.description !== 'string') {
        return { success: false, error: `Variant at index ${i} "description" must be a string` };
      }

      if (v.badgeText !== undefined && typeof v.badgeText !== 'string') {
        return { success: false, error: `Variant at index ${i} "badgeText" must be a string` };
      }

      if (!Array.isArray(v.steps)) {
        return { success: false, error: `Variant at index ${i} "steps" must be an array` };
      }

      for (let s = 0; s < v.steps.length; s++) {
        const stepRes = validateStep(v.steps[s], deviceIdSet, s, `Variant "${v.id}" step`);
        if (!stepRes.success) {
          return stepRes;
        }
      }

      // Validate optional deviceOverrides
      if (v.deviceOverrides !== undefined) {
        if (!Array.isArray(v.deviceOverrides)) {
          return { success: false, error: `Variant at index ${i} "deviceOverrides" must be an array if provided` };
        }
        for (let d = 0; d < v.deviceOverrides.length; d++) {
          const override = v.deviceOverrides[d];
          if (typeof override !== 'object' || override === null) {
            return { success: false, error: `Variant at index ${i} deviceOverrides at index ${d} must be an object` };
          }
          if (typeof override.deviceId !== 'string' || !deviceIdSet.has(override.deviceId)) {
            return {
              success: false,
              error: `Variant at index ${i} deviceOverrides at index ${d} references invalid deviceId: "${override.deviceId}"`
            };
          }
          if (override.configs !== undefined && !Array.isArray(override.configs)) {
            return { success: false, error: `Variant at index ${i} deviceOverrides for "${override.deviceId}" configs must be an array` };
          }
          if (override.initialState !== undefined && !Array.isArray(override.initialState)) {
            return { success: false, error: `Variant at index ${i} deviceOverrides for "${override.deviceId}" initialState must be an array` };
          }
        }
      }
    }
  }

  return {
    success: true,
    data: parsed as LabScenarioData
  };
}
