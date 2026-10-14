import React, { useState } from 'react';
import { VlanDefinition, NetworkLink } from '../types';
import { SupportedLanguage, translations } from '../i18n/translations';
import { Layers, X, Check, Filter } from 'lucide-react';

export interface VlanLegendOverlayProps {
  vlans?: VlanDefinition[];
  activeVlanFilter?: number | 'all' | null;
  onVlanFilterChange: (vlanId: number | 'all' | null) => void;
  language?: SupportedLanguage;
  links?: NetworkLink[];
  className?: string;
}

export const VlanLegendOverlay: React.FC<VlanLegendOverlayProps> = React.memo(({
  vlans = [],
  activeVlanFilter = null,
  onVlanFilterChange,
  language = 'en',
  links = [],
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const t = translations[language] || translations.en;

  if (!vlans || vlans.length === 0) {
    return null;
  }

  const activeVlanObj = typeof activeVlanFilter === 'number'
    ? vlans.find((v) => v.id === activeVlanFilter)
    : null;

  // Count links associated with each VLAN
  const getVlanLinkCount = (vlanId: number) => {
    return links.filter((link) => {
      if (!link.vlanConfig) return false;
      if (link.vlanConfig.mode === 'access') {
        return link.vlanConfig.accessVlan === vlanId;
      }
      if (link.vlanConfig.mode === 'trunk') {
        return (
          link.vlanConfig.allowedVlans?.includes(vlanId) ||
          link.vlanConfig.nativeVlan === vlanId
        );
      }
      return false;
    }).length;
  };

  return (
    <div
      className={`rnlv-vlan-overlay-root ${className}`}
      data-testid="vlan-overlay-root"
      style={{ pointerEvents: 'auto' }}
    >
      {/* Toggle Pill Button */}
      <button
        type="button"
        className={`rnlv-vlan-toggle-btn ${isOpen ? 'is-open' : ''} ${activeVlanObj ? 'is-filtered' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        data-testid="vlan-legend-toggle"
        title={t.vlanBroadcastDomain || 'VLAN Broadcast Domains'}
        aria-expanded={isOpen}
      >
        <Layers size={14} className="rnlv-vlan-icon" />
        <span className="rnlv-vlan-label">{t.vlanLegend || 'VLANs'}</span>

        {activeVlanObj ? (
          <span
            className="rnlv-vlan-active-chip"
            data-testid="vlan-active-chip"
            style={{
              borderColor: activeVlanObj.color,
              color: activeVlanObj.color
            }}
          >
            <span
              className="rnlv-vlan-active-dot"
              style={{ backgroundColor: activeVlanObj.color }}
            />
            VID {activeVlanObj.id}
          </span>
        ) : (
          <span className="rnlv-vlan-count-badge">{vlans.length}</span>
        )}
      </button>

      {/* Expanded VLAN Legend & Broadcast Domain Isolation Filter Panel */}
      {isOpen && (
        <div
          className="rnlv-vlan-panel"
          data-testid="vlan-legend-panel"
          role="region"
          aria-label={t.vlanBroadcastDomain || 'VLAN Broadcast Domains'}
        >
          {/* Header */}
          <div className="rnlv-vlan-panel-header">
            <div className="rnlv-vlan-panel-title-group">
              <Filter size={14} className="rnlv-vlan-panel-icon" />
              <span className="rnlv-vlan-panel-title">
                {t.vlanBroadcastDomain || 'VLAN Broadcast Domains'}
              </span>
            </div>
            <button
              type="button"
              className="rnlv-vlan-panel-close"
              onClick={() => setIsOpen(false)}
              data-testid="vlan-legend-close"
              aria-label="Close VLAN legend"
            >
              <X size={14} />
            </button>
          </div>

          <div className="rnlv-vlan-panel-subtitle">
            {language === 'de'
              ? 'Klicken Sie auf ein VLAN, um die Broadcast-Domäne hervorzuheben.'
              : 'Click any VLAN to isolate and highlight its broadcast domain.'}
          </div>

          {/* Quick Filters */}
          <div className="rnlv-vlan-list">
            {/* Show All Overview */}
            <button
              type="button"
              className={`rnlv-vlan-item rnlv-vlan-all-btn ${
                activeVlanFilter === null || activeVlanFilter === 'all' ? 'active' : ''
              }`}
              onClick={() => onVlanFilterChange('all')}
              data-testid="vlan-filter-all"
            >
              <div className="rnlv-vlan-item-main">
                <span className="rnlv-vlan-all-swatch" />
                <span className="rnlv-vlan-item-name font-bold">
                  {t.vlanOverview || 'All VLANs'}
                </span>
              </div>
              {(activeVlanFilter === null || activeVlanFilter === 'all') && (
                <Check size={14} className="rnlv-vlan-check-icon" />
              )}
            </button>

            {/* Individual VLAN Definitions */}
            {vlans.map((vlan) => {
              const isSelected = activeVlanFilter === vlan.id;
              const linkCount = getVlanLinkCount(vlan.id);

              return (
                <button
                  key={vlan.id}
                  type="button"
                  className={`rnlv-vlan-item ${isSelected ? 'active' : ''}`}
                  onClick={() => onVlanFilterChange(isSelected ? 'all' : vlan.id)}
                  data-testid={`vlan-filter-${vlan.id}`}
                  style={{
                    borderColor: isSelected ? vlan.color : undefined
                  }}
                >
                  <div className="rnlv-vlan-item-main">
                    <span
                      className="rnlv-vlan-swatch"
                      data-testid={`vlan-color-dot-${vlan.id}`}
                      style={{
                        backgroundColor: vlan.color,
                        boxShadow: `0 0 8px ${vlan.color}66`
                      }}
                    />
                    <div className="rnlv-vlan-item-info">
                      <div className="rnlv-vlan-item-row">
                        <span className="rnlv-vlan-vid" style={{ color: vlan.color }}>
                          VLAN {vlan.id}
                        </span>
                        <span className="rnlv-vlan-name">{vlan.name}</span>
                      </div>
                      {vlan.subnet && (
                        <div className="rnlv-vlan-subnet">{vlan.subnet}</div>
                      )}
                    </div>
                  </div>

                  <div className="rnlv-vlan-item-meta">
                    {linkCount > 0 && (
                      <span className="rnlv-vlan-links-count">
                        {linkCount} {linkCount === 1 ? 'link' : 'links'}
                      </span>
                    )}
                    {isSelected && (
                      <Check
                        size={14}
                        className="rnlv-vlan-check-icon"
                        style={{ color: vlan.color }}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend Guide Footer */}
          <div className="rnlv-vlan-guide-footer">
            <div className="rnlv-vlan-guide-entry">
              <span className="rnlv-guide-sample rnlv-sample-access" />
              <span>{t.accessPort || 'Access Port'}</span>
            </div>
            <div className="rnlv-vlan-guide-entry">
              <span className="rnlv-guide-sample rnlv-sample-trunk" />
              <span>{t.trunkPort || '802.1Q Trunk'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export const VlanLegend = VlanLegendOverlay;
