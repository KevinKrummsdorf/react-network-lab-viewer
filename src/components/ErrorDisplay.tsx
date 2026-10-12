import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorDisplayProps {
  error: string;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({ error }) => {
  return (
    <div className="rnlv-error-container" data-testid="rnlv-error-display">
      <div className="rnlv-error-card">
        <div className="rnlv-error-header">
          <AlertTriangle size={20} />
          <span>Network Lab Scenario Validation Error</span>
        </div>
        <p style={{ margin: '0 0 12px 0', fontSize: '0.875rem' }}>
          The provided lab scenario JSON fails topology schema or referential integrity constraints:
        </p>
        <pre className="rnlv-error-message">{error}</pre>
      </div>
    </div>
  );
};
