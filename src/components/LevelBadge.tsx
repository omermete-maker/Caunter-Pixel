import React, { useEffect, useState } from 'react';
import { Award, Crown } from 'lucide-react';
import {
  LevelProgress,
  ProgressionState,
  getLevelProgress,
  getProgressionState,
  subscribeProgression,
} from '../shared/progression.ts';
import { GamePassStatus, getCachedGamePass, subscribeGamePass } from '../shared/gamePass.ts';

export function useProgression(): { state: ProgressionState; progress: LevelProgress } {
  const [state, setState] = useState<ProgressionState>(() => getProgressionState());
  const progress = getLevelProgress(state.totalXp);

  useEffect(() => {
    setState(getProgressionState());
    return subscribeProgression((next) => setState(next));
  }, []);

  return { state, progress };
}

interface LevelBadgeProps {
  compact?: boolean;
  showStats?: boolean;
}

export const LevelBadge: React.FC<LevelBadgeProps> = ({ compact = false, showStats = false }) => {
  const { state, progress } = useProgression();
  const [pass, setPass] = useState<GamePassStatus>(() => getCachedGamePass());
  const { rank } = progress;

  useEffect(() => {
    setPass(getCachedGamePass());
    return subscribeGamePass((next) => setPass(next));
  }, []);

  if (compact) {
    return (
      <div
        className="flex items-center gap-2 px-2 py-1 rounded border select-none shrink-0"
        style={{ backgroundColor: rank.bg, borderColor: rank.border }}
        title={`${rank.title} · ${progress.xpIntoLevel}/${progress.xpForNextLevel} XP`}
      >
        <div
          className="flex items-center justify-center w-6 h-6 rounded text-[11px] font-black font-mono-num bg-black/45 border"
          style={{ color: rank.color, borderColor: rank.border }}
        >
          {progress.level}
        </div>
        <div className="flex flex-col gap-0.5 min-w-[68px]">
          <div className="flex items-center justify-between gap-1.5 leading-none">
            <span className="text-[10px] font-bold uppercase tracking-wide flex items-center gap-1" style={{ color: rank.color }}>
              {rank.title}
              {pass.active && (
                <span className="px-1 py-0.5 rounded bg-amber-400/25 border border-amber-300/60 text-amber-200 text-[8px] font-black leading-none">
                  PASS
                </span>
              )}
            </span>
            <span className="text-[9px] font-mono-num text-slate-300">
              {progress.isMaxLevel ? 'MAX' : `${Math.round(progress.progress * 100)}%`}
            </span>
          </div>
          <div className="w-full h-1 bg-black/50 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.round(progress.progress * 100)}%`,
                backgroundColor: rank.color,
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="p-3 rounded-xl border flex flex-col gap-2"
      style={{ backgroundColor: rank.bg, borderColor: rank.border }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="w-10 h-10 rounded-lg bg-black/45 border flex flex-col items-center justify-center shrink-0"
            style={{ borderColor: rank.border }}
          >
            <span className="text-[8px] font-bold uppercase text-slate-400 leading-none">SV</span>
            <span className="font-display font-black text-lg font-mono-num leading-none" style={{ color: rank.color }}>
              {progress.level}
            </span>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 shrink-0" style={{ color: rank.color }} />
              <span className="text-sm font-bold tracking-wide" style={{ color: rank.color }}>
                {rank.title}
              </span>
              {pass.active && (
                <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300/60 text-amber-200 text-[9px] font-black">
                  <Crown className="w-2.5 h-2.5" />
                  2x PASS
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono-num text-slate-300">
              {progress.isMaxLevel
                ? `Maksimum Seviye · ${progress.totalXp.toLocaleString('tr-TR')} XP`
                : `${progress.xpIntoLevel.toLocaleString('tr-TR')} / ${progress.xpForNextLevel.toLocaleString('tr-TR')} XP`}
            </div>
          </div>
        </div>
        <span className="text-xs font-mono-num font-bold" style={{ color: rank.color }}>
          {Math.round(progress.progress * 100)}%
        </span>
      </div>

      <div className="w-full h-2 bg-black/50 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.round(progress.progress * 100)}%`,
            backgroundColor: rank.color,
          }}
        />
      </div>

      {showStats && (
        <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-white/10 text-center">
          <div>
            <div className="text-[9px] text-slate-400 uppercase">Leş</div>
            <div className="font-mono-num text-xs font-bold text-white">{state.stats.kills}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400 uppercase">Kafa</div>
            <div className="font-mono-num text-xs font-bold text-amber-300">{state.stats.headshots}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400 uppercase">Maç</div>
            <div className="font-mono-num text-xs font-bold text-sky-300">{state.stats.matchesPlayed}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-400 uppercase">Zafer</div>
            <div className="font-mono-num text-xs font-bold text-emerald-300">{state.stats.wins}</div>
          </div>
        </div>
      )}
    </div>
  );
};
