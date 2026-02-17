import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Sparkles, Lightbulb, Clock, MapPin, Compass,
  BookOpen, Loader, AlertCircle, ChevronRight,
} from 'lucide-react';
import { fadeIn, modalContent } from '../../utils/motion';

/**
 * Beautiful modal that displays AI-generated cultural context
 * for artifacts and places.
 *
 * @param {{ isOpen: boolean, onClose: () => void, data: object|null, loading: boolean, error: string|null, itemName: string }} props
 */
export default function CulturalContextModal({
  isOpen,
  onClose,
  data,
  loading = false,
  error = null,
  itemName = '',
}) {
  const [expandedFact, setExpandedFact] = useState(null);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          {...fadeIn}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <motion.div
            {...fadeIn}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Content */}
          <motion.div
            {...modalContent}
            className="relative w-full max-w-xl bg-[var(--surface)] backdrop-blur-2xl border border-[var(--glass-border)] rounded-2xl shadow-2xl max-h-[85vh] overflow-hidden flex flex-col"
          >
            {/* ── Gradient Header ── */}
            <div className="relative px-6 py-5 bg-gradient-to-r from-purple-600/20 via-indigo-500/15 to-cyan-500/10 border-b border-[var(--glass-border)]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white shadow-lg shadow-purple-500/25">
                  <Sparkles size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-bold text-[var(--text)] truncate">
                    {itemName || 'Cultural Context'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                    <Sparkles size={10} /> AI-powered cultural insights
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* ── Body ── */}
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {/* Loading State */}
              {loading && (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                  <div className="relative">
                    <div className="absolute inset-0 rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 animate-pulse" />
                    <div className="relative p-4 rounded-full bg-gradient-to-br from-purple-500/20 to-indigo-500/20 border border-purple-500/30">
                      <Loader size={28} className="animate-spin text-purple-400" />
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-[var(--text)]">Generating insights...</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">Tripee AI is analyzing cultural context</p>
                  </div>
                </div>
              )}

              {/* Error State */}
              {error && !loading && (
                <div className="flex flex-col items-center py-8 gap-3">
                  <div className="p-3 rounded-full bg-red-500/10 border border-red-500/20">
                    <AlertCircle size={24} className="text-red-400" />
                  </div>
                  <p className="text-sm text-red-300 text-center">{error}</p>
                </div>
              )}

              {/* Success — Rich Content */}
              {data && !loading && !error && (
                <>
                  {/* Period Badge */}
                  {data.period && (
                    <div className="flex items-center gap-2">
                      <Clock size={14} className="text-amber-400" />
                      <span className="px-3 py-1 text-xs font-semibold rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/20">
                        {data.period}
                      </span>
                    </div>
                  )}

                  {/* Significance */}
                  {data.significance && (
                    <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20">
                      <div className="flex items-center gap-2 mb-2">
                        <BookOpen size={14} className="text-indigo-400" />
                        <span className="text-xs font-semibold text-indigo-300 uppercase tracking-wider">Significance</span>
                      </div>
                      <p className="text-sm text-[var(--text)] leading-relaxed">
                        {data.significance}
                      </p>
                    </div>
                  )}

                  {/* Fun Facts */}
                  {data.funFacts?.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Lightbulb size={14} className="text-yellow-400" />
                        <span className="text-xs font-semibold text-yellow-300 uppercase tracking-wider">Fun Facts</span>
                      </div>
                      <div className="space-y-2">
                        {data.funFacts.map((fact, i) => (
                          <motion.button
                            key={i}
                            onClick={() => setExpandedFact(expandedFact === i ? null : i)}
                            className="w-full text-left p-3 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)] hover:border-yellow-500/30 transition-all group"
                          >
                            <div className="flex items-start gap-3">
                              <span className="shrink-0 w-6 h-6 rounded-full bg-yellow-500/15 text-yellow-400 flex items-center justify-center text-xs font-bold mt-0.5">
                                {i + 1}
                              </span>
                              <p className={`text-sm text-[var(--text-secondary)] leading-relaxed flex-1 ${
                                expandedFact === i ? '' : 'line-clamp-2'
                              }`}>
                                {fact}
                              </p>
                              <ChevronRight
                                size={14}
                                className={`shrink-0 mt-1 text-[var(--text-muted)] transition-transform ${
                                  expandedFact === i ? 'rotate-90' : ''
                                }`}
                              />
                            </div>
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Visit Tips */}
                  {data.visitTips && (
                    <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/20">
                      <div className="flex items-center gap-2 mb-2">
                        <Compass size={14} className="text-emerald-400" />
                        <span className="text-xs font-semibold text-emerald-300 uppercase tracking-wider">Visit Tips</span>
                      </div>
                      <p className="text-sm text-[var(--text)] leading-relaxed">
                        {data.visitTips}
                      </p>
                    </div>
                  )}

                  {/* Related Topics */}
                  {data.relatedTopics?.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <MapPin size={14} className="text-cyan-400" />
                        <span className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">Related Topics</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {data.relatedTopics.map((topic, i) => (
                          <span
                            key={i}
                            className="px-3 py-1.5 text-xs font-medium rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Raw fallback */}
                  {data.raw && !data.significance && (
                    <div className="p-4 rounded-xl bg-[var(--glass-bg)] border border-[var(--glass-border)]">
                      <p className="text-sm text-[var(--text)] whitespace-pre-wrap leading-relaxed">
                        {data.raw}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-[var(--glass-border)] flex items-center justify-between">
              <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-1">
                <Sparkles size={8} /> Powered by Tripee AI
              </span>
              <button
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-medium rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text)] hover:border-[var(--primary)]/40 transition-all"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
