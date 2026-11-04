import React, { useState } from 'react';
import {
  PduDetails,
  SimulationStep,
  NetworkLink,
  NetworkDevice,
  ReferenceModelType
} from '../types';
import { SupportedLanguage, translations } from '../i18n/translations';
import { resolveStepPdu, isSecurityViolated } from '../utils/pduSynthesizer';
import { exportScenarioPcap } from '../utils/pcapExporter';
import {
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  FileText,
  Info,
  Globe,
  Zap,
  Download
} from 'lucide-react';

export interface PduInspectorProps {
  pdu?: PduDetails;
  activeStep?: SimulationStep;
  link?: NetworkLink;
  devices?: NetworkDevice[];
  links?: NetworkLink[];
  language?: SupportedLanguage;
  className?: string;
  initialModel?: ReferenceModelType;
  onModelChange?: (model: ReferenceModelType) => void;
  steps?: SimulationStep[];
  scenarioId?: string;
  onDownloadPcap?: () => void;
}

export const PduInspector: React.FC<PduInspectorProps> = ({
  pdu: explicitPdu,
  activeStep,
  link: explicitLink,
  devices = [],
  links = [],
  language = 'en',
  className = '',
  initialModel = 'osi',
  onModelChange,
  steps = [],
  scenarioId = 'network-lab',
  onDownloadPcap
}) => {
  const t = translations[language] || translations.en;
  const [selectedModel, setSelectedModel] = useState<ReferenceModelType>(initialModel);

  const handleDownloadPcap = () => {
    if (onDownloadPcap) {
      onDownloadPcap();
      return;
    }
    const stepsToExport =
      steps && steps.length > 0 ? steps : (activeStep ? [activeStep] : []);
    exportScenarioPcap(scenarioId || 'trace', stepsToExport, devices, links);
  };

  const handleModelChange = (model: ReferenceModelType) => {
    setSelectedModel(model);
    onModelChange?.(model);
  };

  // Resolve active PDU details
  const pdu = explicitPdu || resolveStepPdu(activeStep, devices, links);

  // Find associated link if activeStep is provided
  const activeLink =
    explicitLink ||
    (activeStep
      ? links.find(
          (l) =>
            l.id === activeStep.affectedLinkId ||
            (l.source === activeStep.source && l.target === activeStep.target) ||
            (l.source === activeStep.target && l.target === activeStep.source)
        )
      : undefined);

  // Accordion state - all expanded by default
  const [expandedTiers, setExpandedTiers] = useState<Record<string, boolean>>({
    layer7: true,
    layer6: true,
    layer5: true,
    layer4: true,
    layer3: true,
    layer2: true,
    layer1: true,
    tcpip_app: true,
    tcpip_trans: true,
    tcpip_net: true,
    tcpip_link: true,
    notes: true
  });

  const toggleTier = (tier: string) => {
    setExpandedTiers((prev) => ({
      ...prev,
      [tier]: prev[tier] === undefined ? false : !prev[tier]
    }));
  };

  // Determine whether frame info exists
  const hasFrameInfo = Boolean(activeLink || activeStep || pdu?.layer1);

  // Determine which layers are present
  const hasLayer7 = Boolean(pdu?.layer7 || pdu?.layer4?.payloadSummary);
  const hasLayer6 = Boolean(
    pdu?.layer7?.protocol === 'TLS' ||
    pdu?.layer7?.protocol === 'SSH' ||
    pdu?.layer7?.fields?.['Cipher'] ||
    pdu?.layer7?.fields?.['Encoding']
  );
  const hasLayer5 = Boolean(
    pdu?.layer3?.protocol === 'TCP' ||
    (pdu?.layer4?.flags && pdu.layer4.flags.length > 0)
  );
  const hasLayer4 = Boolean(
    pdu?.layer4 &&
    (pdu.layer4.srcPort !== undefined ||
      pdu.layer4.dstPort !== undefined ||
      pdu.layer4.flags ||
      pdu.layer4.typeOrCode ||
      pdu.layer4.payloadSummary)
  );
  const hasLayer3 = Boolean(
    pdu?.layer3 && (pdu.layer3.srcIp || pdu.layer3.dstIp || pdu.layer3.protocol)
  );
  const hasLayer2 = Boolean(
    pdu?.layer2 && (pdu.layer2.srcMac || pdu.layer2.dstMac || pdu.layer2.etherType)
  );
  const hasLayer1 = Boolean(pdu?.layer1 || hasFrameInfo);
  const hasNotes = Boolean(pdu?.notes);

  // If no frame info and no PDU layers, render clean empty fallback
  if (!pdu && !hasFrameInfo) {
    return (
      <div className={`rnlv-pdu-empty ${className}`} data-testid="pdu-empty-state">
        <Info size={32} style={{ marginBottom: 12, opacity: 0.5 }} />
        <p>{t.noActivePacket || 'No active packet in transit. Advance simulation to inspect packet headers.'}</p>
      </div>
    );
  }

  // Calculate realistic frame length
  const calculateFrameLength = (): number => {
    if (pdu?.layer1?.frameLengthBytes) return pdu.layer1.frameLengthBytes;
    if (pdu?.layer2?.etherType === 'ARP') return 64;
    if (pdu?.layer4?.payloadSummary) return 60 + Math.min(1440, pdu.layer4.payloadSummary.length * 8);
    if (pdu?.layer4) return 128;
    if (pdu?.layer3) return 98;
    return 64;
  };

  const frameLength = calculateFrameLength();
  const srcMacViolated = isSecurityViolated(pdu?.layer2?.srcMac, pdu?.notes, activeStep?.result);

  return (
    <div
      className={`rnlv-pdu-inspector ${className}`}
      data-testid="pdu-inspector"
    >
      {/* Reference Model Switcher */}
      <div
        className="rnlv-pdu-model-switcher"
        data-testid="pdu-model-switcher"
        role="tablist"
        aria-label="Reference Model Switcher"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedModel === 'osi'}
          className={`rnlv-pdu-model-btn ${selectedModel === 'osi' ? 'active' : ''}`}
          onClick={() => handleModelChange('osi')}
          data-testid="pdu-model-osi"
          title={t.osiModel || 'OSI Model (7 Layers)'}
        >
          <Globe size={13} />
          <span>OSI (7-Layer)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={selectedModel === 'tcpip'}
          className={`rnlv-pdu-model-btn ${selectedModel === 'tcpip' ? 'active' : ''}`}
          onClick={() => handleModelChange('tcpip')}
          data-testid="pdu-model-tcpip"
          title={t.tcpipModel || 'TCP/IP Model (4 Layers)'}
        >
          <Zap size={13} />
          <span>TCP/IP (4-Layer)</span>
        </button>

        <button
          type="button"
          className="rnlv-pdu-model-btn rnlv-pcap-download-btn"
          onClick={handleDownloadPcap}
          data-testid="download-pcap-btn"
          title={t.downloadPcap || 'Download Capture (.pcap)'}
        >
          <Download size={13} />
          <span>Download Capture (.pcap)</span>
        </button>
      </div>

      {/* ====================================================================
          MODE A: 7-LAYER OSI REFERENCE MODEL VIEW (Top-Down: L7 -> L1)
          ==================================================================== */}
      {selectedModel === 'osi' && (
        <>
          {/* L7: Application Layer */}
          <section
            className={`rnlv-pdu-tier ${hasLayer7 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-layer7"
            data-layer-state={hasLayer7 ? 'populated' : 'empty'}
          >
            {hasLayer7 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer7')}
                  aria-expanded={expandedTiers.layer7}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer7 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l7">L7</span>
                    <span>
                      {t.layer7Application || 'Layer 7: Application'}
                      {pdu?.layer7?.protocol ? ` (${pdu.layer7.protocol})` : ''}
                    </span>
                  </div>
                  {pdu?.layer7?.protocol && (
                    <span className="rnlv-pdu-protocol-badge">
                      {pdu.layer7.protocol}
                    </span>
                  )}
                </button>

                {expandedTiers.layer7 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer7-body">
                    {pdu?.layer7?.protocol && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Application Protocol:</span>
                        <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto" data-testid="pdu-l7-protocol">
                          {pdu.layer7.protocol}
                        </span>
                      </div>
                    )}
                    {pdu?.layer7?.summary && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Summary:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-l7-summary">
                          {pdu.layer7.summary}
                        </span>
                      </div>
                    )}
                    {pdu?.layer7?.fields &&
                      Object.entries(pdu.layer7.fields).map(([k, v]) => (
                        <div key={k} className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">{k}:</span>
                          <span className="rnlv-pdu-field-val">{String(v)}</span>
                        </div>
                      ))}
                    {pdu?.layer4?.payloadSummary && !pdu?.layer7?.summary && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Payload Summary:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-l7-payload">
                          {pdu.layer4.payloadSummary}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer7')}
                  aria-expanded={expandedTiers.layer7}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer7 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l7">L7</span>
                    <span>{t.layer7Application || 'Layer 7: Application'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.noPayloadDissection || 'No payload dissection'}
                  </span>
                </button>

                {expandedTiers.layer7 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer7-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Dissection Status:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.noPayloadDissection || 'No payload dissection'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* L6: Presentation Layer */}
          <section
            className={`rnlv-pdu-tier ${hasLayer6 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-layer6"
            data-layer-state={hasLayer6 ? 'populated' : 'empty'}
          >
            {hasLayer6 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer6')}
                  aria-expanded={expandedTiers.layer6}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer6 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l6">L6</span>
                    <span>{t.layer6Presentation || 'Layer 6: Presentation'} (TLS / Crypto)</span>
                  </div>
                  <span className="rnlv-pdu-protocol-badge">TLS 1.3</span>
                </button>

                {expandedTiers.layer6 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer6-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Presentation Encoding:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto">
                        TLS 1.3 / Encrypted Handshake
                      </span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer6')}
                  aria-expanded={expandedTiers.layer6}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer6 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l6">L6</span>
                    <span>{t.layer6Presentation || 'Layer 6: Presentation'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {hasLayer7 ? 'ASCII / JSON Payload' : (t.noneUnencrypted || 'None / Unencrypted')}
                  </span>
                </button>

                {expandedTiers.layer6 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer6-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Presentation Encoding:</span>
                      <span className="rnlv-pdu-field-val">
                        {hasLayer7 ? 'ASCII / JSON Payload' : (t.noneUnencrypted || 'None / Unencrypted')}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Encryption Status:</span>
                      <span className="rnlv-pdu-field-val">Unencrypted / Cleartext</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* L5: Session Layer */}
          <section
            className={`rnlv-pdu-tier ${hasLayer5 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-layer5"
            data-layer-state={hasLayer5 ? 'populated' : 'empty'}
          >
            {hasLayer5 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer5')}
                  aria-expanded={expandedTiers.layer5}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer5 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l5">L5</span>
                    <span>{t.layer5Session || 'Layer 5: Session'} (TCP Established)</span>
                  </div>
                  <span className="rnlv-pdu-protocol-badge">SESSION</span>
                </button>

                {expandedTiers.layer5 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer5-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Session Context:</span>
                      <span className="rnlv-pdu-field-val">
                        TCP Connection-Oriented Stream (Established)
                      </span>
                    </div>
                    {pdu?.layer4?.flags && pdu.layer4.flags.length > 0 && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Session State Flags:</span>
                        <span className="rnlv-pdu-field-val">
                          [{pdu.layer4.flags.join(', ')}]
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer5')}
                  aria-expanded={expandedTiers.layer5}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer5 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l5">L5</span>
                    <span>{t.layer5Session || 'Layer 5: Session'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.passThroughEncapsulation || 'Pass-through / End-to-End Encapsulation'}
                  </span>
                </button>

                {expandedTiers.layer5 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer5-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Session State:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.passThroughEncapsulation || 'Pass-through / End-to-End Encapsulation'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* L4: Transport Layer */}
          <section
            className={`rnlv-pdu-tier ${hasLayer4 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-layer4"
            data-layer-state={hasLayer4 ? 'populated' : 'empty'}
          >
            {hasLayer4 && pdu?.layer4 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer4')}
                  aria-expanded={expandedTiers.layer4}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer4 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l4">L4</span>
                    <span>
                      {pdu.layer4.srcPort !== undefined && pdu.layer4.dstPort !== undefined
                        ? `Layer 4: Transport, Src Port: ${pdu.layer4.srcPort}, Dst Port: ${pdu.layer4.dstPort}`
                        : pdu.layer4.typeOrCode
                        ? `Layer 4: Transport (${pdu.layer4.typeOrCode})`
                        : (t.layer4Transport || 'Layer 4: Transport')}
                    </span>
                  </div>
                  {pdu.layer3?.protocol && (
                    <span className="rnlv-pdu-protocol-badge">
                      {pdu.layer3.protocol}
                    </span>
                  )}
                </button>

                {expandedTiers.layer4 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer4-body">
                    {pdu.layer4.srcPort !== undefined && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Source Port:</span>
                        <span className="rnlv-pdu-field-val rnlv-pdu-port-highlight" data-testid="pdu-src-port">
                          {pdu.layer4.srcPort}
                        </span>
                      </div>
                    )}
                    {pdu.layer4.dstPort !== undefined && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Destination Port:</span>
                        <span className="rnlv-pdu-field-val rnlv-pdu-port-highlight" data-testid="pdu-dst-port">
                          {pdu.layer4.dstPort}
                        </span>
                      </div>
                    )}
                    {pdu.layer4.flags && pdu.layer4.flags.length > 0 && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">TCP Control Flags:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-flags" style={{ display: 'flex', gap: 4 }}>
                          {pdu.layer4.flags.map((flag) => (
                            <span key={flag} className="rnlv-pdu-flag-pill">
                              [{flag}]
                            </span>
                          ))}
                        </span>
                      </div>
                    )}
                    {pdu.layer4.typeOrCode && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">ICMP Type / Code:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-type-code">
                          {pdu.layer4.typeOrCode}
                        </span>
                      </div>
                    )}
                    {pdu.layer4.payloadSummary && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Payload Summary:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-payload-summary">
                          {pdu.layer4.payloadSummary}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer4')}
                  aria-expanded={expandedTiers.layer4}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer4 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l4">L4</span>
                    <span>{t.layer4Transport || 'Layer 4: Transport'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.notPresentOrTransparent || 'Not Present / Transparent'}
                  </span>
                </button>

                {expandedTiers.layer4 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer4-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Transport State:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.notPresentOrTransparent || 'Not Present / Transparent'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* L3: Network Layer */}
          <section
            className={`rnlv-pdu-tier ${hasLayer3 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-layer3"
            data-layer-state={hasLayer3 ? 'populated' : 'empty'}
          >
            {hasLayer3 && pdu?.layer3 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer3')}
                  aria-expanded={expandedTiers.layer3}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer3 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l3">L3</span>
                    <span>
                      {pdu.layer3.protocol === 'ARP'
                        ? 'Layer 3: Network (Address Resolution Protocol, ARP)'
                        : `Layer 3: Network (IPv4, Src: ${pdu.layer3.srcIp}, Dst: ${pdu.layer3.dstIp})`}
                    </span>
                  </div>
                  <span className="rnlv-pdu-protocol-badge">
                    {pdu.layer3.protocol}
                  </span>
                </button>

                {expandedTiers.layer3 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer3-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Source IP Address:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-ip-highlight" data-testid="pdu-src-ip">
                        {pdu.layer3.srcIp}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Destination IP Address:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-ip-highlight" data-testid="pdu-dst-ip">
                        {pdu.layer3.dstIp}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Protocol:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto" data-testid="pdu-protocol">
                        {pdu.layer3.protocol}
                      </span>
                    </div>
                    {pdu.layer3.ttl !== undefined && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Time to Live (TTL):</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-ttl">
                          {pdu.layer3.ttl}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer3')}
                  aria-expanded={expandedTiers.layer3}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer3 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l3">L3</span>
                    <span>{t.layer3Network || 'Layer 3: Network'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.notPresentOrTransparent || 'Not Present / Transparent'}
                  </span>
                </button>

                {expandedTiers.layer3 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer3-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Network Layer State:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.notPresentOrTransparent || 'Not Present / Transparent'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* L2: Data Link Layer */}
          <section
            className={`rnlv-pdu-tier ${hasLayer2 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-layer2"
            data-layer-state={hasLayer2 ? 'populated' : 'empty'}
          >
            {hasLayer2 && pdu?.layer2 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer2')}
                  aria-expanded={expandedTiers.layer2}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer2 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l2">L2</span>
                    <span>
                      Layer 2: Data Link (Ethernet II, Src: {pdu.layer2.srcMac}, Dst: {pdu.layer2.dstMac})
                    </span>
                  </div>
                  {srcMacViolated && (
                    <span
                      className="rnlv-security-violation-badge"
                      data-testid="security-violation-badge"
                    >
                      <ShieldAlert size={12} />
                      <span>ROGUE MAC</span>
                    </span>
                  )}
                </button>

                {expandedTiers.layer2 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer2-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Destination MAC:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-mac-highlight" data-testid="pdu-dst-mac">
                        {pdu.layer2.dstMac}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Source MAC:</span>
                      <span className="rnlv-pdu-field-val" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="rnlv-pdu-mac-highlight" data-testid="pdu-src-mac">
                          {pdu.layer2.srcMac}
                        </span>
                        {srcMacViolated && (
                          <span
                            className="rnlv-security-violation-badge"
                            data-testid="security-violation-badge-field"
                          >
                            <ShieldAlert size={11} />
                            <span>SECURITY VIOLATION</span>
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">EtherType:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto" data-testid="pdu-ethertype">
                        {pdu.layer2.etherType === 'IPv4'
                          ? '0x0800 (IPv4)'
                          : pdu.layer2.etherType === 'ARP'
                          ? '0x0806 (ARP)'
                          : pdu.layer2.etherType === '802.1Q'
                          ? '0x8100 (802.1Q VLAN)'
                          : pdu.layer2.etherType === 'EAPOL'
                          ? '0x888E (802.1X EAPOL)'
                          : pdu.layer2.etherType}
                      </span>
                    </div>
                    {pdu.layer2.vlanId !== undefined && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">802.1Q VLAN Tag:</span>
                        <span className="rnlv-pdu-field-val rnlv-pdu-vlan-tag" data-testid="pdu-vlan-id">
                          VLAN ID: {pdu.layer2.vlanId}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer2')}
                  aria-expanded={expandedTiers.layer2}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer2 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l2">L2</span>
                    <span>{t.layer2Ethernet || 'Layer 2: Data Link'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.notPresentOrTransparent || 'Not Present / Transparent'}
                  </span>
                </button>

                {expandedTiers.layer2 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer2-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Data Link State:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.notPresentOrTransparent || 'Not Present / Transparent'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* L1: Physical Layer */}
          <section
            className={`rnlv-pdu-tier ${hasLayer1 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-layer1"
            data-layer-state={hasLayer1 ? 'populated' : 'empty'}
          >
            {hasLayer1 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer1')}
                  aria-expanded={expandedTiers.layer1}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer1 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l1">L1</span>
                    <span>
                      Layer 1: Physical (Frame {activeStep ? activeStep.step : 1}: {frameLength} bytes on wire)
                    </span>
                  </div>
                  {activeStep && (
                    <span
                      className={`rnlv-pdu-verdict-badge ${activeStep.result}`}
                      data-testid="pdu-frame-verdict"
                    >
                      {activeStep.result === 'delivered' ? (t.delivered || 'DELIVERED') : (t.dropped || 'DROPPED')}
                    </span>
                  )}
                </button>

                {expandedTiers.layer1 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-frame-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Interface / Path:</span>
                      <span className="rnlv-pdu-field-val">
                        {pdu?.layer1?.interfacePath ||
                          `${activeLink?.sourcePort || activeStep?.source || 'eth0'} ➔ ${activeLink?.targetPort || activeStep?.target || 'eth1'}`}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Physical Standard:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto">
                        {pdu?.layer1?.physicalStandard ||
                          activeLink?.standard ||
                          (activeLink?.cableType ? activeLink.cableType.toUpperCase() : '100BASE-TX (FastEthernet)')}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Frame Length:</span>
                      <span className="rnlv-pdu-field-val">
                        {frameLength} bytes ({frameLength * 8} bits)
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Encapsulation Type:</span>
                      <span className="rnlv-pdu-field-val">
                        {pdu?.layer1?.encapsulationType ||
                          (pdu?.layer2?.vlanId !== undefined ? 'Ethernet II (IEEE 802.1Q tagged)' : 'Ethernet II')}
                      </span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('layer1')}
                  aria-expanded={expandedTiers.layer1}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.layer1 ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge l1">L1</span>
                    <span>{t.layer1Physical || 'Layer 1: Physical'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.notPresentOrTransparent || 'Not Present / Transparent'}
                  </span>
                </button>

                {expandedTiers.layer1 && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-layer1-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Physical State:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.notPresentOrTransparent || 'Not Present / Transparent'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      {/* ====================================================================
          MODE B: 4-LAYER TCP/IP REFERENCE MODEL VIEW (Top-Down)
          ==================================================================== */}
      {selectedModel === 'tcpip' && (
        <>
          {/* 1. Application Layer (Consolidates OSI L7, L6, L5) */}
          <section
            className={`rnlv-pdu-tier ${hasLayer7 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-tcpip-application"
            data-layer-state={hasLayer7 ? 'populated' : 'empty'}
          >
            {hasLayer7 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('tcpip_app')}
                  aria-expanded={expandedTiers.tcpip_app}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.tcpip_app ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge app">App</span>
                    <span>
                      {t.tcpipApplication || 'Application Layer'}
                      {pdu?.layer7?.protocol ? ` (${pdu.layer7.protocol})` : ''}
                    </span>
                  </div>
                  {pdu?.layer7?.protocol && (
                    <span className="rnlv-pdu-protocol-badge">
                      {pdu.layer7.protocol}
                    </span>
                  )}
                </button>

                {expandedTiers.tcpip_app && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-tcpip-application-body">
                    {pdu?.layer7?.protocol && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Application Protocol:</span>
                        <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto" data-testid="pdu-l7-protocol">
                          {pdu.layer7.protocol}
                        </span>
                      </div>
                    )}
                    {pdu?.layer7?.summary && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Summary:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-l7-summary">
                          {pdu.layer7.summary}
                        </span>
                      </div>
                    )}
                    {pdu?.layer7?.fields &&
                      Object.entries(pdu.layer7.fields).map(([k, v]) => (
                        <div key={k} className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">{k}:</span>
                          <span className="rnlv-pdu-field-val">{String(v)}</span>
                        </div>
                      ))}
                    {pdu?.layer4?.payloadSummary && !pdu?.layer7?.summary && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Payload Summary:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-payload-summary">
                          {pdu.layer4.payloadSummary}
                        </span>
                      </div>
                    )}
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Session / Stream Context:</span>
                      <span className="rnlv-pdu-field-val">
                        {pdu?.layer3?.protocol === 'TCP'
                          ? 'TCP End-to-End Stream'
                          : pdu?.layer3?.protocol === 'UDP'
                          ? 'UDP Datagram Flow'
                          : 'Direct Network Payload'}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Presentation Encoding:</span>
                      <span className="rnlv-pdu-field-val">
                        {pdu?.layer7?.protocol === 'TLS'
                          ? 'TLS 1.3 Encrypted'
                          : 'ASCII / Plaintext'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('tcpip_app')}
                  aria-expanded={expandedTiers.tcpip_app}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.tcpip_app ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge app">App</span>
                    <span>{t.tcpipApplication || 'Application Layer'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.noPayloadDissection || 'No payload dissection / Pass-through'}
                  </span>
                </button>

                {expandedTiers.tcpip_app && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-tcpip-application-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Dissection Status:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.noPayloadDissection || 'No payload dissection / Pass-through'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* 2. Transport Layer (Maps to OSI L4) */}
          <section
            className={`rnlv-pdu-tier ${hasLayer4 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-tcpip-transport"
            data-layer-state={hasLayer4 ? 'populated' : 'empty'}
          >
            {hasLayer4 && pdu?.layer4 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('tcpip_trans')}
                  aria-expanded={expandedTiers.tcpip_trans}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.tcpip_trans ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge transport">Transport</span>
                    <span>
                      {pdu.layer4.srcPort !== undefined && pdu.layer4.dstPort !== undefined
                        ? `Transport Layer, Src Port: ${pdu.layer4.srcPort}, Dst Port: ${pdu.layer4.dstPort}`
                        : pdu.layer4.typeOrCode
                        ? pdu.layer4.typeOrCode
                        : (t.tcpipTransport || 'Transport Layer')}
                    </span>
                  </div>
                  {pdu.layer3?.protocol && (
                    <span className="rnlv-pdu-protocol-badge">
                      {pdu.layer3.protocol}
                    </span>
                  )}
                </button>

                {expandedTiers.tcpip_trans && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-tcpip-transport-body">
                    {pdu.layer4.srcPort !== undefined && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Source Port:</span>
                        <span className="rnlv-pdu-field-val rnlv-pdu-port-highlight" data-testid="pdu-src-port">
                          {pdu.layer4.srcPort}
                        </span>
                      </div>
                    )}
                    {pdu.layer4.dstPort !== undefined && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Destination Port:</span>
                        <span className="rnlv-pdu-field-val rnlv-pdu-port-highlight" data-testid="pdu-dst-port">
                          {pdu.layer4.dstPort}
                        </span>
                      </div>
                    )}
                    {pdu.layer4.flags && pdu.layer4.flags.length > 0 && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">TCP Control Flags:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-flags" style={{ display: 'flex', gap: 4 }}>
                          {pdu.layer4.flags.map((flag) => (
                            <span key={flag} className="rnlv-pdu-flag-pill">
                              [{flag}]
                            </span>
                          ))}
                        </span>
                      </div>
                    )}
                    {pdu.layer4.typeOrCode && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">ICMP Type / Code:</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-type-code">
                          {pdu.layer4.typeOrCode}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('tcpip_trans')}
                  aria-expanded={expandedTiers.tcpip_trans}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.tcpip_trans ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge transport">Transport</span>
                    <span>{t.tcpipTransport || 'Transport Layer'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.notPresentOrTransparent || 'Not Present / Transparent'}
                  </span>
                </button>

                {expandedTiers.tcpip_trans && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-tcpip-transport-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Transport State:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.notPresentOrTransparent || 'Not Present / Transparent'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* 3. Internet Layer (Maps to OSI L3) */}
          <section
            className={`rnlv-pdu-tier ${hasLayer3 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-tcpip-internet"
            data-layer-state={hasLayer3 ? 'populated' : 'empty'}
          >
            {hasLayer3 && pdu?.layer3 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('tcpip_net')}
                  aria-expanded={expandedTiers.tcpip_net}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.tcpip_net ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge internet">Internet</span>
                    <span>
                      {pdu.layer3.protocol === 'ARP'
                        ? 'Internet Layer (Address Resolution Protocol, ARP)'
                        : `Internet Layer (IP, Src: ${pdu.layer3.srcIp}, Dst: ${pdu.layer3.dstIp})`}
                    </span>
                  </div>
                  <span className="rnlv-pdu-protocol-badge">
                    {pdu.layer3.protocol}
                  </span>
                </button>

                {expandedTiers.tcpip_net && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-tcpip-internet-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Source IP Address:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-ip-highlight" data-testid="pdu-src-ip">
                        {pdu.layer3.srcIp}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Destination IP Address:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-ip-highlight" data-testid="pdu-dst-ip">
                        {pdu.layer3.dstIp}
                      </span>
                    </div>
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Protocol:</span>
                      <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto" data-testid="pdu-protocol">
                        {pdu.layer3.protocol}
                      </span>
                    </div>
                    {pdu.layer3.ttl !== undefined && (
                      <div className="rnlv-pdu-field-row">
                        <span className="rnlv-pdu-field-key">Time to Live (TTL):</span>
                        <span className="rnlv-pdu-field-val" data-testid="pdu-ttl">
                          {pdu.layer3.ttl}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('tcpip_net')}
                  aria-expanded={expandedTiers.tcpip_net}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.tcpip_net ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge internet">Internet</span>
                    <span>{t.tcpipInternet || 'Internet Layer'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.notPresentOrTransparent || 'Not Present / Transparent'}
                  </span>
                </button>

                {expandedTiers.tcpip_net && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-tcpip-internet-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Network Layer State:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.notPresentOrTransparent || 'Not Present / Transparent'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* 4. Network Access Layer (Consolidates OSI L2 and L1) */}
          <section
            className={`rnlv-pdu-tier ${hasLayer2 || hasLayer1 ? 'populated' : 'rnlv-pdu-tier-empty'}`}
            data-testid="pdu-tier-tcpip-network-access"
            data-layer-state={hasLayer2 || hasLayer1 ? 'populated' : 'empty'}
          >
            {hasLayer2 || hasLayer1 ? (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('tcpip_link')}
                  aria-expanded={expandedTiers.tcpip_link}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.tcpip_link ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge link">Link</span>
                    <span>
                      {t.tcpipNetworkAccess || 'Network Access Layer'}
                      {pdu?.layer2 ? ` (Src: ${pdu.layer2.srcMac}, Dst: ${pdu.layer2.dstMac})` : ''}
                    </span>
                  </div>
                  {srcMacViolated && (
                    <span
                      className="rnlv-security-violation-badge"
                      data-testid="security-violation-badge"
                    >
                      <ShieldAlert size={12} />
                      <span>ROGUE MAC</span>
                    </span>
                  )}
                </button>

                {expandedTiers.tcpip_link && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-tcpip-link-body">
                    {/* Data Link Segment */}
                    {pdu?.layer2 && (
                      <>
                        <div className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">Destination MAC:</span>
                          <span className="rnlv-pdu-field-val rnlv-pdu-mac-highlight" data-testid="pdu-dst-mac">
                            {pdu.layer2.dstMac}
                          </span>
                        </div>
                        <div className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">Source MAC:</span>
                          <span className="rnlv-pdu-field-val" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className="rnlv-pdu-mac-highlight" data-testid="pdu-src-mac">
                              {pdu.layer2.srcMac}
                            </span>
                            {srcMacViolated && (
                              <span
                                className="rnlv-security-violation-badge"
                                data-testid="security-violation-badge-field"
                              >
                                <ShieldAlert size={11} />
                                <span>SECURITY VIOLATION</span>
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">EtherType:</span>
                          <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto" data-testid="pdu-ethertype">
                            {pdu.layer2.etherType === 'IPv4'
                              ? '0x0800 (IPv4)'
                              : pdu.layer2.etherType === 'ARP'
                              ? '0x0806 (ARP)'
                              : pdu.layer2.etherType === '802.1Q'
                              ? '0x8100 (802.1Q VLAN)'
                              : pdu.layer2.etherType === 'EAPOL'
                              ? '0x888E (802.1X EAPOL)'
                              : pdu.layer2.etherType}
                          </span>
                        </div>
                        {pdu.layer2.vlanId !== undefined && (
                          <div className="rnlv-pdu-field-row">
                            <span className="rnlv-pdu-field-key">802.1Q VLAN Tag:</span>
                            <span className="rnlv-pdu-field-val rnlv-pdu-vlan-tag" data-testid="pdu-vlan-id">
                              VLAN ID: {pdu.layer2.vlanId}
                            </span>
                          </div>
                        )}
                      </>
                    )}

                    {/* Physical Segment */}
                    {hasLayer1 && (
                      <>
                        <div className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">Interface / Path:</span>
                          <span className="rnlv-pdu-field-val">
                            {pdu?.layer1?.interfacePath ||
                              `${activeLink?.sourcePort || activeStep?.source || 'eth0'} ➔ ${activeLink?.targetPort || activeStep?.target || 'eth1'}`}
                          </span>
                        </div>
                        <div className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">Physical Standard:</span>
                          <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto">
                            {pdu?.layer1?.physicalStandard ||
                              activeLink?.standard ||
                              (activeLink?.cableType ? activeLink.cableType.toUpperCase() : '100BASE-TX (FastEthernet)')}
                          </span>
                        </div>
                        <div className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">Frame Length:</span>
                          <span className="rnlv-pdu-field-val">
                            {frameLength} bytes ({frameLength * 8} bits)
                          </span>
                        </div>
                        <div className="rnlv-pdu-field-row">
                          <span className="rnlv-pdu-field-key">Encapsulation Type:</span>
                          <span className="rnlv-pdu-field-val">
                            {pdu?.layer1?.encapsulationType ||
                              (pdu?.layer2?.vlanId !== undefined ? 'Ethernet II (IEEE 802.1Q tagged)' : 'Ethernet II')}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="rnlv-pdu-tier-header"
                  onClick={() => toggleTier('tcpip_link')}
                  aria-expanded={expandedTiers.tcpip_link}
                >
                  <div className="rnlv-pdu-tier-title">
                    {expandedTiers.tcpip_link ? (
                      <ChevronDown size={14} className="rnlv-pdu-chevron" />
                    ) : (
                      <ChevronRight size={14} className="rnlv-pdu-chevron" />
                    )}
                    <span className="rnlv-pdu-layer-badge link">Link</span>
                    <span>{t.tcpipNetworkAccess || 'Network Access Layer'}</span>
                  </div>
                  <span className="rnlv-pdu-empty-placeholder">
                    {t.notPresentOrTransparent || 'Not Present / Transparent'}
                  </span>
                </button>

                {expandedTiers.tcpip_link && (
                  <div className="rnlv-pdu-tier-body" data-testid="pdu-tcpip-link-empty-body">
                    <div className="rnlv-pdu-field-row">
                      <span className="rnlv-pdu-field-key">Network Access State:</span>
                      <span className="rnlv-pdu-field-val">
                        {t.notPresentOrTransparent || 'Not Present / Transparent'}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      {/* Dissector Notes / Security Verdict Tier (Shared across both models) */}
      {hasNotes && pdu?.notes && (
        <section
          className="rnlv-pdu-tier rnlv-pdu-tier-notes"
          data-testid="pdu-tier-notes"
        >
          <button
            type="button"
            className="rnlv-pdu-tier-header"
            onClick={() => toggleTier('notes')}
            aria-expanded={expandedTiers.notes}
          >
            <div className="rnlv-pdu-tier-title">
              {expandedTiers.notes ? (
                <ChevronDown size={14} className="rnlv-pdu-chevron" />
              ) : (
                <ChevronRight size={14} className="rnlv-pdu-chevron" />
              )}
              <FileText size={14} className="rnlv-pdu-tier-icon" />
              <span>{t.notes || 'Packet Notes / Dissector Warnings'}</span>
            </div>
          </button>

          {expandedTiers.notes && (
            <div className="rnlv-pdu-tier-body">
              <div
                className={`rnlv-pdu-notes-card ${srcMacViolated ? 'violation' : ''}`}
                data-testid="pdu-notes"
              >
                {srcMacViolated && <ShieldAlert size={16} color="#ef4444" style={{ flexShrink: 0 }} />}
                <span>{pdu.notes}</span>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
