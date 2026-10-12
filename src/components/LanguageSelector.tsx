import React, { useState, useRef, useEffect } from 'react';
import { SupportedLanguage } from '../i18n/translations';
import { FlagUK, FlagGermany } from './icons/flags';
import { ChevronDown } from 'lucide-react';

interface LanguageSelectorProps {
  currentLanguage: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  currentLanguage,
  onLanguageChange
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const languages: Array<{ code: SupportedLanguage; label: string; flag: React.ReactNode }> = [
    { code: 'en', label: 'English', flag: <FlagUK size={16} /> },
    { code: 'de', label: 'Deutsch', flag: <FlagGermany size={16} /> }
  ];

  const currentOption = languages.find((l) => l.code === currentLanguage) || languages[0];

  return (
    <div
      ref={containerRef}
      className="rnlv-lang-dropdown"
      data-testid="language-selector"
    >
      <button
        type="button"
        className="rnlv-lang-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        data-testid="language-dropdown-btn"
        title="Switch Language / Sprache wechseln"
      >
        <span className="rnlv-lang-flag">{currentOption.flag}</span>
        <span className="rnlv-lang-label">{currentOption.code.toUpperCase()}</span>
        <ChevronDown size={12} className={`rnlv-lang-arrow ${isOpen ? 'open' : ''}`} />
      </button>

      {isOpen && (
        <ul
          className="rnlv-lang-menu"
          role="listbox"
          data-testid="language-menu"
        >
          {languages.map((lang) => (
            <li
              key={lang.code}
              role="option"
              aria-selected={lang.code === currentLanguage}
              className={`rnlv-lang-item ${lang.code === currentLanguage ? 'active' : ''}`}
              onClick={() => {
                onLanguageChange(lang.code);
                setIsOpen(false);
              }}
              data-testid={`lang-option-${lang.code}`}
            >
              <span className="rnlv-lang-flag">{lang.flag}</span>
              <span className="rnlv-lang-name">{lang.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
