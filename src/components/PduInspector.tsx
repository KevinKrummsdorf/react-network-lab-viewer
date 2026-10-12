import React, { useState } from 'react';
import { PduDetails, SimulationStep, NetworkLink, NetworkDevice } from '../types';
import { SupportedLanguage, translations } from '../i18n/translations';
import { resolveStepPdu, isSecurityViolated } from '../utils/pduSynthesizer';
import {
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  Layers,
  Network,
  Cpu,
  Radio,
  FileText,
  Info
} from 'lucide-react';

export interface PduInspectorProps {
  pdu?: PduDetails;
  activeStep?: SimulationStep;
  link?: NetworkLink;
  devices?: NetworkDevice[];
  links?: NetworkLink[];
  language?: SupportedLanguage;
  className?: string;
}

export const PduInspector: React.FC<PduInspectorProps> = ({
  pdu: explicitPdu,
  activeStep,
  link: explicitLink,
  devices = [],
  links = [],
  language = 'en',
  className = ''
}) => {
  const t = translations[language] || translations.en;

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
    frame: true,
    layer2: true,
    layer3: true,
    layer4: true,
    notes: true
  });

  const toggleTier = (tier: string) => {
    setExpandedTiers((prev) => ({
      ...prev,
      [tier]: !prev[tier]
    }));
  };

  // Determine whether frame info exists
  const hasFrameInfo = Boolean(activeLink || activeStep);

  // Determine which layers are present
  const hasLayer2 = Boolean(pdu?.layer2);
  const hasLayer3 = Boolean(pdu?.layer3);
  const hasLayer4 = Boolean(pdu?.layer4);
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
      {/* 1. Physical / Frame Tier */}
      {hasFrameInfo && (
        <section
          className="rnlv-pdu-tier"
          data-testid="pdu-tier-frame"
        >
          <button
            type="button"
            className="rnlv-pdu-tier-header"
            onClick={() => toggleTier('frame')}
            aria-expanded={expandedTiers.frame}
          >
            <div className="rnlv-pdu-tier-title">
              {expandedTiers.frame ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Radio size={14} className="rnlv-pdu-tier-icon" />
              <span>
                Frame {activeStep ? activeStep.step : 1}: {frameLength} bytes on wire ({frameLength * 8} bits)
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

          {expandedTiers.frame && (
            <div className="rnlv-pdu-tier-body" data-testid="pdu-frame-body">
              <div className="rnlv-pdu-field-row">
                <span className="rnlv-pdu-field-key">Interface / Path:</span>
                <span className="rnlv-pdu-field-val">
                  {activeLink?.sourcePort || activeStep?.source || 'eth0'} ➔{' '}
                  {activeLink?.targetPort || activeStep?.target || 'eth1'}
                </span>
              </div>
              <div className="rnlv-pdu-field-row">
                <span className="rnlv-pdu-field-key">Physical Standard:</span>
                <span className="rnlv-pdu-field-val rnlv-pdu-highlight-proto">
                  {activeLink?.standard || (activeLink?.cableType ? activeLink.cableType.toUpperCase() : '100BASE-TX (FastEthernet)')}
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
                  {pdu?.layer2?.vlanId !== undefined ? 'Ethernet II (IEEE 802.1Q tagged)' : 'Ethernet II'}
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 2. Layer 2 (Ethernet II) Tier */}
      {hasLayer2 && pdu?.layer2 && (
        <section
          className="rnlv-pdu-tier"
          data-testid="pdu-tier-layer2"
        >
          <button
            type="button"
            className="rnlv-pdu-tier-header"
            onClick={() => toggleTier('layer2')}
            aria-expanded={expandedTiers.layer2}
          >
            <div className="rnlv-pdu-tier-title">
              {expandedTiers.layer2 ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Network size={14} className="rnlv-pdu-tier-icon" />
              <span>
                Ethernet II, Src: {pdu.layer2.srcMac}, Dst: {pdu.layer2.dstMac}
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
        </section>
      )}

      {/* 3. Layer 3 (IPv4 / ARP) Tier */}
      {hasLayer3 && pdu?.layer3 && (
        <section
          className="rnlv-pdu-tier"
          data-testid="pdu-tier-layer3"
        >
          <button
            type="button"
            className="rnlv-pdu-tier-header"
            onClick={() => toggleTier('layer3')}
            aria-expanded={expandedTiers.layer3}
          >
            <div className="rnlv-pdu-tier-title">
              {expandedTiers.layer3 ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Cpu size={14} className="rnlv-pdu-tier-icon" />
              <span>
                {pdu.layer3.protocol === 'ARP'
                  ? 'Address Resolution Protocol (ARP)'
                  : `Internet Protocol Version 4, Src: ${pdu.layer3.srcIp}, Dst: ${pdu.layer3.dstIp}`}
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
        </section>
      )}

      {/* 4. Layer 4 (Transport / Payload) Tier */}
      {hasLayer4 && pdu?.layer4 && (
        <section
          className="rnlv-pdu-tier"
          data-testid="pdu-tier-layer4"
        >
          <button
            type="button"
            className="rnlv-pdu-tier-header"
            onClick={() => toggleTier('layer4')}
            aria-expanded={expandedTiers.layer4}
          >
            <div className="rnlv-pdu-tier-title">
              {expandedTiers.layer4 ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Layers size={14} className="rnlv-pdu-tier-icon" />
              <span>
                {pdu.layer4.srcPort !== undefined && pdu.layer4.dstPort !== undefined
                  ? `Transport Layer, Src Port: ${pdu.layer4.srcPort}, Dst Port: ${pdu.layer4.dstPort}`
                  : pdu.layer4.typeOrCode
                  ? pdu.layer4.typeOrCode
                  : 'Transport Layer / Payload'}
              </span>
            </div>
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
        </section>
      )}

      {/* 5. Notes / Dissector Warnings Tier */}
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
              {expandedTiers.notes ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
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
