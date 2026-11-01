import React from 'react';
import { StagedProduct } from '../../lib/yaml-importer/types';
import { Layers, ChevronRight, Check, X, AlertCircle } from 'lucide-react';

interface StagedImportBannerProps {
  queue: StagedProduct[];
  currentIndex: number;
  onSelectIndex: (index: number) => void;
  onClearQueue: () => void;
  onNext: () => void;
  savedProductIds?: string[];
}

export const StagedImportBanner: React.FC<StagedImportBannerProps> = ({
  queue,
  currentIndex,
  onSelectIndex,
  onClearQueue,
  onNext,
  savedProductIds = [],
}) => {
  if (!queue || queue.length === 0) return null;

  const current = queue[currentIndex] || queue[0];
  const total = queue.length;

  return (
    <div className="bg-gradient-to-r from-sawah-card via-sawah-sidebar to-sawah-card border border-sawah-cream/30 rounded-lg p-3.5 shadow-xl mb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-2.5 border-b border-sawah-border">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded bg-sawah-cream text-sawah-bg font-mono font-bold text-xs flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            <span>COMPOSE QUEUE</span>
          </div>
          <div>
            <span className="text-xs font-medium text-sawah-cream">
              Reviewing Staged Product {currentIndex + 1} of {total}
            </span>
            <span className="text-[11px] text-sawah-muted ml-2 font-mono">
              ({savedProductIds.length} saved)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {currentIndex < total - 1 && (
            <button
              type="button"
              onClick={onNext}
              className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1 hover:border-sawah-cream"
            >
              <span>Next Staged Product</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onClearQueue}
            title="Discard import queue"
            className="text-xs text-sawah-muted hover:text-red-400 p-1.5 rounded transition-colors flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear Queue</span>
          </button>
        </div>
      </div>

      {/* Product pills list */}
      <div className="flex items-center gap-2 overflow-x-auto pt-2.5 no-scrollbar">
        {queue.map((item, idx) => {
          const isActive = idx === currentIndex;
          const isSaved = savedProductIds.includes(item.id) || savedProductIds.includes(item.slug);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectIndex(idx)}
              className={`text-xs px-3 py-1.5 rounded-md flex items-center gap-2 shrink-0 transition-all font-mono ${
                isActive
                  ? 'bg-sawah-cream text-sawah-bg font-bold shadow-md'
                  : isSaved
                  ? 'bg-emerald-950/70 border border-emerald-700/80 text-emerald-300'
                  : 'bg-sawah-sidebar/80 border border-sawah-border text-sawah-muted hover:text-sawah-cream hover:border-sawah-muted'
              }`}
            >
              {isSaved ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <span className="opacity-70 text-[10px]">#{idx + 1}</span>
              )}
              <span className="truncate max-w-[150px]">{item.name}</span>
              <span className="text-[10px] uppercase opacity-75 font-sans px-1 rounded bg-black/20">
                {item.finish}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-2 pt-2 border-t border-sawah-border/50 text-[11px] text-sawah-muted flex items-center gap-2">
        <AlertCircle className="w-3 h-3 text-sawah-warning shrink-0" />
        <span>
          Populated into creation form. Attach high-resolution WebP photographs below, then click{' '}
          <strong className="text-sawah-cream font-medium">Save Product</strong>.
        </span>
      </div>
    </div>
  );
};
