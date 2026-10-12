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

export interface NetworkDevice {
  id: string;
  name: string;
  type: DeviceType;
  x: number; // 0 to 100 percentage
  y: number; // 0 to 100 percentage
  configs?: DeviceConfig[];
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
}

export interface LabScenarioData {
  id: string;
  title: string;
  description?: string;
  downloadUrl?: string;
  devices: NetworkDevice[];
  links: NetworkLink[];
  steps?: SimulationStep[];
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
}
