import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { SupportedLanguage, translations } from '../i18n/translations';

interface ErrorDisplayProps {
  error: string;
  language?: SupportedLanguage;
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({ error, language = 'en' }) => {
  const t = translations[language] || translations.en;
  return (
    <div className="rnlv-error-container" data-testid="rnlv-error-display">
      <div className="rnlv-error-card">
        <div className="rnlv-error-header">
          <AlertTriangle size={20} />
          <span>{t.validationErrorTitle}</span>
        </div>
        <p style={{ margin: '0 0 12px 0', fontSize: '0.875rem' }}>
          {t.validationErrorDesc}
        </p>
        <pre className="rnlv-error-message">{error}</pre>
      </div>
    </div>
  );
};
