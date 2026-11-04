export type SupportedLanguage = 'en' | 'de';

export interface TranslationDictionary {
  downloadPkt: string;
  reset: string;
  startSimulation: string;
  nextStep: string;
  stepReadyBanner: string;
  stepPrefix: string;
  fullscreen: string;
  exitFullscreen: string;
  speedLabel: string;
  delivered: string;
  dropped: string;
  cliInspector: string;
  emptyInspectorPrompt: string;
  syslogBuffer: string;
  validationErrorTitle: string;
  validationErrorDesc: string;
  tabCli: string;
  tabPdu: string;
  pduInspector: string;
  noActivePacket: string;
  framePhysical: string;
  layer2Ethernet: string;
  layer3Network: string;
  layer4Transport: string;
  securityViolation: string;
  notes: string;
  tabConfig: string;
  tabOperational: string;
  tabSyslog: string;
  noCommands: string;
  zoomIn: string;
  zoomOut: string;
  resetZoom: string;
  vlanLegend: string;
  vlanOverview: string;
  vlanBroadcastDomain: string;
  tagged8021q: string;
  untagged: string;
  accessPort: string;
  trunkPort: string;
  osiModel: string;
  tcpipModel: string;
  layer7Application: string;
  layer6Presentation: string;
  layer5Session: string;
  layer1Physical: string;
  tcpipApplication: string;
  tcpipTransport: string;
  tcpipInternet: string;
  tcpipNetworkAccess: string;
  notPresentOrTransparent: string;
  passThroughEncapsulation: string;
  noneUnencrypted: string;
  noPayloadDissection: string;
  tabTables: string;
  macTable: string;
  routingTable: string;
  arpCache: string;
  noTablesAvailable: string;
  downloadPcap: string;
  activeLpmTooltip: string;
  filterPlaceholder: string;
}

export const translations: Record<SupportedLanguage, TranslationDictionary> = {
  en: {
    downloadPkt: 'Download .PKT',
    reset: 'Reset',
    startSimulation: 'Start Simulation',
    nextStep: 'Next Step',
    stepReadyBanner: 'Simulation Ready. Click "Start Simulation" to step through network packet events.',
    stepPrefix: 'Step',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    speedLabel: 'Speed',
    delivered: 'DELIVERED',
    dropped: 'DROPPED',
    cliInspector: 'Device CLI Inspector',
    emptyInspectorPrompt: 'Select any network device node on the topology to view live running configurations, interface states, and console logs.',
    syslogBuffer: 'Console Syslog Buffer',
    validationErrorTitle: 'Network Lab Scenario Validation Error',
    validationErrorDesc: 'The provided lab scenario JSON fails topology schema or referential integrity constraints:',
    tabCli: 'CLI / Running-Config',
    tabPdu: 'PDU Header Inspector',
    pduInspector: 'Wireshark-Style PDU Inspector',
    noActivePacket: 'No active packet in transit. Advance simulation to inspect packet headers.',
    framePhysical: 'Frame (Physical Layer)',
    layer2Ethernet: 'Layer 2 (Ethernet II)',
    layer3Network: 'Layer 3 (IPv4 / ARP)',
    layer4Transport: 'Layer 4 (Transport / Payload)',
    securityViolation: 'SECURITY VIOLATION',
    notes: 'Packet Dissector Notes',
    tabConfig: 'Running-Config',
    tabOperational: 'Operational State (CLI)',
    tabSyslog: 'Syslog Console',
    noCommands: 'No operational state commands available.',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    resetZoom: 'Reset Zoom (100%)',
    vlanLegend: 'VLANs',
    vlanOverview: 'All VLANs',
    vlanBroadcastDomain: 'VLAN Broadcast Domains',
    tagged8021q: '802.1Q Tagged',
    untagged: 'Untagged',
    accessPort: 'Access Port',
    trunkPort: '802.1Q Trunk',
    osiModel: 'OSI Model (7 Layers)',
    tcpipModel: 'TCP/IP Model (4 Layers)',
    layer7Application: 'Layer 7: Application',
    layer6Presentation: 'Layer 6: Presentation',
    layer5Session: 'Layer 5: Session',
    layer1Physical: 'Layer 1: Physical',
    tcpipApplication: 'Application Layer',
    tcpipTransport: 'Transport Layer',
    tcpipInternet: 'Internet Layer',
    tcpipNetworkAccess: 'Network Access Layer',
    notPresentOrTransparent: 'Not Present / Transparent',
    passThroughEncapsulation: 'Pass-through / End-to-End Encapsulation',
    noneUnencrypted: 'None / Unencrypted',
    noPayloadDissection: 'No payload dissection',
    tabTables: 'Tables',
    macTable: 'MAC Address Table',
    routingTable: 'IPv4 Routing (FIB)',
    arpCache: 'ARP Cache',
    noTablesAvailable: 'No active hardware forwarding tables available',
    downloadPcap: 'Download Capture (.pcap)',
    activeLpmTooltip: 'Active Routing Decision: Longest Prefix Match',
    filterPlaceholder: 'Filter table entries...'
  },
  de: {
    downloadPkt: '.PKT Herunterladen',
    reset: 'Zurücksetzen',
    startSimulation: 'Simulation starten',
    nextStep: 'Nächster Schritt',
    stepReadyBanner: 'Simulation bereit. Klicken Sie auf „Simulation starten“, um Pakete schrittweise zu simulieren.',
    stepPrefix: 'Schritt',
    fullscreen: 'Vollbild',
    exitFullscreen: 'Vollbild beenden',
    speedLabel: 'Geschwindigkeit',
    delivered: 'ZUGESTELLT',
    dropped: 'VERWORFEN',
    cliInspector: 'Geräte-CLI-Inspektor',
    emptyInspectorPrompt: 'Wählen Sie ein Netzwerkgerät in der Topologie aus, um Konfigurationen, Schnittstellenstatus und Konsolenprotokolle einzusehen.',
    syslogBuffer: 'Konsolen-Syslog-Puffer',
    validationErrorTitle: 'Validierungsfehler im Netzwerklabor-Szenario',
    validationErrorDesc: 'Das übergebene JSON verletzt das Topologie-Schema oder referenzielle Integritätsprüfungen:',
    tabCli: 'CLI / Konfiguration',
    tabPdu: 'PDU-Header-Inspektor',
    pduInspector: 'Wireshark-PDU-Inspektor',
    noActivePacket: 'Kein aktives Paket in Übertragung. Starten Sie die Simulation zur Header-Inspektion.',
    framePhysical: 'Frame (Bitübertragungsschicht)',
    layer2Ethernet: 'Layer 2 (Ethernet II)',
    layer3Network: 'Layer 3 (IPv4 / ARP)',
    layer4Transport: 'Layer 4 (Transport / Nutzdaten)',
    securityViolation: 'SICHERHEITSVERLETZUNG',
    notes: 'Paket-Dissektor-Hinweise',
    tabConfig: 'Running-Config',
    tabOperational: 'Betriebsstatus (CLI)',
    tabSyslog: 'Syslog-Konsole',
    noCommands: 'Keine Befehle für dieses Gerät verfügbar.',
    zoomIn: 'Vergrößern',
    zoomOut: 'Verkleinern',
    resetZoom: 'Zoom zurücksetzen (100%)',
    vlanLegend: 'VLANs',
    vlanOverview: 'Alle VLANs',
    vlanBroadcastDomain: 'VLAN-Broadcast-Domänen',
    tagged8021q: '802.1Q Getaggt',
    untagged: 'Ungetaggt',
    accessPort: 'Access-Port',
    trunkPort: '802.1Q-Trunk',
    osiModel: 'OSI-Modell (7 Schichten)',
    tcpipModel: 'TCP/IP-Modell (4 Schichten)',
    layer7Application: 'Layer 7: Anwendung (Application)',
    layer6Presentation: 'Layer 6: Darstellung (Presentation)',
    layer5Session: 'Layer 5: Sitzung (Session)',
    layer1Physical: 'Layer 1: Bitübertragung (Physical)',
    tcpipApplication: 'Anwendungsschicht (Application)',
    tcpipTransport: 'Transportschicht (Transport)',
    tcpipInternet: 'Internetschicht (Internet)',
    tcpipNetworkAccess: 'Netzzugangsschicht (Network Access)',
    notPresentOrTransparent: 'Nicht vorhanden / Transparent',
    passThroughEncapsulation: 'Durchleitung / End-to-End-Kapselung',
    noneUnencrypted: 'Keine / Unverschlüsselt',
    noPayloadDissection: 'Keine Nutzdaten-Dissektion',
    tabTables: 'Tabellen',
    macTable: 'MAC-Adresstabelle',
    routingTable: 'IPv4 Routing (FIB)',
    arpCache: 'ARP-Cache',
    noTablesAvailable: 'Keine aktiven Hardware-Weiterleitungstabellen verfügbar',
    downloadPcap: 'Capture herunterladen (.pcap)',
    activeLpmTooltip: 'Aktive Routing-Entscheidung: Longest Prefix Match',
    filterPlaceholder: 'Tabelleneinträge filtern...'
  }
};
