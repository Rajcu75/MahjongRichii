import React, { useState } from 'react';
import {
  AVALONIA_ANALYSIS,
  AVALONIA_SNIPPETS,
  STATE_MANAGEMENT_SECTIONS,
} from '../data/avaloniaDocs';
import { Check, Copy, X } from 'lucide-react';

interface ArchitectureDocsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type DocsTab = 'analysis' | 'state' | 'avalonia';

export const ArchitectureDocsModal: React.FC<ArchitectureDocsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [tab, setTab] = useState<DocsTab>('analysis');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = async (path: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked in sandboxed iframe
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="docs-modal-title"
    >
      <div
        className="w-full max-w-4xl h-[86vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-strong)',
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2
              id="docs-modal-title"
              className="font-display font-bold text-lg tracking-wide"
              style={{ color: 'var(--text-primary)' }}
            >
              Avalonia Analysis, MVVM State Management &amp; Desktop Code
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Synced with STATE_MANAGEMENT.md and /avalonia/AkagsiMahjong/ (.NET 8 Windows &amp; Linux).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Architecture Docs"
            className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="px-6 py-2.5 border-b flex items-center gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--bg-compass)',
            borderColor: 'var(--border-subtle)',
          }}
          role="tablist"
        >
          {(
            [
              { id: 'analysis', label: 'Avalonia Audit & Improvements' },
              { id: 'state', label: 'MVVM State Management' },
              { id: 'avalonia', label: 'Windows / Linux Avalonia Code' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className="h-9 px-4 rounded-lg border text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: active
                    ? 'var(--accent-primary)'
                    : 'var(--bg-panel)',
                  borderColor: active
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                  color: active
                    ? 'var(--accent-primary-text)'
                    : 'var(--text-primary)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
          {tab === 'analysis' &&
            AVALONIA_ANALYSIS.map((finding) => (
              <article
                key={finding.id}
                className="p-4 rounded-lg border flex flex-col gap-2"
                style={{
                  backgroundColor: 'var(--bg-compass)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3
                    className="text-sm font-bold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {finding.title}
                  </h3>
                  <span
                    className="text-xs font-mono-num font-bold shrink-0"
                    style={{
                      color:
                        finding.severity === 'High'
                          ? 'var(--accent-primary)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {finding.area} · {finding.severity} Impact
                  </span>
                </div>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <strong>Diagnosis:</strong> {finding.diagnosis}
                </p>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <strong>Refactored Solution:</strong> {finding.improvement}
                </p>
              </article>
            ))}

          {tab === 'state' && (
            <div className="flex flex-col gap-4">
              <pre
                className="p-4 rounded-lg border text-xs font-mono-num overflow-x-auto leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-compass)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >{`View (AXAML / React)  ──[ RelayCommand ]──▶  ViewModel (GameViewModel / SettingsViewModel)
        ▲                                                   │
        │ Dirty-Flag Slice / PropertyChanged                ▼ Pure Deterministic Engine
FramePacingScheduler (30/60/120/Uncapped) ◀──  GameStateSnapshot (Engine + Yaku + AI)`}</pre>

              {STATE_MANAGEMENT_SECTIONS.map((sec) => (
                <article
                  key={sec.title}
                  className="p-4 rounded-lg border flex flex-col gap-1.5"
                  style={{
                    backgroundColor: 'var(--bg-compass)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <h3
                    className="text-sm font-bold"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {sec.title}
                  </h3>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {sec.body}
                  </p>
                </article>
              ))}
            </div>
          )}

          {tab === 'avalonia' && (
            <div className="flex flex-col gap-4">
              <div
                className="p-3.5 rounded-lg border text-xs font-mono-num"
                style={{
                  backgroundColor: 'var(--bg-compass)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-secondary)',
                }}
              >
                <div style={{ color: 'var(--accent-primary)' }} className="font-bold mb-1">
                  Cross-Platform Build Commands (Windows &amp; Linux .NET 8)
                </div>
                <div>dotnet publish avalonia/AkagsiMahjong/AkagsiMahjong.csproj -c Release -r win-x64</div>
                <div>dotnet publish avalonia/AkagsiMahjong/AkagsiMahjong.csproj -c Release -r linux-x64</div>
              </div>

              {AVALONIA_SNIPPETS.map((snip) => (
                <div
                  key={snip.path}
                  className="rounded-lg border overflow-hidden"
                  style={{
                    backgroundColor: 'var(--bg-compass)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="px-4 py-2.5 border-b flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <div
                        className="text-xs font-mono-num font-bold truncate"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {snip.path}
                      </div>
                      <div
                        className="text-[11px] truncate"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {snip.summary}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(snip.path, snip.code)}
                      className="h-7 px-2.5 rounded border text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {copiedPath === snip.path ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <pre
                    className="p-4 text-xs font-mono-num overflow-x-auto leading-relaxed m-0"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <code>{snip.code}</code>
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
