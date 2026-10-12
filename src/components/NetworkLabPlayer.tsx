import React, { useState, useMemo, useEffect } from 'react';
import { NetworkLabPlayerProps, NetworkDevice, LinkStatus } from '../types';
import { parseLabScenario } from '../parser/labParser';
import { TopologyCanvas } from './TopologyCanvas';
import { DeviceInspector } from './DeviceInspector';
import { SimulationBar } from './SimulationBar';
import { ErrorDisplay } from './ErrorDisplay';
import '../theme/theme.css';

export const NetworkLabPlayer: React.FC<NetworkLabPlayerProps> = ({
  scenario,
  className = '',
  theme = 'dark',
  onStepChange,
  onDeviceSelect,
  onDeviceMove
}) => {
  // Parse input scenario
  const parseResult = useMemo(() => parseLabScenario(scenario), [scenario]);

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(-1);
  const [selectedDevice, setSelectedDevice] = useState<NetworkDevice | null>(null);
  const [linkStatusOverrides, setLinkStatusOverrides] = useState<Record<string, LinkStatus>>({});
  const [syslogs, setSyslogs] = useState<Array<{ deviceId: string; message: string }>>([]);
  const [devicePositions, setDevicePositions] = useState<Record<string, { x: number; y: number }>>({});

  // Reset internal state if scenario input changes
  useEffect(() => {
    setCurrentStepIndex(-1);
    setSelectedDevice(null);
    setLinkStatusOverrides({});
    setSyslogs([]);
    setDevicePositions({});
  }, [scenario]);

  const handleDeviceSelect = (device: NetworkDevice) => {
    setSelectedDevice(device);
    if (onDeviceSelect) {
      onDeviceSelect(device);
    }
  };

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
        <ErrorDisplay error={parseResult.error} />
      </div>
    );
  }

  const labData = parseResult.data;
  const steps = labData.steps || [];

  // Merge live dragged positions into devices
  const currentDevices = useMemo(() => {
    return labData.devices.map((device) => {
      const pos = devicePositions[device.id];
      if (pos) {
        return { ...device, x: pos.x, y: pos.y };
      }
      return device;
    });
  }, [labData.devices, devicePositions]);

  // Keep selectedDevice in sync with updated coordinates
  const currentSelectedDevice = useMemo(() => {
    if (!selectedDevice) return null;
    const found = currentDevices.find((d) => d.id === selectedDevice.id);
    return found || selectedDevice;
  }, [currentDevices, selectedDevice]);

  const handleStepNext = () => {
    const nextIndex = currentStepIndex + 1;
    if (nextIndex < steps.length) {
      const step = steps[nextIndex];
      setCurrentStepIndex(nextIndex);

      if (onStepChange) {
        onStepChange(nextIndex);
      }

      // Apply link status update if step specifies affectedLinkId & newLinkStatus
      if (step.affectedLinkId && step.newLinkStatus) {
        setLinkStatusOverrides((prev) => ({
          ...prev,
          [step.affectedLinkId!]: step.newLinkStatus!
        }));
      }

      // Append syslog entry if step provides consoleLog
      if (step.consoleLog) {
        setSyslogs((prev) => [...prev, step.consoleLog!]);
      }
    }
  };

  const handleReset = () => {
    setCurrentStepIndex(-1);
    setLinkStatusOverrides({});
    setSyslogs([]);
    if (onStepChange) {
      onStepChange(-1);
    }
  };

  const activeStep = currentStepIndex >= 0 && currentStepIndex < steps.length
    ? steps[currentStepIndex]
    : undefined;

  return (
    <div
      className={`rnlv-root ${className}`}
      data-theme={theme}
      data-testid="rnlv-root"
    >
      <SimulationBar
        title={labData.title}
        description={labData.description}
        downloadUrl={labData.downloadUrl}
        steps={steps}
        currentStepIndex={currentStepIndex}
        onStepNext={handleStepNext}
        onReset={handleReset}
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
        />

        <DeviceInspector
          device={currentSelectedDevice}
          syslogs={syslogs}
        />
      </div>
    </div>
  );
};
