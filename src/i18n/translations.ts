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
    validationErrorDesc: 'The provided lab scenario JSON fails topology schema or referential integrity constraints:'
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
    validationErrorDesc: 'Das übergebene JSON verletzt das Topologie-Schema oder referenzielle Integritätsprüfungen:'
  }
};
