import React, { useState, useMemo } from 'react';
import {
  NetworkDevice,
  SimulationStep,
  RoutingTableEntry,
  ArpTableEntry
} from '../types';
import { SupportedLanguage, translations } from '../i18n/translations';
import {
  Route,
  Network,
  Cpu,
  Search,
  Shield,
  Zap,
  Info
} from 'lucide-react';

export type ForwardingTableType = 'routing' | 'mac' | 'arp';

export interface ForwardingTablesViewProps {
  device: NetworkDevice | null;
  activeStep?: SimulationStep;
  language?: SupportedLanguage;
  className?: string;
}

/**
 * Checks whether an IPv4 address matches a CIDR prefix (e.g. 192.168.10.15 vs 192.168.10.0/24).
 */
export function ipMatchesPrefix(ip: string, cidr: string): boolean {
  try {
    const [network, maskStr] = cidr.split('/');
    const maskLen = parseInt(maskStr ?? '32', 10);
    if (maskLen === 0) return true; // Default route 0.0.0.0/0 matches any destination

    const ipParts = ip.split('.').map(Number);
    const netParts = network.split('.').map(Number);
    if (ipParts.length !== 4 || netParts.length !== 4) return false;

    const ipNum = ((ipParts[0] << 24) | (ipParts[1] << 16) | (ipParts[2] << 8) | ipParts[3]) >>> 0;
    const netNum = ((netParts[0] << 24) | (netParts[1] << 16) | (netParts[2] << 8) | netParts[3]) >>> 0;
    const mask = maskLen === 0 ? 0 : (~0 << (32 - maskLen)) >>> 0;

    return (ipNum & mask) === (netNum & mask);
  } catch {
    return false;
  }
}

/**
 * Evaluates the Longest Prefix Match (LPM) among a set of routing entries for a destination IP.
 */
export function evaluateLpmRoute(
  dstIp: string,
  routes: RoutingTableEntry[]
): RoutingTableEntry | null {
  let bestMatch: RoutingTableEntry | null = null;
  let maxMaskLen = -1;

  for (const r of routes) {
    const [, maskStr] = r.prefix.split('/');
    const maskLen = parseInt(maskStr ?? '32', 10);
    if (ipMatchesPrefix(dstIp, r.prefix)) {
      if (maskLen > maxMaskLen) {
        maxMaskLen = maskLen;
        bestMatch = r;
      }
    }
  }

  return bestMatch;
}

export const ForwardingTablesView: React.FC<ForwardingTablesViewProps> = ({
  device,
  activeStep,
  language = 'en',
  className = ''
}) => {
  const t = translations[language] || translations.en;

  const tables = device?.tables;
  const macTable = useMemo(() => tables?.macTable || [], [tables]);
  const routingTable = useMemo(() => tables?.routingTable || [], [tables]);
  const arpTable = useMemo(() => tables?.arpTable || [], [tables]);

  const hasMac = macTable.length > 0;
  const hasRouting = routingTable.length > 0;
  const hasArp = arpTable.length > 0;

  const hasAnyTables = hasMac || hasRouting || hasArp;

  // Determine initial active sub-table based on available data and device type
  const defaultSubTable: ForwardingTableType = useMemo(() => {
    if (device?.type === 'switch' && hasMac) return 'mac';
    if (device?.type === 'router' && hasRouting) return 'routing';
    if (hasRouting) return 'routing';
    if (hasMac) return 'mac';
    if (hasArp) return 'arp';
    return 'routing';
  }, [device?.type, hasMac, hasRouting, hasArp]);

  const [activeSubTable, setActiveSubTable] = useState<ForwardingTableType>(defaultSubTable);
  const [filterQuery, setFilterQuery] = useState<string>('');

  // Sync sub-table when device selection changes
  React.useEffect(() => {
    setActiveSubTable(defaultSubTable);
    setFilterQuery('');
  }, [defaultSubTable, device?.id]);

  // Compute matched prefix for Longest Prefix Match visualization
  const activeMatchedPrefix = useMemo(() => {
    if (!activeStep) return null;

    // 1. Explicit declaration on simulation step
    if (activeStep.matchedRoutePrefix) {
      return activeStep.matchedRoutePrefix;
    }

    // 2. Evaluated destination IP LPM
    const dstIp = activeStep.pdu?.layer3?.dstIp;
    if (dstIp && routingTable.length > 0) {
      // Evaluate if this device is the packet source, target, or active gateway
      const isRelevantDevice =
        !device ||
        activeStep.target === device.id ||
        activeStep.source === device.id ||
        device.type === 'router' ||
        device.type === 'multilayer-switch';

      if (isRelevantDevice) {
        const bestRoute = evaluateLpmRoute(dstIp, routingTable);
        return bestRoute?.prefix || null;
      }
    }

    return null;
  }, [activeStep, device, routingTable]);

  // Filtered tables
  const filteredMacTable = useMemo(() => {
    if (!filterQuery.trim()) return macTable;
    const q = filterQuery.toLowerCase();
    return macTable.filter(
      (entry) =>
        entry.macAddress.toLowerCase().includes(q) ||
        entry.port.toLowerCase().includes(q) ||
        String(entry.vlan).includes(q) ||
        entry.type.toLowerCase().includes(q)
    );
  }, [macTable, filterQuery]);

  const filteredRoutingTable = useMemo(() => {
    if (!filterQuery.trim()) return routingTable;
    const q = filterQuery.toLowerCase();
    return routingTable.filter(
      (entry) =>
        entry.prefix.toLowerCase().includes(q) ||
        (entry.nextHop && entry.nextHop.toLowerCase().includes(q)) ||
        entry.interface.toLowerCase().includes(q) ||
        entry.protocol.toLowerCase().includes(q)
    );
  }, [routingTable, filterQuery]);

  const filteredArpTable = useMemo(() => {
    if (!filterQuery.trim()) return arpTable;
    const q = filterQuery.toLowerCase();
    return arpTable.filter(
      (entry) =>
        entry.ipAddress.toLowerCase().includes(q) ||
        entry.macAddress.toLowerCase().includes(q) ||
        entry.interface.toLowerCase().includes(q) ||
        entry.state.toLowerCase().includes(q)
    );
  }, [arpTable, filterQuery]);

  if (!device || !hasAnyTables) {
    return (
      <div className={`rnlv-forwarding-tables rnlv-empty-inspector ${className}`} data-testid="no-tables-fallback">
        <Info size={32} style={{ marginBottom: 12, opacity: 0.5 }} />
        <h4 style={{ margin: '0 0 6px 0', fontSize: '0.95rem' }}>
          {t.tabTables || 'FIB / State Tables'}
        </h4>
        <p style={{ margin: 0, color: 'var(--rnlv-text-muted)', fontSize: '0.85rem' }}>
          {t.noTablesAvailable || 'No active hardware forwarding tables available'}
        </p>
      </div>
    );
  }

  // Protocol badge helper
  const renderProtocolBadge = (protocol: string, isDefaultGateway?: boolean) => {
    const proto = protocol.toUpperCase();
    let badgeClass = 'rnlv-proto-default';
    let label = proto;

    if (proto === 'C' || proto === 'CONNECTED') {
      badgeClass = 'rnlv-proto-c';
      label = 'C';
    } else if (proto === 'S' || proto === 'STATIC') {
      badgeClass = 'rnlv-proto-s';
      label = isDefaultGateway ? 'S*' : 'S';
    } else if (proto === 'O' || proto === 'OSPF') {
      badgeClass = 'rnlv-proto-o';
      label = 'O';
    } else if (proto === 'B' || proto === 'BGP') {
      badgeClass = 'rnlv-proto-b';
      label = 'B';
    } else if (proto === 'D') {
      badgeClass = 'rnlv-proto-d';
      label = 'D';
    } else if (proto === 'L') {
      badgeClass = 'rnlv-proto-l';
      label = 'L';
    }

    return (
      <span
        className={`rnlv-protocol-badge ${badgeClass}`}
        data-testid={`protocol-badge-${proto.toLowerCase()}`}
        title={`Protocol: ${protocol}${isDefaultGateway ? ' (Default Gateway of Last Resort)' : ''}`}
      >
        [{label}]
      </span>
    );
  };

  // State badge helper
  const renderArpStateBadge = (state: ArpTableEntry['state']) => {
    let stateClass = 'rnlv-arp-reachable';
    if (state === 'STALE') stateClass = 'rnlv-arp-stale';
    if (state === 'STATIC') stateClass = 'rnlv-arp-static';
    if (state === 'INCOMPLETE') stateClass = 'rnlv-arp-incomplete';

    return (
      <span
        className={`rnlv-arp-badge ${stateClass}`}
        data-testid={`arp-badge-${state.toLowerCase()}`}
      >
        {state}
      </span>
    );
  };

  return (
    <div
      className={`rnlv-forwarding-tables ${className}`}
      data-testid="forwarding-tables-view"
    >
      {/* Sub-Navigation Segmented Pills */}
      <div className="rnlv-table-subnav" role="tablist" aria-label="Forwarding Tables">
        {hasMac && (
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTable === 'mac'}
            className={`rnlv-table-pill ${activeSubTable === 'mac' ? 'active' : ''}`}
            onClick={() => setActiveSubTable('mac')}
            data-testid="subtab-mac"
          >
            <Network size={13} />
            <span>{t.macTable || 'MAC Table'}</span>
            <span className="rnlv-table-counter">({macTable.length})</span>
          </button>
        )}

        {hasRouting && (
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTable === 'routing'}
            className={`rnlv-table-pill ${activeSubTable === 'routing' ? 'active' : ''}`}
            onClick={() => setActiveSubTable('routing')}
            data-testid="subtab-routing"
          >
            <Route size={13} />
            <span>{t.routingTable || 'IPv4 Routing (FIB)'}</span>
            <span className="rnlv-table-counter">({routingTable.length})</span>
          </button>
        )}

        {hasArp && (
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTable === 'arp'}
            className={`rnlv-table-pill ${activeSubTable === 'arp' ? 'active' : ''}`}
            onClick={() => setActiveSubTable('arp')}
            data-testid="subtab-arp"
          >
            <Cpu size={13} />
            <span>{t.arpCache || 'ARP Cache'}</span>
            <span className="rnlv-table-counter">({arpTable.length})</span>
          </button>
        )}
      </div>

      {/* Dynamic Search / Filter Bar */}
      <div className="rnlv-table-filter-bar">
        <div className="rnlv-search-box">
          <Search size={13} className="rnlv-search-icon" />
          <input
            type="text"
            className="rnlv-table-filter-input"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={
              activeSubTable === 'mac'
                ? 'Filter MAC or Port...'
                : activeSubTable === 'routing'
                ? 'Filter Prefix or Interface...'
                : 'Filter IP or MAC...'
            }
            data-testid={
              activeSubTable === 'mac'
                ? 'mac-filter-input'
                : activeSubTable === 'routing'
                ? 'routing-filter-input'
                : 'arp-filter-input'
            }
          />
          {filterQuery && (
            <button
              type="button"
              className="rnlv-search-clear"
              onClick={() => setFilterQuery('')}
              title="Clear filter"
            >
              ×
            </button>
          )}
        </div>

        {activeMatchedPrefix && activeSubTable === 'routing' && (
          <div
            className="rnlv-lpm-indicator-chip"
            data-testid="active-lpm-chip"
            title="Active Longest Prefix Match (LPM) evaluation in current simulation step"
          >
            <Zap size={12} className="rnlv-lpm-chip-icon" />
            <span>LPM Active: <strong>{activeMatchedPrefix}</strong></span>
          </div>
        )}
      </div>

      {/* TABLE 1: VISUAL ROUTING TABLE (FIB) */}
      {activeSubTable === 'routing' && hasRouting && (
        <div className="rnlv-table-container" data-testid="routing-table-container">
          <table className="rnlv-cyber-table" data-testid="routing-table">
            <thead>
              <tr>
                <th style={{ width: '70px' }}>Proto</th>
                <th>Prefix / Destination</th>
                <th>Next Hop</th>
                <th style={{ width: '80px' }}>Metric</th>
                <th style={{ width: '100px' }}>Out-Interface</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoutingTable.length === 0 ? (
                <tr>
                  <td colSpan={5} className="rnlv-table-empty-row">
                    No matching routing prefixes found.
                  </td>
                </tr>
              ) : (
                filteredRoutingTable.map((entry, idx) => {
                  const isLpmMatch = activeMatchedPrefix === entry.prefix;
                  return (
                    <tr
                      key={`${entry.prefix}-${entry.interface}-${idx}`}
                      className={
                        isLpmMatch
                          ? 'rnlv-lpm-matched border-l-4 border-cyan-400 bg-cyan-950/40 text-cyan-200'
                          : ''
                      }
                      data-testid={isLpmMatch ? 'lpm-matched-row' : `route-row-${idx}`}
                      data-lpm-matched={isLpmMatch ? 'true' : 'false'}
                      title={isLpmMatch ? t.activeLpmTooltip || 'Active Routing Decision: Longest Prefix Match' : undefined}
                    >
                      <td>
                        {renderProtocolBadge(entry.protocol, entry.isDefaultGateway)}
                      </td>
                      <td className="rnlv-cell-mono">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{entry.prefix}</span>
                          {entry.isDefaultGateway && (
                            <span className="rnlv-default-gw-tag" title="Gateway of last resort">
                              GW*
                            </span>
                          )}
                          {isLpmMatch && (
                            <span
                              className="rnlv-lpm-match-pill"
                              data-testid="lpm-badge"
                              title={t.activeLpmTooltip || 'Active Routing Decision: Longest Prefix Match'}
                            >
                              <Zap size={10} />
                              LPM MATCH
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="rnlv-cell-mono">
                        {entry.nextHop || <span style={{ opacity: 0.5 }}>-</span>}
                      </td>
                      <td className="rnlv-cell-mono" style={{ color: 'var(--rnlv-text-muted)' }}>
                        {entry.metric || '[0/0]'}
                      </td>
                      <td className="rnlv-cell-mono">
                        <span className="rnlv-interface-badge">{entry.interface}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TABLE 2: VISUAL MAC ADDRESS TABLE */}
      {activeSubTable === 'mac' && hasMac && (
        <div className="rnlv-table-container" data-testid="mac-table-container">
          <table className="rnlv-cyber-table" data-testid="mac-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>VLAN</th>
                <th>MAC Address</th>
                <th style={{ width: '90px' }}>Type</th>
                <th style={{ width: '90px' }}>Port</th>
                <th style={{ width: '70px' }}>Age</th>
              </tr>
            </thead>
            <tbody>
              {filteredMacTable.length === 0 ? (
                <tr>
                  <td colSpan={5} className="rnlv-table-empty-row">
                    No matching MAC addresses found.
                  </td>
                </tr>
              ) : (
                filteredMacTable.map((entry, idx) => {
                  const isSticky = entry.type === 'STICKY';
                  const isStatic = entry.type === 'STATIC';
                  return (
                    <tr key={`${entry.macAddress}-${entry.port}-${idx}`} data-testid={`mac-row-${idx}`}>
                      <td className="rnlv-cell-mono">
                        <span className="rnlv-vlan-tag">{entry.vlan}</span>
                      </td>
                      <td className="rnlv-cell-mono font-bold">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{entry.macAddress}</span>
                          {isSticky && (
                            <span className="rnlv-sticky-icon" title="Port-Security Sticky MAC">
                              <Shield size={12} color="#f59e0b" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`rnlv-mac-type-badge ${
                            isSticky ? 'sticky' : isStatic ? 'static' : 'dynamic'
                          }`}
                          data-testid={`mac-type-${entry.type.toLowerCase()}`}
                        >
                          {entry.type}
                        </span>
                      </td>
                      <td className="rnlv-cell-mono">
                        <span className="rnlv-interface-badge">{entry.port}</span>
                      </td>
                      <td className="rnlv-cell-mono" style={{ color: 'var(--rnlv-text-muted)' }}>
                        {entry.ageSeconds !== undefined ? `${entry.ageSeconds}s` : '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TABLE 3: VISUAL ARP CACHE */}
      {activeSubTable === 'arp' && hasArp && (
        <div className="rnlv-table-container" data-testid="arp-table-container">
          <table className="rnlv-cyber-table" data-testid="arp-table">
            <thead>
              <tr>
                <th style={{ width: '80px' }}>Protocol</th>
                <th>IP Address</th>
                <th>Hardware (MAC)</th>
                <th style={{ width: '100px' }}>Interface</th>
                <th style={{ width: '90px' }}>State</th>
              </tr>
            </thead>
            <tbody>
              {filteredArpTable.length === 0 ? (
                <tr>
                  <td colSpan={5} className="rnlv-table-empty-row">
                    No matching ARP entries found.
                  </td>
                </tr>
              ) : (
                filteredArpTable.map((entry, idx) => (
                  <tr key={`${entry.ipAddress}-${entry.macAddress}-${idx}`} data-testid={`arp-row-${idx}`}>
                    <td>
                      <span className="rnlv-protocol-badge rnlv-proto-c">Internet</span>
                    </td>
                    <td className="rnlv-cell-mono font-bold">{entry.ipAddress}</td>
                    <td className="rnlv-cell-mono">{entry.macAddress}</td>
                    <td className="rnlv-cell-mono">
                      <span className="rnlv-interface-badge">{entry.interface}</span>
                    </td>
                    <td>{renderArpStateBadge(entry.state)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
