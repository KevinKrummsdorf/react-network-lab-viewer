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

export interface NetworkDevice {
  id: string;
  name: string;
  type: DeviceType;
  x: number; // 0 to 100 percentage
  y: number; // 0 to 100 percentage
  configs?: DeviceConfig[];
  initialState?: DeviceCommandOutput[];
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

export interface PduDetails {
  layer2?: Layer2Header;
  layer3?: Layer3Header;
  layer4?: Layer4Header;
  notes?: string;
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
}
