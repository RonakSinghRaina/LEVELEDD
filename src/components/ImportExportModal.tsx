import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Download, Loader2, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGames } from '../context/GamesContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL, SPRING_MODAL } from '../lib/motion';
import type { GameFormValues, ImportAnalysis } from '../types/game';
import { analyzeImportJson, generateGameId, slugifyTitle } from '../utils/gameCalculations';

type ConflictStrategy = 'skip' | 'copy' | 'overwrite';

export function ImportExportModal() {
  const { isOwner } = useAuth();
  const {
    importExportOpen,
    setImportExportOpen,
    games,
    firestoreGames,
    importGamesBatch,
    showToast,
  } = useGames();
  const { prefersReducedMotion } = useMotionPreferences();

  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<ConflictStrategy>('skip');
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!importExportOpen) {
      setAnalysis(null);
      setParseError(null);
      setStrategy('skip');
    }
  }, [importExportOpen]);

  useEffect(() => {
    if (!importExportOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !importing) {
        setImportExportOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [importExportOpen, importing, setImportExportOpen]);

  const handleExport = () => {
    const payload = {
      app: 'Leveled',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      totalGames: games.length,
      games,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leveled-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${games.length} games as JSON.`, 'success');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setAnalysis(null);

    try {
      const text = await file.text();
      const result = analyzeImportJson(text, firestoreGames);
      setAnalysis(result);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse JSON file.');
    }
  };

  const handleCommitImport = async () => {
    if (!analysis) return;
    setImporting(true);
    try {
      const existingSlugs = firestoreGames.map((g) => g.slug);
      const batchItems: {
        id: string;
        slug: string;
        values: GameFormValues;
        mode: 'create' | 'update';
      }[] = [];

      for (const entry of analysis.newGames) {
        const uniqueSlug = slugifyTitle(entry.slug || entry.title, existingSlugs);
        existingSlugs.push(uniqueSlug);
        batchItems.push({
          id: entry.id,
          slug: uniqueSlug,
          values: entry,
          mode: 'create',
        });
      }

      if (strategy === 'copy') {
        for (const conflict of analysis.conflicts) {
          const freshSlug = slugifyTitle(conflict.incoming.title, existingSlugs);
          existingSlugs.push(freshSlug);
          batchItems.push({
            id: generateGameId(freshSlug),
            slug: freshSlug,
            values: { ...conflict.incoming, isSample: false },
            mode: 'create',
          });
        }
      } else if (strategy === 'overwrite' && isOwner) {
        for (const conflict of analysis.conflicts) {
          batchItems.push({
            id: conflict.existing.id,
            slug: conflict.existing.slug,
            values: conflict.incoming,
            mode: 'update',
          });
        }
      }

      if (batchItems.length === 0) {
        showToast('No new entries to write with the selected strategy.', 'neutral');
        setImporting(false);
        return;
      }

      await importGamesBatch(batchItems);
      setImportExportOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import failed.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <AnimatePresence>
      {importExportOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-export-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.22, ease: EASE_EDITORIAL }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!importing) setImportExportOpen(false);
          }}
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }}
            transition={prefersReducedMotion ? { duration: 0.1 } : SPRING_MODAL}
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto border border-[#373936] bg-[#171717] p-6 space-y-6 shadow-[0_32px_72px_-20px_rgba(0,0,0,0.95)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#373936] pb-4">
              <div>
                <h2
                  id="import-export-title"
                  className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[-0.02em] text-[#F1EEE8]"
                >
                  Backup &amp; Restore Collection
                </h2>
                <p className="text-xs text-[#A7A29E] mt-0.5">
                  Export your complete Firestore collection as JSON or safely import a previous backup.
                </p>
              </div>
              <button
                type="button"
                disabled={importing}
                onClick={() => setImportExportOpen(false)}
                aria-label="Close modal"
                className="btn-tactile border border-[#373936] p-1.5 text-[#A7A29E] hover:border-[#8FA184] hover:text-[#F1EEE8] transition-colors cursor-pointer disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Export Section */}
            <section className="border border-[#373936] bg-[#222222] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE8]">
                  Export JSON Backup
                </h3>
                <p className="text-xs text-[#A7A29E] mt-0.5">
                  Includes all {games.length} {games.length === 1 ? 'game' : 'games'} with reviews, ratings, moments, and artwork URLs.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExport}
                className="btn-tactile inline-flex min-h-[40px] items-center justify-center gap-2 bg-[#8FA184] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#A4B59A] transition-colors shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download JSON</span>
              </button>
            </section>

            {/* Import Section */}
            <section className="space-y-4">
              <div>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F1EEE8]">
                  Import JSON Backup
                </h3>
                <p className="text-xs text-[#A7A29E] mt-0.5">
                  Files are validated and checked for duplicate IDs or slugs before anything is written to Firestore. Existing entries are never deleted.
                </p>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-[#373936] bg-[#222222] px-4 py-6 text-center hover:border-[#8FA184] transition-colors">
                <Upload className="h-5 w-5 text-[#8FA184]" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#F1EEE8]">
                  Choose a .json backup file to validate
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                />
              </label>

              <AnimatePresence>
                {parseError && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
                    className="border border-rose-500/35 bg-rose-950/35 p-4 text-xs text-rose-200 flex items-start gap-2.5"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                    <span>{parseError}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {analysis && (
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                    className="space-y-4 border border-[#373936] bg-[#222222] p-4"
                  >
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="border border-[#373936] bg-[#171717] p-3">
                        <p className="font-mono text-xl font-semibold text-[#8FA184]">
                          {analysis.newGames.length}
                        </p>
                        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E]">
                          New Games
                        </p>
                      </div>
                      <div className="border border-[#373936] bg-[#171717] p-3">
                        <p className="font-mono text-xl font-semibold text-[#F1EEE8]">
                          {analysis.conflicts.length}
                        </p>
                        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E]">
                          Conflicts
                        </p>
                      </div>
                      <div className="border border-[#373936] bg-[#171717] p-3">
                        <p className="font-mono text-xl font-semibold text-rose-300">
                          {analysis.invalidEntries.length}
                        </p>
                        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E]">
                          Invalid
                        </p>
                      </div>
                    </div>

                    {analysis.invalidEntries.length > 0 && (
                      <div className="space-y-1 text-xs text-rose-300">
                        <p className="font-medium">Invalid entries skipped automatically:</p>
                        <ul className="list-disc pl-5 space-y-0.5 text-rose-200/80">
                          {analysis.invalidEntries.slice(0, 5).map((inv) => (
                            <li key={inv.index}>
                              Row #{inv.index + 1}: {inv.reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysis.conflicts.length > 0 && (
                      <div className="space-y-3 border-t border-[#373936] pt-3">
                        <p className="text-xs font-medium text-[#8FA184]">
                          {analysis.conflicts.length} conflicting{' '}
                          {analysis.conflicts.length === 1 ? 'entry' : 'entries'} detected (matching ID, slug, or title):
                        </p>
                        <ul className="max-h-28 overflow-y-auto space-y-1 text-xs text-[#A7A29E]">
                          {analysis.conflicts.map((c, idx) => (
                            <li key={idx}>
                              &ldquo;{c.incoming.title}&rdquo; matches existing &ldquo;{c.existing.title}&rdquo; ({c.reason})
                            </li>
                          ))}
                        </ul>

                        <div className="space-y-2 pt-1">
                          <p className="text-xs font-medium text-[#F1EEE8]">
                            Choose conflict strategy:
                          </p>
                          {(
                            [
                              ['skip', 'Skip conflicts — import only brand-new entries (Safest)'],
                              ['copy', 'Import conflicts as separate new copies with fresh slugs'],
                              ...(isOwner
                                ? ([
                                    ['overwrite', 'Update matching existing entries with imported data'],
                                  ] as const)
                                : []),
                            ] as const
                          ).map(([val, label]) => (
                            <label
                              key={val}
                              className="flex items-center gap-2.5 text-xs text-[#F1EEE8]/85 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="conflict-strategy"
                                checked={strategy === val}
                                onChange={() => setStrategy(val)}
                                className="accent-[#8FA184]"
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        disabled={importing}
                        onClick={() => setAnalysis(null)}
                        className="btn-tactile border border-[#373936] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#A7A29E] hover:text-[#F1EEE8] transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        disabled={
                          importing ||
                          (analysis.newGames.length === 0 &&
                            (analysis.conflicts.length === 0 || strategy === 'skip'))
                        }
                        onClick={() => void handleCommitImport()}
                        className="btn-tactile inline-flex items-center gap-2 bg-[#8FA184] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#A4B59A] transition-colors cursor-pointer disabled:opacity-45"
                      >
                        {importing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{importing ? 'Importing to Firestore...' : 'Confirm Safe Import'}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
