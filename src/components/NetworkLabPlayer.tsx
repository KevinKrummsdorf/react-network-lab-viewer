import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  NetworkLabPlayerProps,
  NetworkDevice,
  LinkStatus,
  DeviceCommandOutput,
  SimulationStep,
  SimulationVariantMode
} from '../types';
import { parseLabScenario } from '../parser/labParser';
import { TopologyCanvas } from './TopologyCanvas';
import { DeviceInspector, DeviceInspectorTab } from './DeviceInspector';
import { SimulationBar } from './SimulationBar';
import { ErrorDisplay } from './ErrorDisplay';
import { SupportedLanguage } from '../i18n/translations';
import '../theme/theme.css';

export const NetworkLabPlayer: React.FC<NetworkLabPlayerProps> = ({
  scenario,
  className = '',
  theme = 'dark',
  language: externalLanguage,
  onLanguageChange: externalOnLanguageChange,
  playbackSpeed: externalPlaybackSpeed,
  onStepChange,
  onDeviceSelect,
  onDeviceMove,
  initialVariant,
  onVariantChange,
  activeVlanFilter,
  onVlanFilterChange,
  showVlanLegend
}) => {
  // Parse input scenario
  const parseResult = useMemo(() => parseLabScenario(scenario), [scenario]);

  const [activeVariant, setActiveVariant] = useState<SimulationVariantMode>(() => {
    if (initialVariant) return initialVariant;
    if (parseResult.success && parseResult.data.defaultVariant) {
      return parseResult.data.defaultVariant;
    }
    return 'vulnerable';
  });
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(-1);
  const [selectedDevice, setSelectedDevice] = useState<NetworkDevice | null>(null);
  const [linkStatusOverrides, setLinkStatusOverrides] = useState<Record<string, LinkStatus>>({});
  const [syslogs, setSyslogs] = useState<Array<{ deviceId: string; message: string }>>([]);
  const [devicePositions, setDevicePositions] = useState<Record<string, { x: number; y: number }>>({});

  // Animation and view state engine
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [animationProgress, setAnimationProgress] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(externalPlaybackSpeed || 1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [language, setLanguage] = useState<SupportedLanguage>(externalLanguage || 'en');
  const [inspectorWidth, setInspectorWidth] = useState<number>(480);
  const [inspectorTab, setInspectorTab] = useState<DeviceInspectorTab>('config');
  const [isResizing, setIsResizing] = useState<boolean>(false);

  const isResizingRef = useRef<boolean>(false);
  const startXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(480);

  // Sync external language if provided
  useEffect(() => {
    if (externalLanguage) {
      setLanguage(externalLanguage);
    }
  }, [externalLanguage]);

  const handleLanguageChange = useCallback((newLang: SupportedLanguage) => {
    setLanguage(newLang);
    if (externalOnLanguageChange) {
      externalOnLanguageChange(newLang);
    }
  }, [externalOnLanguageChange]);

  // Resizing logic for CLI Inspector pane
  const handleResizerPointerDown = useCallback((e: React.PointerEvent | React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    isResizingRef.current = true;
    setIsResizing(true);
    startXRef.current = e.clientX;
    startWidthRef.current = inspectorWidth;
  }, [inspectorWidth]);

  useEffect(() => {
    const handlePointerMove = (e: MouseEvent | PointerEvent) => {
      if (!isResizingRef.current) return;
      // Moving left increases inspector width; moving right decreases it
      const deltaX = startXRef.current - e.clientX;
      const newWidth = Math.max(300, Math.min(850, startWidthRef.current + deltaX));
      setInspectorWidth(newWidth);
    };

    const handlePointerUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;
        setIsResizing(false);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('mouseup', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('mouseup', handlePointerUp);
    };
  }, []);

  const rootRef = useRef<HTMLDivElement>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const animStartTimeRef = useRef<number | null>(null);

  // Sync external playbackSpeed if supplied
  useEffect(() => {
    if (externalPlaybackSpeed) {
      setPlaybackSpeed(externalPlaybackSpeed);
    }
  }, [externalPlaybackSpeed]);

  // Handle Fullscreen toggle with HTML5 Fullscreen API fallback to CSS-fullscreen
  const handleToggleFullscreen = useCallback(() => {
    if (!isFullscreen) {
      if (rootRef.current && typeof rootRef.current.requestFullscreen === 'function') {
        rootRef.current.requestFullscreen().catch(() => {
          // Fallback handled by isFullscreen state
        });
      }
      setIsFullscreen(true);
    } else {
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {
          // Fallback
        });
      }
      setIsFullscreen(false);
    }
  }, [isFullscreen]);

  // Listen to document fullscreenchange and Escape key
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  // Clean up animation on unmount or reset
  const cancelOngoingAnimation = useCallback(() => {
    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    animStartTimeRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelOngoingAnimation();
    };
  }, [cancelOngoingAnimation]);

  // Reset internal state if scenario input changes
  useEffect(() => {
    cancelOngoingAnimation();
    if (initialVariant) {
      setActiveVariant(initialVariant);
    } else if (parseResult.success && parseResult.data.defaultVariant) {
      setActiveVariant(parseResult.data.defaultVariant);
    } else {
      setActiveVariant('vulnerable');
    }
    setCurrentStepIndex(-1);
    setSelectedDevice(null);
    setLinkStatusOverrides({});
    setSyslogs([]);
    setDevicePositions({});
    setIsAnimating(false);
    setAnimationProgress(0);
  }, [scenario, cancelOngoingAnimation, parseResult, initialVariant]);

  const handleVariantChange = useCallback((newVariant: SimulationVariantMode) => {
    if (newVariant === activeVariant) return;
    cancelOngoingAnimation();
    setActiveVariant(newVariant);
    setCurrentStepIndex(-1);
    setLinkStatusOverrides({});
    setSyslogs([]);
    setIsAnimating(false);
    setAnimationProgress(0);
    setInspectorTab('config');
    if (onStepChange) {
      onStepChange(-1);
    }
    if (onVariantChange) {
      onVariantChange(newVariant);
    }
  }, [activeVariant, cancelOngoingAnimation, onStepChange, onVariantChange]);

  const handleDeviceSelect = (device: NetworkDevice) => {
    setSelectedDevice(device);
    setInspectorTab('config');
    if (onDeviceSelect) {
      onDeviceSelect(device);
    }
  };

  const handlePacketClick = useCallback((_step?: unknown) => {
    setInspectorTab('pdu');
    setInspectorWidth((prev) => Math.max(prev, 480));
  }, []);

  const handleDeviceMove = (deviceId: string, x: number, y: number) => {
    setDevicePositions((prev) => ({
      ...prev,
      [deviceId]: { x, y }
    }));
    if (onDeviceMove) {
      onDeviceMove(deviceId, x, y);
    }
  };

  if (!parseResult.success) {
    return (
      <div className={`rnlv-root ${className}`} data-theme={theme} data-testid="rnlv-root">
        <ErrorDisplay error={parseResult.error} language={language} />
      </div>
    );
  }

  const labData = parseResult.data;

  // Active Variant and Timeline Resolver
  const activeVariantObj = useMemo(() => {
    if (!labData?.variants || labData.variants.length === 0) return undefined;
    return labData.variants.find((v) => v.id === activeVariant) || labData.variants[0];
  }, [labData?.variants, activeVariant]);

  const steps = useMemo(() => {
    if (!labData) return [];
    if (labData.variants && labData.variants.length > 0) {
      return activeVariantObj?.steps || [];
    }
    return labData.steps || [];
  }, [labData, activeVariantObj]);

  // Apply variant-specific deviceOverrides to baseline devices
  const baseDevicesWithOverrides = useMemo(() => {
    if (!labData) return [];
    if (!activeVariantObj?.deviceOverrides || activeVariantObj.deviceOverrides.length === 0) {
      return labData.devices;
    }
    const overrideMap = new Map(activeVariantObj.deviceOverrides.map((o) => [o.deviceId, o]));
    return labData.devices.map((device) => {
      const override = overrideMap.get(device.id);
      if (!override) return device;
      return {
        ...device,
        configs: override.configs !== undefined ? override.configs : device.configs,
        initialState: override.initialState !== undefined ? override.initialState : device.initialState
      };
    });
  }, [labData, activeVariantObj]);

  // Merge live dragged positions into devices
  const currentDevices = useMemo(() => {
    return baseDevicesWithOverrides.map((device) => {
      const pos = devicePositions[device.id];
      if (pos) {
        return { ...device, x: pos.x, y: pos.y };
      }
      return device;
    });
  }, [baseDevicesWithOverrides, devicePositions]);

  // Keep selectedDevice in sync with updated coordinates
  const currentSelectedDevice = useMemo(() => {
    if (!selectedDevice) return null;
    const found = currentDevices.find((d) => d.id === selectedDevice.id);
    return found || selectedDevice;
  }, [currentDevices, selectedDevice]);

  // Operational state machine for dynamic CLI commands across devices
  const deviceOperationalStates = useMemo(() => {
    const stateMap: Record<string, DeviceCommandOutput[]> = {};

    // 1. Initial operational state from device definitions (with variant overrides)
    for (const dev of baseDevicesWithOverrides) {
      stateMap[dev.id] = dev.initialState ? [...dev.initialState] : [];
    }

    // 2. Accumulate/merge state updates deterministically from step 0 up to currentStepIndex
    if (currentStepIndex >= 0 && steps) {
      for (let i = 0; i <= currentStepIndex && i < steps.length; i++) {
        const stepItem: SimulationStep = steps[i];
        if (stepItem.deviceStates && Array.isArray(stepItem.deviceStates)) {
          for (const ds of stepItem.deviceStates) {
            if (!stateMap[ds.deviceId]) {
              stateMap[ds.deviceId] = [];
            }
            const currentList: DeviceCommandOutput[] = [...stateMap[ds.deviceId]];
            for (const newCmd of ds.commands) {
              const existingIdx = currentList.findIndex((c: DeviceCommandOutput) => c.command === newCmd.command);
              if (existingIdx >= 0) {
                currentList[existingIdx] = newCmd;
              } else {
                currentList.push(newCmd);
              }
            }
            stateMap[ds.deviceId] = currentList;
          }
        }
      }
    }

    return stateMap;
  }, [baseDevicesWithOverrides, steps, currentStepIndex]);

  const handleStepNext = () => {
    if (isAnimating) return;

    const nextIndex = currentStepIndex + 1;
    if (nextIndex < steps.length) {
      const step = steps[nextIndex];
      cancelOngoingAnimation();

      // Set to new step, initialize transit animation
      setCurrentStepIndex(nextIndex);
      setIsAnimating(true);
      setAnimationProgress(0);

      if (onStepChange) {
        onStepChange(nextIndex);
      }

      // Base duration 1400ms divided by playback speed
      const durationMs = 1400 / (playbackSpeed || 1);

      const startAnimationLoop = (startTime: number) => {
        const loop = (currentTime: number) => {
          const elapsed = currentTime - startTime;
          const rawProgress = elapsed / durationMs;

          if (rawProgress < 1.0) {
            setAnimationProgress(rawProgress);
            animFrameIdRef.current = requestAnimationFrame(loop);
          } else {
            // Packet has reached destination (100%)
            setAnimationProgress(1.0);
            setIsAnimating(false);
            animFrameIdRef.current = null;
            animStartTimeRef.current = null;

            // Apply link status update once packet arrives
            if (step.affectedLinkId && step.newLinkStatus) {
              setLinkStatusOverrides((prev) => ({
                ...prev,
                [step.affectedLinkId!]: step.newLinkStatus!
              }));
            }

            // Append syslog entry once packet arrives
            if (step.consoleLog) {
              setSyslogs((prev) => [...prev, step.consoleLog!]);
            }
          }
        };

        animFrameIdRef.current = requestAnimationFrame(loop);
      };

      // In testing environments without standard RAF or timer advancement,
      // requestAnimationFrame will receive performance.now()
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      animStartTimeRef.current = now;
      startAnimationLoop(now);
    }
  };

  const handleReset = () => {
    cancelOngoingAnimation();
    setCurrentStepIndex(-1);
    setLinkStatusOverrides({});
    setSyslogs([]);
    setIsAnimating(false);
    setAnimationProgress(0);
    setInspectorTab('config');
    if (onStepChange) {
      onStepChange(-1);
    }
  };

  // Synchronized Zoom & Pan state across SimulationBar and TopologyCanvas
  const [zoom, setZoom] = useState<number>(1.0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(3.0, Math.round((prev + 0.25) * 100) / 100));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(0.5, Math.round((prev - 0.25) * 100) / 100));
  }, []);

  const handleZoomReset = useCallback(() => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  }, []);

  const activeStep = currentStepIndex >= 0 && currentStepIndex < steps.length
    ? steps[currentStepIndex]
    : undefined;

  return (
    <div
      ref={rootRef}
      className={`rnlv-root ${className} ${isFullscreen ? 'rnlv-fullscreen' : ''}`}
      data-theme={theme}
      data-testid="rnlv-root"
      data-fullscreen={isFullscreen ? 'true' : 'false'}
    >
      <SimulationBar
        title={labData.title}
        description={labData.description}
        downloadUrl={labData.downloadUrl}
        steps={steps}
        currentStepIndex={currentStepIndex}
        isAnimating={isAnimating}
        playbackSpeed={playbackSpeed}
        onSpeedChange={setPlaybackSpeed}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        language={language}
        onLanguageChange={handleLanguageChange}
        onStepNext={handleStepNext}
        onReset={handleReset}
        zoom={zoom}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onZoomReset={handleZoomReset}
        variants={labData.variants}
        activeVariant={activeVariant}
        onVariantChange={handleVariantChange}
      />

      <div className="rnlv-main-container">
        <TopologyCanvas
          devices={currentDevices}
          links={labData.links}
          selectedDevice={currentSelectedDevice}
          onSelectDevice={handleDeviceSelect}
          onDeviceMove={handleDeviceMove}
          activeStep={activeStep}
          linkStatusOverrides={linkStatusOverrides}
          animationProgress={activeStep ? animationProgress : 0}
          isPacketAnimating={isAnimating}
          onPacketClick={handlePacketClick}
          language={language}
          zoom={zoom}
          onZoomChange={setZoom}
          pan={pan}
          onPanChange={setPan}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomReset={handleZoomReset}
          vlans={labData.vlans}
          activeVlanFilter={activeVlanFilter}
          onVlanFilterChange={onVlanFilterChange}
          showVlanLegend={showVlanLegend}
        />

        {/* Interactive Splitter Handle for Resizing CLI Inspector */}
        <div
          className={`rnlv-resizer-handle ${isResizing ? 'is-resizing' : ''}`}
          onMouseDown={handleResizerPointerDown}
          onPointerDown={handleResizerPointerDown}
          data-testid="inspector-resizer"
          title="Drag to resize inspector width"
          role="separator"
          aria-orientation="vertical"
          aria-valuenow={inspectorWidth}
          aria-valuemin={300}
          aria-valuemax={850}
        />

        <DeviceInspector
          device={currentSelectedDevice}
          syslogs={syslogs}
          language={language}
          width={inspectorWidth}
          activeTab={inspectorTab}
          onTabChange={(tab) => setInspectorTab(tab as DeviceInspectorTab)}
          activeStep={activeStep}
          devices={currentDevices}
          links={labData.links}
          operationalState={
            currentSelectedDevice
              ? deviceOperationalStates[currentSelectedDevice.id] || []
              : []
          }
          operationalStates={deviceOperationalStates}
        />
      </div>
    </div>
  );
};
