import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import {
  CiscoRouter,
  CiscoSwitch,
  CiscoMultilayerSwitch,
  CiscoServer,
  CiscoPC,
  CiscoFirewall
} from '../components/icons/cisco';

describe('Authentic Cisco SVG Icons', () => {
  it('renders CiscoRouter correctly', () => {
    const { container } = render(<CiscoRouter />);
    const svg = container.querySelector('svg.cisco-router');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', '0 0 64 64');
  });

  it('renders CiscoSwitch correctly', () => {
    const { container } = render(<CiscoSwitch />);
    const svg = container.querySelector('svg.cisco-switch');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', '0 0 64 64');
  });

  it('renders CiscoMultilayerSwitch correctly', () => {
    const { container } = render(<CiscoMultilayerSwitch />);
    const svg = container.querySelector('svg.cisco-multilayer-switch');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', '0 0 64 64');
  });

  it('renders CiscoServer correctly', () => {
    const { container } = render(<CiscoServer />);
    const svg = container.querySelector('svg.cisco-server');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', '0 0 64 64');
  });

  it('renders CiscoPC correctly', () => {
    const { container } = render(<CiscoPC />);
    const svg = container.querySelector('svg.cisco-pc');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', '0 0 64 64');
  });

  it('renders CiscoFirewall correctly', () => {
    const { container } = render(<CiscoFirewall />);
    const svg = container.querySelector('svg.cisco-firewall');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', '0 0 64 64');
  });
});
