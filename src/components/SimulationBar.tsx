import React from 'react';
import { SimulationStep, ScenarioVariant, SimulationVariantMode } from '../types';
import { Play, RotateCcw, Download, ChevronRight, Activity, Maximize2, Minimize2, Plus, Minus } from 'lucide-react';
import { LanguageSelector } from './LanguageSelector';
import { SupportedLanguage, translations } from '../i18n/translations';

interface SimulationBarProps {
  title: string;
  description?: string;
  downloadUrl?: string;
  steps?: SimulationStep[];
  currentStepIndex: number; // -1 if not started
  isAnimating?: boolean;
  playbackSpeed?: number;
  onSpeedChange?: (speed: number) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  language?: SupportedLanguage;
  onLanguageChange?: (lang: SupportedLanguage) => void;
  onStepNext: () => void;
  onReset: () => void;
  zoom?: number;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomReset?: () => void;
  variants?: ScenarioVariant[];
  activeVariant?: SimulationVariantMode;
  onVariantChange?: (variant: SimulationVariantMode) => void;
}

export const SimulationBar: React.FC<SimulationBarProps> = ({
  title,
  description,
  downloadUrl,
  steps = [],
  currentStepIndex,
  isAnimating = false,
  playbackSpeed = 1,
  onSpeedChange,
  isFullscreen = false,
  onToggleFullscreen,
  language = 'en',
  onLanguageChange,
  onStepNext,
  onReset,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  variants,
  activeVariant = 'vulnerable',
  onVariantChange
}) => {
  const t = translations[language] || translations.en;
  const hasSteps = steps.length > 0;
  const isFinished = hasSteps && currentStepIndex >= steps.length - 1;
  const currentStep = hasSteps && currentStepIndex >= 0 ? steps[currentStepIndex] : null;
  const activeVariantObj = variants?.find((v) => v.id === activeVariant) || variants?.[0];

  return (
    <header className="rnlv-sim-bar" data-testid="simulation-bar">
      <div className="rnlv-sim-header">
        <div className="rnlv-sim-title-group">
          <Activity size={20} color="var(--rnlv-accent-teal)" />
          <h2 className="rnlv-sim-title">{title}</h2>
          {description && (
            <span style={{ fontSize: '0.8rem', color: 'var(--rnlv-text-muted)' }}>
              {description}
            </span>
          )}
        </div>

        <div className="rnlv-sim-controls">
          {/* Cyber-styled Segmented Switch for Scenario Mode (Attack vs. Defense) */}
          {variants && variants.length > 1 && (
            <div className="rnlv-variant-switcher" data-testid="variant-switcher">
              <div
                className="rnlv-variant-toggle"
                data-testid="variant-toggle"
                role="radiogroup"
                aria-label="Simulation Mode"
              >
                {variants.map((v) => {
                  const isActive = v.id === activeVariant;
                  const isVulnerable = v.id === 'vulnerable';
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      className={`rnlv-variant-btn rnlv-variant-btn-${v.id} ${isActive ? 'active' : ''}`}
                      onClick={() => onVariantChange?.(v.id)}
                      data-testid={`variant-btn-${v.id}`}
                      title={v.description || v.label}
                    >
                      <span className="rnlv-variant-btn-icon">{isVulnerable ? '⚔️' : '🛡️'}</span>
                      <span className="rnlv-variant-btn-label">{v.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeVariantObj && (
                <span
                  className={`rnlv-variant-badge rnlv-variant-badge-${activeVariant}`}
                  data-testid="variant-badge"
                >
                  {activeVariantObj.badgeText || (activeVariant === 'hardened' ? 'DEFENSE MODE' : 'ATTACK MODE')}
                </span>
              )}
            </div>
          )}

          {onLanguageChange && (
            <LanguageSelector
              currentLanguage={language}
              onLanguageChange={onLanguageChange}
            />
          )}

          {onSpeedChange && (
            <div className="rnlv-speed-toggle" data-testid="speed-toggle">
              <button
                type="button"
                className={`rnlv-speed-btn ${playbackSpeed === 0.5 ? 'active' : ''}`}
                onClick={() => onSpeedChange(0.5)}
                data-testid="speed-0-5x-btn"
                title="0.5x Slow-Motion Speed"
              >
                0.5x
              </button>
              <button
                type="button"
                className={`rnlv-speed-btn ${playbackSpeed === 1 ? 'active' : ''}`}
                onClick={() => onSpeedChange(1)}
                data-testid="speed-1x-btn"
                title="1x Normal Speed"
              >
                1x
              </button>
              <button
                type="button"
                className={`rnlv-speed-btn ${playbackSpeed === 2 ? 'active' : ''}`}
                onClick={() => onSpeedChange(2)}
                data-testid="speed-2x-btn"
                title="2x Fast Speed"
              >
                2x
              </button>
            </div>
          )}

          {downloadUrl && (
            <a
              href={downloadUrl}
              download
              className="rnlv-btn"
              data-testid="download-pkt-btn"
              title="Download Cisco Packet Tracer (.pkt) file"
            >
              <Download size={14} />
              <span>{t.downloadPkt}</span>
            </a>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              className={`rnlv-btn ${isFullscreen ? 'rnlv-btn-primary' : ''}`}
              onClick={onToggleFullscreen}
              data-testid="fullscreen-btn"
              title={isFullscreen ? `${t.exitFullscreen} (Esc)` : t.fullscreen}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              <span>{isFullscreen ? t.exitFullscreen : t.fullscreen}</span>
            </button>
          )}

          {/* Integrated Simulation Bar Zoom Controls */}
          {zoom !== undefined && (
            <div className="rnlv-sim-zoom-controls" data-testid="sim-zoom-controls">
              <button
                type="button"
                className="rnlv-btn rnlv-zoom-sim-btn"
                onClick={onZoomOut}
                disabled={zoom <= 0.5}
                data-testid="sim-zoom-out-btn"
                title={`${t.zoomOut} (-)`}
                aria-label={t.zoomOut}
              >
                <Minus size={13} />
              </button>
              <button
                type="button"
                className="rnlv-btn rnlv-zoom-sim-level"
                onClick={onZoomReset}
                data-testid="sim-zoom-level"
                title={`${t.resetZoom} (1:1)`}
                aria-label={t.resetZoom}
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                className="rnlv-btn rnlv-zoom-sim-btn"
                onClick={onZoomIn}
                disabled={zoom >= 3.0}
                data-testid="sim-zoom-in-btn"
                title={`${t.zoomIn} (+)`}
                aria-label={t.zoomIn}
              >
                <Plus size={13} />
              </button>
              <button
                type="button"
                className="rnlv-btn rnlv-zoom-sim-reset"
                onClick={onZoomReset}
                data-testid="sim-zoom-reset-btn"
                title={`${t.resetZoom} (1:1)`}
                aria-label={t.resetZoom}
              >
                <RotateCcw size={12} />
              </button>
            </div>
          )}

          <button
            type="button"
            className="rnlv-btn"
            onClick={onReset}
            data-testid="reset-btn"
            disabled={currentStepIndex === -1 && !isAnimating}
          >
            <RotateCcw size={14} />
            <span>{t.reset}</span>
          </button>

          <button
            type="button"
            className="rnlv-btn rnlv-btn-primary"
            onClick={onStepNext}
            data-testid="play-step-btn"
            disabled={!hasSteps || isFinished || isAnimating}
          >
            {currentStepIndex === -1 ? (
              <>
                <Play size={14} />
                <span>{t.startSimulation}</span>
              </>
            ) : (
              <>
                <ChevronRight size={14} />
                <span>{t.nextStep} ({currentStepIndex + 1}/{steps.length})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Step explanation banner */}
      {hasSteps && (
        <div className="rnlv-sim-banner" data-testid="sim-banner">
          <div className="rnlv-sim-banner-text">
            {currentStep ? (
              <>
                <span className="rnlv-sim-banner-highlight">
                  {t.stepPrefix} {currentStep.step}: {currentStep.title}
                </span>
                <span>—</span>
                <span>{currentStep.explanation}</span>
              </>
            ) : (
              <span>{t.stepReadyBanner}</span>
            )}
          </div>

          {currentStep && (
            <span
              className="rnlv-sim-badge"
              style={{
                backgroundColor:
                  currentStep.result === 'delivered' ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                color:
                  currentStep.result === 'delivered' ? 'var(--rnlv-led-up)' : 'var(--rnlv-led-down)'
              }}
              data-testid="step-result-badge"
            >
              {currentStep.result === 'delivered' ? t.delivered : t.dropped}
            </span>
          )}
        </div>
      )}
    </header>
  );
};
