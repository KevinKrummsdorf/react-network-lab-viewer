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

const VALID_LINK_STATUSES = new Set(['up', 'down', 'err-disabled', 'negotiating']);
const VALID_STEP_RESULTS = new Set(['delivered', 'dropped']);

const VALID_MAC_TABLE_TYPES = new Set(['DYNAMIC', 'STATIC', 'STICKY']);
const VALID_ROUTING_PROTOCOLS = new Set([
  'C',
  'S',
  'O',
  'B',
  'D',
  'L',
  'STATIC',
  'OSPF',
  'BGP',
  'CONNECTED'
]);
const VALID_ARP_STATES = new Set(['REACHABLE', 'STALE', 'STATIC', 'INCOMPLETE']);

const IPV4_PATTERN =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

const IPV4_CIDR_PATTERN =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\/(3[0-2]|[12]?\d)$/;

const MAC_ADDRESS_PATTERN =
  /^(([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}|([0-9a-fA-F]{2}-){5}[0-9a-fA-F]{2}|([0-9a-fA-F]{4}\.){2}[0-9a-fA-F]{4})$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidIpv4(value: string): boolean {
  return IPV4_PATTERN.test(value);
}

function isValidIpv4Cidr(value: string): boolean {
  return IPV4_CIDR_PATTERN.test(value);
}

function isValidMacAddress(value: string): boolean {
  return MAC_ADDRESS_PATTERN.test(value);
}

function validateDeviceConfigs(
  configs: unknown,
  basePath: string
): { success: true } | { success: false; error: string } {
  if (!Array.isArray(configs)) {
    return { success: false, error: `${basePath}: must be an array` };
  }
  for (let j = 0; j < configs.length; j++) {
    const item = configs[j];
    const itemPath = `${basePath}[${j}]`;
    if (!isPlainObject(item)) {
      return { success: false, error: `${itemPath}: must be an object` };
    }
    if (typeof item.title !== 'string') {
      return { success: false, error: `${itemPath}.title: must be a string` };
    }
    if (typeof item.content !== 'string') {
      return { success: false, error: `${itemPath}.content: must be a string` };
    }
  }
  return { success: true };
}

function validateCommandOutputs(
  commands: unknown,
  basePath: string
): { success: true } | { success: false; error: string } {
  if (!Array.isArray(commands)) {
    return { success: false, error: `${basePath}: must be an array` };
  }
  for (let j = 0; j < commands.length; j++) {
    const cmd = commands[j];
    const itemPath = `${basePath}[${j}]`;
    if (!isPlainObject(cmd)) {
      return { success: false, error: `${itemPath}: must be an object` };
    }
    if (typeof cmd.command !== 'string' || !cmd.command.trim()) {
      return { success: false, error: `${itemPath}.command: must be a non-empty string` };
    }
    if (typeof cmd.output !== 'string') {
      return { success: false, error: `${itemPath}.output: must be a string` };
    }
  }
  return { success: true };
}

function validateChallenge(
  challenge: unknown,
  basePath: string
): { success: true } | { success: false; error: string } {
  if (!isPlainObject(challenge)) {
    return { success: false, error: `${basePath}: must be an object` };
  }

  if (challenge.id !== undefined && (typeof challenge.id !== 'string' || !challenge.id.trim())) {
    return { success: false, error: `${basePath}.id: must be a non-empty string` };
  }

  if (typeof challenge.category !== 'string' || !challenge.category.trim()) {
    return { success: false, error: `${basePath}.category: must be a non-empty string` };
  }

  if (typeof challenge.question !== 'string' || !challenge.question.trim()) {
    return { success: false, error: `${basePath}.question: must be a non-empty string` };
  }

  if (challenge.explanation !== undefined && typeof challenge.explanation !== 'string') {
    return { success: false, error: `${basePath}.explanation: must be a string` };
  }

  if (!Array.isArray(challenge.options)) {
    return { success: false, error: `${basePath}.options: must be an array` };
  }

  if (challenge.options.length < 2) {
    return { success: false, error: `${basePath}.options: must contain at least 2 options` };
  }

  const optionIdSet = new Set<string>();
  let hasCorrectOption = false;

  for (let k = 0; k < challenge.options.length; k++) {
    const opt = challenge.options[k];
    const optPath = `${basePath}.options[${k}]`;

    if (!isPlainObject(opt)) {
      return { success: false, error: `${optPath}: must be an object` };
    }

    if (typeof opt.id !== 'string' || !opt.id.trim()) {
      return { success: false, error: `${optPath}.id: must be a non-empty string` };
    }

    if (optionIdSet.has(opt.id)) {
      return { success: false, error: `${optPath}.id: duplicate option id "${opt.id}"` };
    }
    optionIdSet.add(opt.id);

    if (typeof opt.text !== 'string' || !opt.text.trim()) {
      return { success: false, error: `${optPath}.text: must be a non-empty string` };
    }

    if (typeof opt.isCorrect !== 'boolean') {
      return { success: false, error: `${optPath}.isCorrect: must be a boolean` };
    }

    if (opt.isCorrect === true) {
      hasCorrectOption = true;
    }

    if (typeof opt.explanation !== 'string' || !opt.explanation.trim()) {
      return { success: false, error: `${optPath}.explanation: must be a non-empty string` };
    }
  }

  if (!hasCorrectOption) {
    return {
      success: false,
      error: `${basePath}.options: must contain at least one correct option (isCorrect: true)`
    };
  }

  return { success: true };
}

function validateForwardingTables(
  tables: unknown,
  basePath: string
): { success: true } | { success: false; error: string } {
  if (!isPlainObject(tables)) {
    return { success: false, error: `${basePath}: must be an object` };
  }

  if (tables.macTable !== undefined) {
    if (!Array.isArray(tables.macTable)) {
      return { success: false, error: `${basePath}.macTable: must be an array` };
    }
    for (let j = 0; j < tables.macTable.length; j++) {
      const entry = tables.macTable[j];
      const entryPath = `${basePath}.macTable[${j}]`;
      if (!isPlainObject(entry)) {
        return { success: false, error: `${entryPath}: must be an object` };
      }
      if (
        typeof entry.vlan !== 'number' ||
        !Number.isInteger(entry.vlan) ||
        entry.vlan < 1 ||
        entry.vlan > 4094
      ) {
        return { success: false, error: `${entryPath}.vlan: must be an integer between 1 and 4094` };
      }
      if (typeof entry.macAddress !== 'string' || !isValidMacAddress(entry.macAddress)) {
        return {
          success: false,
          error: `${entryPath}.macAddress: must be a valid MAC address (got "${String(entry.macAddress)}")`
        };
      }
      if (typeof entry.type !== 'string' || !VALID_MAC_TABLE_TYPES.has(entry.type)) {
        return {
          success: false,
          error: `${entryPath}.type: must be one of DYNAMIC, STATIC, STICKY`
        };
      }
      if (typeof entry.port !== 'string' || !entry.port.trim()) {
        return { success: false, error: `${entryPath}.port: must be a non-empty string` };
      }
      if (
        entry.ageSeconds !== undefined &&
        (typeof entry.ageSeconds !== 'number' || !Number.isInteger(entry.ageSeconds) || entry.ageSeconds < 0)
      ) {
        return { success: false, error: `${entryPath}.ageSeconds: must be a non-negative integer` };
      }
    }
  }

  if (tables.routingTable !== undefined) {
    if (!Array.isArray(tables.routingTable)) {
      return { success: false, error: `${basePath}.routingTable: must be an array` };
    }
    for (let j = 0; j < tables.routingTable.length; j++) {
      const entry = tables.routingTable[j];
      const entryPath = `${basePath}.routingTable[${j}]`;
      if (!isPlainObject(entry)) {
        return { success: false, error: `${entryPath}: must be an object` };
      }
      if (typeof entry.prefix !== 'string' || !isValidIpv4Cidr(entry.prefix)) {
        return {
          success: false,
          error: `${entryPath}.prefix: must be a valid IPv4 CIDR (got "${String(entry.prefix)}")`
        };
      }
      if (entry.nextHop !== undefined) {
        const isValidNextHop =
          typeof entry.nextHop === 'string' &&
          (isValidIpv4(entry.nextHop) || entry.nextHop.trim().toLowerCase() === 'directly connected');
        if (!isValidNextHop) {
          return {
            success: false,
            error: `${entryPath}.nextHop: must be a valid IPv4 address or "Directly Connected" (got "${String(entry.nextHop)}")`
          };
        }
      }
      if (typeof entry.protocol !== 'string' || !VALID_ROUTING_PROTOCOLS.has(entry.protocol)) {
        return {
          success: false,
          error: `${entryPath}.protocol: must be one of C, S, O, B, D, L, STATIC, OSPF, BGP, CONNECTED`
        };
      }
      if (entry.metric !== undefined && typeof entry.metric !== 'string') {
        return { success: false, error: `${entryPath}.metric: must be a string` };
      }
      if (typeof entry.interface !== 'string' || !entry.interface.trim()) {
        return { success: false, error: `${entryPath}.interface: must be a non-empty string` };
      }
      if (entry.isDefaultGateway !== undefined && typeof entry.isDefaultGateway !== 'boolean') {
        return { success: false, error: `${entryPath}.isDefaultGateway: must be a boolean` };
      }
    }
  }

  if (tables.arpTable !== undefined) {
    if (!Array.isArray(tables.arpTable)) {
      return { success: false, error: `${basePath}.arpTable: must be an array` };
    }
    for (let j = 0; j < tables.arpTable.length; j++) {
      const entry = tables.arpTable[j];
      const entryPath = `${basePath}.arpTable[${j}]`;
      if (!isPlainObject(entry)) {
        return { success: false, error: `${entryPath}: must be an object` };
      }
      if (typeof entry.ipAddress !== 'string' || !isValidIpv4(entry.ipAddress)) {
        return {
          success: false,
          error: `${entryPath}.ipAddress: must be a valid IPv4 address (got "${String(entry.ipAddress)}")`
        };
      }
      if (typeof entry.state !== 'string' || !VALID_ARP_STATES.has(entry.state)) {
        return {
          success: false,
          error: `${entryPath}.state: must be one of REACHABLE, STALE, STATIC, INCOMPLETE`
        };
      }
      if (entry.state === 'INCOMPLETE') {
        if (typeof entry.macAddress !== 'string') {
          return {
            success: false,
            error: `${entryPath}.macAddress: must be a string`
          };
        }
      } else if (typeof entry.macAddress !== 'string' || !isValidMacAddress(entry.macAddress)) {
        return {
          success: false,
          error: `${entryPath}.macAddress: must be a valid MAC address (got "${String(entry.macAddress)}")`
        };
      }
      if (typeof entry.interface !== 'string' || !entry.interface.trim()) {
        return { success: false, error: `${entryPath}.interface: must be a non-empty string` };
      }
    }
  }

  return { success: true };
}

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

      if (vlanObj.subnet !== undefined && (typeof vlanObj.subnet !== 'string' || !isValidIpv4Cidr(vlanObj.subnet))) {
        return {
          success: false,
          error: `vlans[${i}].subnet: must be a valid IPv4 CIDR (got "${String(vlanObj.subnet)}")`
        };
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

    if (dev.configs !== undefined) {
      const configsRes = validateDeviceConfigs(dev.configs, `devices[${i}].configs`);
      if (!configsRes.success) {
        return configsRes;
      }
    }

    if (dev.initialState !== undefined) {
      const stateRes = validateCommandOutputs(dev.initialState, `devices[${i}].initialState`);
      if (!stateRes.success) {
        return stateRes;
      }
    }

    if (dev.tables !== undefined) {
      const tablesRes = validateForwardingTables(dev.tables, `devices[${i}].tables`);
      if (!tablesRes.success) {
        return tablesRes;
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

    if (
      link.status !== undefined &&
      (typeof link.status !== 'string' || !VALID_LINK_STATUSES.has(link.status))
    ) {
      return {
        success: false,
        error: `links[${i}].status: must be one of up, down, err-disabled, negotiating (got "${String(link.status)}")`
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
  linkIdSet: Set<string>,
  i: number,
  contextLabel: string = 'Step',
  stepPath: string = `steps[${i}]`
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

  if (typeof stepObj.packetLabel !== 'string') {
    return { success: false, error: `${stepPath}.packetLabel: must be a string` };
  }

  if (typeof stepObj.result !== 'string' || !VALID_STEP_RESULTS.has(stepObj.result)) {
    return {
      success: false,
      error: `${stepPath}.result: must be "delivered" or "dropped" (got "${String(stepObj.result)}")`
    };
  }

  if (typeof stepObj.explanation !== 'string') {
    return { success: false, error: `${stepPath}.explanation: must be a string` };
  }

  if (
    stepObj.newLinkStatus !== undefined &&
    (typeof stepObj.newLinkStatus !== 'string' || !VALID_LINK_STATUSES.has(stepObj.newLinkStatus))
  ) {
    return {
      success: false,
      error: `${stepPath}.newLinkStatus: must be one of up, down, err-disabled, negotiating (got "${String(stepObj.newLinkStatus)}")`
    };
  }

  // Validate optional PDU details block
  if (stepObj.pdu !== undefined) {
    if (typeof stepObj.pdu !== 'object' || stepObj.pdu === null || Array.isArray(stepObj.pdu)) {
      return { success: false, error: `${contextLabel} at index ${i} has invalid "pdu" block: must be an object` };
    }

    const pdu = stepObj.pdu as Record<string, unknown>;

    // Validate Layer 1 if provided
    if (pdu.layer1 !== undefined) {
      const l1Path = `${stepPath}.pdu.layer1`;
      if (!isPlainObject(pdu.layer1)) {
        return { success: false, error: `${l1Path}: must be an object` };
      }
      const l1 = pdu.layer1;
      if (typeof l1.interfacePath !== 'string' || !l1.interfacePath.trim()) {
        return { success: false, error: `${l1Path}.interfacePath: must be a non-empty string` };
      }
      if (typeof l1.physicalStandard !== 'string' || !l1.physicalStandard.trim()) {
        return { success: false, error: `${l1Path}.physicalStandard: must be a non-empty string` };
      }
      if (
        l1.frameLengthBytes !== undefined &&
        (typeof l1.frameLengthBytes !== 'number' || !Number.isInteger(l1.frameLengthBytes) || l1.frameLengthBytes < 1)
      ) {
        return { success: false, error: `${l1Path}.frameLengthBytes: must be a positive integer` };
      }
      if (
        l1.encapsulationType !== undefined &&
        (typeof l1.encapsulationType !== 'string' || !l1.encapsulationType.trim())
      ) {
        return { success: false, error: `${l1Path}.encapsulationType: must be a non-empty string` };
      }
    }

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
      if (
        l2.vlanId !== undefined &&
        (typeof l2.vlanId !== 'number' || !Number.isInteger(l2.vlanId) || l2.vlanId < 0 || l2.vlanId > 4095)
      ) {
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
      if (
        l3.ttl !== undefined &&
        (typeof l3.ttl !== 'number' || !Number.isInteger(l3.ttl) || l3.ttl < 0 || l3.ttl > 255)
      ) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer3.ttl" must be an integer between 0 and 255` };
      }
    }

    // Validate Layer 4 if provided
    if (pdu.layer4 !== undefined) {
      if (typeof pdu.layer4 !== 'object' || pdu.layer4 === null || Array.isArray(pdu.layer4)) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer4" must be an object` };
      }
      const l4 = pdu.layer4 as Record<string, unknown>;
      if (
        l4.srcPort !== undefined &&
        (typeof l4.srcPort !== 'number' || !Number.isInteger(l4.srcPort) || l4.srcPort < 0 || l4.srcPort > 65535)
      ) {
        return { success: false, error: `${contextLabel} at index ${i} "pdu.layer4.srcPort" must be an integer between 0 and 65535` };
      }
      if (
        l4.dstPort !== undefined &&
        (typeof l4.dstPort !== 'number' || !Number.isInteger(l4.dstPort) || l4.dstPort < 0 || l4.dstPort > 65535)
      ) {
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

    // Validate Layer 7 if provided
    if (pdu.layer7 !== undefined) {
      const l7Path = `${stepPath}.pdu.layer7`;
      if (!isPlainObject(pdu.layer7)) {
        return { success: false, error: `${l7Path}: must be an object` };
      }
      const l7 = pdu.layer7;
      if (typeof l7.protocol !== 'string' || !l7.protocol.trim()) {
        return { success: false, error: `${l7Path}.protocol: must be a non-empty string` };
      }
      if (l7.summary !== undefined && typeof l7.summary !== 'string') {
        return { success: false, error: `${l7Path}.summary: must be a string` };
      }
      if (l7.fields !== undefined) {
        if (!isPlainObject(l7.fields)) {
          return { success: false, error: `${l7Path}.fields: must be an object` };
        }
        for (const [key, val] of Object.entries(l7.fields)) {
          const isValidValue =
            typeof val === 'string' ||
            (typeof val === 'number' && Number.isFinite(val)) ||
            typeof val === 'boolean';
          if (!isValidValue) {
            return {
              success: false,
              error: `${l7Path}.fields.${key}: must be a string, finite number, or boolean`
            };
          }
        }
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

  // Validate optional step affectedLinkId
  if (stepObj.affectedLinkId !== undefined) {
    if (typeof stepObj.affectedLinkId !== 'string' || !stepObj.affectedLinkId.trim()) {
      return {
        success: false,
        error: `${stepPath}.affectedLinkId: must be a non-empty string`
      };
    }
    if (!linkIdSet.has(stepObj.affectedLinkId)) {
      return {
        success: false,
        error: `${stepPath}.affectedLinkId: references non-existent link id "${stepObj.affectedLinkId}"`
      };
    }
  }

  // Validate optional step matchedRoutePrefix
  if (stepObj.matchedRoutePrefix !== undefined) {
    if (typeof stepObj.matchedRoutePrefix !== 'string' || !isValidIpv4Cidr(stepObj.matchedRoutePrefix)) {
      return {
        success: false,
        error: `${stepPath}.matchedRoutePrefix: must be a valid IPv4 CIDR (got "${String(stepObj.matchedRoutePrefix)}")`
      };
    }
  }

  // Validate optional step challenge
  if (stepObj.challenge !== undefined) {
    const challengeRes = validateChallenge(stepObj.challenge, `${stepPath}.challenge`);
    if (!challengeRes.success) {
      return challengeRes;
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
      const stepRes = validateStep(obj.steps[i], deviceIdSet, linkIdSet, i, 'Step', `steps[${i}]`);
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
        const stepRes = validateStep(
          v.steps[s],
          deviceIdSet,
          linkIdSet,
          s,
          `Variant "${v.id}" step`,
          `variants[${i}].steps[${s}]`
        );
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
          if (override.configs !== undefined) {
            const configsRes = validateDeviceConfigs(
              override.configs,
              `variants[${i}].deviceOverrides[${d}].configs`
            );
            if (!configsRes.success) {
              return configsRes;
            }
          }
          if (override.initialState !== undefined) {
            const stateRes = validateCommandOutputs(
              override.initialState,
              `variants[${i}].deviceOverrides[${d}].initialState`
            );
            if (!stateRes.success) {
              return stateRes;
            }
          }
          if (override.tables !== undefined) {
            const tablesRes = validateForwardingTables(
              override.tables,
              `variants[${i}].deviceOverrides[${d}].tables`
            );
            if (!tablesRes.success) {
              return tablesRes;
            }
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
