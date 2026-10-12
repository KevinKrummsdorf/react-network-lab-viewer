import React from 'react';
import { SimulationStep } from '../types';
import { Play, RotateCcw, Download, ChevronRight, Activity, Maximize2, Minimize2 } from 'lucide-react';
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
  onReset
}) => {
  const t = translations[language] || translations.en;
  const hasSteps = steps.length > 0;
  const isFinished = hasSteps && currentStepIndex >= steps.length - 1;
  const currentStep = hasSteps && currentStepIndex >= 0 ? steps[currentStepIndex] : null;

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
