import React from 'react';
import { NetworkDevice, DeviceType } from '../types';
import {
  CiscoRouter,
  CiscoSwitch,
  CiscoMultilayerSwitch,
  CiscoServer,
  CiscoPC,
  CiscoFirewall
} from './icons/cisco';

export interface DeviceNodeProps {
  device: NetworkDevice;
  isSelected: boolean;
  isDragging: boolean;
  isDeviceDimmed: boolean;
  onPointerDown: (e: React.PointerEvent | React.MouseEvent, device: NetworkDevice) => void;
  onPointerUp: (e: React.PointerEvent | React.MouseEvent, device: NetworkDevice) => void;
  onPointerMove: (e: React.PointerEvent | React.MouseEvent) => void;
  onClick: (device: NetworkDevice) => void;
}

const renderDeviceIcon = (type: DeviceType) => {
  switch (type) {
    case 'router':
      return <CiscoRouter size={52} />;
    case 'switch':
      return <CiscoSwitch size={52} />;
    case 'multilayer-switch':
      return <CiscoMultilayerSwitch size={52} />;
    case 'server':
      return <CiscoServer size={52} />;
    case 'pc':
      return <CiscoPC size={52} />;
    case 'firewall':
      return <CiscoFirewall size={52} />;
    default:
      return <CiscoRouter size={52} />;
  }
};

export const DeviceNode: React.FC<DeviceNodeProps> = React.memo(({
  device,
  isSelected,
  isDragging,
  isDeviceDimmed,
  onPointerDown,
  onPointerUp,
  onPointerMove,
  onClick
}) => {
  return (
    <div
      className={`rnlv-device-node ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''} ${isDeviceDimmed ? 'is-vlan-dimmed' : ''}`}
      style={{
        left: `${device.x}%`,
        top: `${device.y}%`,
        opacity: isDeviceDimmed ? 0.25 : 1,
        transition: 'opacity 0.25s ease'
      }}
      onPointerDown={(e) => onPointerDown(e, device)}
      onPointerUp={(e) => onPointerUp(e, device)}
      onPointerMove={onPointerMove}
      onMouseDown={(e) => onPointerDown(e, device)}
      onMouseUp={(e) => onPointerUp(e, device)}
      onMouseMove={onPointerMove}
      onClick={() => onClick(device)}
      data-testid={`device-node-${device.id}`}
      role="button"
      tabIndex={0}
      aria-label={`${device.name} (${device.type})`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          onClick(device);
        }
      }}
    >
      <div className="rnlv-device-icon-wrapper">
        {renderDeviceIcon(device.type)}
      </div>
      <span className="rnlv-device-label">{device.name}</span>
    </div>
  );
});
