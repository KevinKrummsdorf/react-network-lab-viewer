import React, { useState } from 'react';
import { NetworkLabPlayer } from '../src';
import { campusScenario } from './mockData';
import { Moon, Sun, Code2, PlaySquare } from 'lucide-react';

export const App: React.FC = () => {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [inputMode, setInputMode] = useState<'object' | 'rawJson'>('object');
  const [rawJsonText, setRawJsonText] = useState<string>(
    JSON.stringify(campusScenario, null, 2)
  );

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100vw',
        backgroundColor: theme === 'dark' ? '#020617' : '#f8fafc',
        color: theme === 'dark' ? '#f8fafc' : '#0f172a',
        fontFamily: 'Inter, system-ui, sans-serif'
      }}
    >
      {/* Dev Sandbox Header */}
      <nav
        style={{
          borderBottom: theme === 'dark' ? '1px solid #1e293b' : '1px solid #e2e8f0',
          backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
          width: '100%'
        }}
      >
        <div
          className="max-w-[1600px] xl:max-w-[1800px] 2xl:max-w-[2000px] mx-auto w-full"
          style={{
            maxWidth: '1800px',
            margin: '0 auto',
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 24px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '1.2rem', fontWeight: 700, color: '#38bdf8' }}>
              ⚡ react-network-lab-viewer
            </span>
            <span
              style={{
                fontSize: '0.75rem',
                padding: '2px 8px',
                borderRadius: 9999,
                backgroundColor: theme === 'dark' ? '#1e293b' : '#f1f5f9',
                color: '#4abdac',
                border: '1px solid currentColor'
              }}
            >
              Dev Sandbox &amp; Component Rig
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* Input Mode Toggle */}
            <div
              style={{
                display: 'flex',
                backgroundColor: theme === 'dark' ? '#1e293b' : '#e2e8f0',
                borderRadius: 6,
                padding: 2
              }}
            >
              <button
                onClick={() => setInputMode('object')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 4,
                  border: 'none',
                  background: inputMode === 'object' ? '#0284c7' : 'transparent',
                  color: inputMode === 'object' ? '#fff' : 'inherit',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 600
                }}
              >
                <PlaySquare size={14} />
                Typed Object
              </button>
              <button
                onClick={() => setInputMode('rawJson')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 4,
                  border: 'none',
                  background: inputMode === 'rawJson' ? '#0284c7' : 'transparent',
                  color: inputMode === 'rawJson' ? '#fff' : 'inherit',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 600
                }}
              >
                <Code2 size={14} />
                Raw JSON String
              </button>
            </div>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 6,
                border: theme === 'dark' ? '1px solid #334155' : '1px solid #cbd5e1',
                backgroundColor: theme === 'dark' ? '#1e293b' : '#f1f5f9',
                color: 'inherit',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 500
              }}
            >
              {theme === 'dark' ? <Sun size={14} color="#facc15" /> : <Moon size={14} />}
              <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Sandbox Area - Centered for Ultra-Wide 21:9 Displays */}
      <div
        className="max-w-[1600px] xl:max-w-[1800px] 2xl:max-w-[2000px] mx-auto w-full"
        style={{
          maxWidth: '1800px',
          width: '100%',
          margin: '0 auto',
          flex: 1,
          display: 'flex',
          overflow: 'hidden',
          padding: 16,
          gap: 16
        }}
      >
        {inputMode === 'rawJson' && (
          <div
            style={{
              width: 380,
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
              border: theme === 'dark' ? '1px solid #1e293b' : '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 12
            }}
          >
            <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: 8 }}>
              Live JSON Schema Input Editor:
            </div>
            <textarea
              value={rawJsonText}
              onChange={(e) => setRawJsonText(e.target.value)}
              style={{
                flex: 1,
                width: '100%',
                backgroundColor: theme === 'dark' ? '#020617' : '#f8fafc',
                color: theme === 'dark' ? '#e2e8f0' : '#0f172a',
                fontFamily: 'ui-monospace, monospace',
                fontSize: '0.75rem',
                border: '1px solid #334155',
                borderRadius: 4,
                padding: 8,
                resize: 'none'
              }}
            />
          </div>
        )}

        <div style={{ flex: 1, height: '100%', display: 'flex', minWidth: 0 }}>
          <NetworkLabPlayer
            scenario={inputMode === 'object' ? campusScenario : rawJsonText}
            theme={theme}
          />
        </div>
      </div>
    </div>
  );
};
