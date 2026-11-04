export type DeviceType =
  | 'router'
  | 'switch'
  | 'multilayer-switch'
  | 'pc'
  | 'server'
  | 'firewall';

export type CableType =
  | 'copper-straight'
  | 'copper-crossover'
  | 'fiber'
  | 'serial'
  | 'console';

export type LinkStandard =
  | '10BASE-T'
  | '100BASE-TX'
  | '1000BASE-T'
  | '1000BASE-SX'
  | '1000BASE-LX'
  | '10GBASE-T'
  | '10GBASE-SR'
  | 'Serial-V35'
  | (string & {});

export type LinkStatus = 'up' | 'down' | 'err-disabled' | 'negotiating';

export interface DeviceConfig {
  title: string;
  content: string;
}

export interface DeviceCommandOutput {
  command: string; // e.g. "show mac address-table" or "show port-security interface Fa0/1"
  output: string;  // Formatted Cisco IOS CLI output string
}

export interface DeviceStepState {
  deviceId: string;
  commands: DeviceCommandOutput[];
}

export interface MacTableEntry {
  vlan: number;
  macAddress: string;
  type: 'DYNAMIC' | 'STATIC' | 'STICKY';
  port: string;
  ageSeconds?: number;
}

export interface RoutingTableEntry {
  prefix: string;          // e.g. "192.168.10.0/24", "0.0.0.0/0"
  nextHop?: string;        // e.g. "10.0.0.2" or "Directly Connected"
  protocol: 'C' | 'S' | 'O' | 'B' | 'D' | 'L' | 'STATIC' | 'OSPF' | 'BGP' | 'CONNECTED';
  metric?: string;         // e.g. "[110/2]"
  interface: string;       // e.g. "Gi0/0/1"
  isDefaultGateway?: boolean;
}

export interface ArpTableEntry {
  ipAddress: string;
  macAddress: string;
  interface: string;
  state: 'REACHABLE' | 'STALE' | 'STATIC' | 'INCOMPLETE';
}

export interface DeviceForwardingTables {
  macTable?: MacTableEntry[];
  routingTable?: RoutingTableEntry[];
  arpTable?: ArpTableEntry[];
}

export interface NetworkDevice {
  id: string;
  name: string;
  type: DeviceType;
  x: number; // 0 to 100 percentage
  y: number; // 0 to 100 percentage
  configs?: DeviceConfig[];
  initialState?: DeviceCommandOutput[];
  tables?: DeviceForwardingTables;
}

export interface VlanDefinition {
  id: number;          // e.g. 10, 20, 99
  name: string;        // e.g. "Clients", "Servers", "Management"
  color: string;       // HEX or CSS variable (e.g. "#38bdf8", "#34d399", "#f87171")
  subnet?: string;     // e.g. "192.168.10.0/24"
  description?: string;
}

export type PortMode = 'access' | 'trunk' | 'routed';

export interface LinkVlanConfig {
  mode: PortMode;
  accessVlan?: number;       // For access ports: single VLAN ID
  allowedVlans?: number[];   // For 802.1Q trunks: array of allowed VLAN IDs (e.g. [10, 20, 99])
  nativeVlan?: number;       // Trunk native VLAN (default 1)
}

export interface NetworkLink {
  id: string;
  source: string;
  target: string;
  sourcePort?: string;
  targetPort?: string;
  cableType: CableType;
  standard?: LinkStandard;
  speed?: string;
  status?: LinkStatus;
  vlanConfig?: LinkVlanConfig;
  vlan?: LinkVlanConfig; // Backward compatibility alias
}

export interface Layer2Header {
  srcMac: string;
  dstMac: string;
  etherType: 'IPv4' | 'ARP' | '802.1Q' | 'LLDP' | 'EAPOL' | string;
  vlanId?: number;
}

export interface Layer3Header {
  srcIp: string;
  dstIp: string;
  protocol: 'ICMP' | 'TCP' | 'UDP' | 'OSPF' | string;
  ttl?: number;
}

export interface Layer4Header {
  srcPort?: number;
  dstPort?: number;
  flags?: string[]; // e.g. ['SYN', 'ACK']
  typeOrCode?: string; // e.g. 'Echo Request (Type 8)' for ICMP
  payloadSummary?: string;
}

export type ReferenceModelType = 'osi' | 'tcpip';

export interface Layer7ApplicationData {
  protocol: 'HTTP' | 'DNS' | 'DHCP' | 'RADIUS' | 'SSH' | 'BGP' | 'TLS' | string;
  summary?: string;
  fields?: Record<string, string | number | boolean>;
}

export interface PduDetails {
  layer1?: {
    interfacePath: string;
    physicalStandard: string;
    frameLengthBytes?: number;
    encapsulationType?: string;
  };
  layer2?: Layer2Header;
  layer3?: Layer3Header;
  layer4?: Layer4Header;
  layer7?: Layer7ApplicationData;
  notes?: string;
}

export interface ChallengeOption {
  id: string;
  text: string;
  isCorrect: boolean;
  explanation: string;
}

export interface StepChallenge {
  id?: string;
  category: string;
  question: string;
  options: ChallengeOption[];
  explanation?: string;
}

export interface SimulationStep {
  step: number;
  title: string;
  source: string;
  target: string;
  packetLabel: string;
  result: 'delivered' | 'dropped';
  explanation: string;
  affectedLinkId?: string;
  newLinkStatus?: LinkStatus;
  consoleLog?: {
    deviceId: string;
    message: string;
  };
  pdu?: PduDetails;
  deviceStates?: DeviceStepState[];
  vlanId?: number; // Explicit 802.1Q VLAN ID for this simulation step
  challenge?: StepChallenge; // Interactive quiz checkpoint for educational scenarios
  matchedRoutePrefix?: string; // Active FIB entry prefix highlighted for visual Longest Prefix Match
}

export type SimulationVariantMode = 'vulnerable' | 'hardened';

export interface ScenarioVariant {
  id: SimulationVariantMode;
  label: string; // e.g. "Ungehärtet (Attack Flow)" vs. "Gehärtet (Mitigation)"
  description?: string;
  badgeText?: string;
  steps: SimulationStep[];
  // Optional device config / state overrides for this variant:
  deviceOverrides?: Array<{
    deviceId: string;
    configs?: DeviceConfig[];
    initialState?: DeviceCommandOutput[];
    tables?: DeviceForwardingTables;
  }>;
}

export interface LabScenarioData {
  id: string;
  title: string;
  description?: string;
  downloadUrl?: string;
  devices: NetworkDevice[];
  links: NetworkLink[];
  steps?: SimulationStep[]; // Fallback for simple single-track scenarios
  variants?: ScenarioVariant[]; // Multi-mode variants (Attack vs. Defense)
  defaultVariant?: SimulationVariantMode;
  vlans?: VlanDefinition[]; // Multi-VLAN domain definitions
}

export type ParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export interface NetworkLabPlayerProps {
  scenario: string | LabScenarioData;
  className?: string;
  theme?: 'dark' | 'light';
  language?: 'en' | 'de';
  onLanguageChange?: (lang: 'en' | 'de') => void;
  onStepChange?: (currentStepIndex: number) => void;
  onDeviceSelect?: (device: NetworkDevice | null) => void;
  onDeviceMove?: (deviceId: string, x: number, y: number) => void;
  playbackSpeed?: number;
  initialVariant?: SimulationVariantMode;
  onVariantChange?: (variant: SimulationVariantMode) => void;
  activeVlanFilter?: number | 'all' | null;
  onVlanFilterChange?: (vlanId: number | 'all' | null) => void;
  showVlanLegend?: boolean;
}
