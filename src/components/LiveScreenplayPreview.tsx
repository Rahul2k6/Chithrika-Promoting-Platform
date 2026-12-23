import { RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type BlockType =
  | 'heading'
  | 'action'
  | 'character'
  | 'parenthetical'
  | 'dialogue'
  | 'transition';

interface ScriptBlock {
  type: BlockType;
  text: string;
}

const SCREENPLAY_SCENES: {
  id: string;
  label: string;
  draft: string;
  blocks: ScriptBlock[];
}[] = [
  {
    id: 'scene-14',
    label: 'Scene 14',
    draft: 'Draft 03',
    blocks: [
      { type: 'heading', text: 'INT. OBSERVATORY HALL — NIGHT' },
      {
        type: 'action',
        text: 'Rain hammers arched glass. A single tungsten lamp carves amber light across wet stone tiles.',
      },
      { type: 'character', text: 'ANANYA' },
      { type: 'parenthetical', text: '(studying the wireless monitor)' },
      {
        type: 'dialogue',
        text: 'Keep the local master rolling. Nobody calls cut until the thunder clears.',
      },
      {
        type: 'action',
        text: 'Lightning splits the sky outside. The slate flashes bright gold.',
      },
      { type: 'transition', text: 'CUT TO:' },
    ],
  },
  {
    id: 'scene-22',
    label: 'Scene 22',
    draft: 'Draft 03',
    blocks: [
      { type: 'heading', text: 'EXT. RIDGE OVERLOOK — DAWN' },
      {
        type: 'action',
        text: 'Mist drifts below a concrete wall. No towers. No signal bars. Only a camera and a notebook.',
      },
      { type: 'character', text: 'ARJUN' },
      { type: 'parenthetical', text: '(quietly, smiling)' },
      {
        type: 'dialogue',
        text: 'We didn’t need a studio lot. Just a story worth waking up before sunrise for.',
      },
      { type: 'transition', text: 'FADE OUT.' },
    ],
  },
];

function getBlockClasses(type: BlockType, compact: boolean): string {
  switch (type) {
    case 'heading':
      return compact
        ? 'font-mono text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#FAF8F4]'
        : 'font-mono text-[11.5px] font-medium uppercase tracking-[0.08em] text-[#FAF8F4]';
    case 'action':
      return compact
        ? 'font-mono text-[10.5px] leading-[1.6] text-[#C8C1B4]'
        : 'font-mono text-[11.5px] leading-[1.65] text-[#C8C1B4]';
    case 'character':
      return compact
        ? 'pl-[28%] pt-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#C9AC77]'
        : 'pl-[32%] pt-1.5 font-mono text-[11.5px] font-medium uppercase tracking-[0.1em] text-[#C9AC77]';
    case 'parenthetical':
      return compact
        ? 'pl-[18%] font-mono text-[10px] italic text-[#938C80]'
        : 'pl-[22%] font-mono text-[11px] italic text-[#938C80]';
    case 'dialogue':
      return compact
        ? 'pl-[12%] pr-[6%] font-mono text-[10.5px] leading-[1.58] text-[#EFEAE1]'
        : 'pl-[16%] pr-[12%] font-mono text-[11.5px] leading-[1.62] text-[#EFEAE1]';
    case 'transition':
      return compact
        ? 'pt-1 text-right font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#E5CFA0]'
        : 'pt-1.5 text-right font-mono text-[11px] uppercase tracking-[0.1em] text-[#E5CFA0]';
  }
}

interface LiveScreenplayPreviewProps {
  compact?: boolean;
  className?: string;
}

/**
 * Live typewriter preview formatted to industry screenplay conventions:
 * Scene headings, action lines, centered character cues, parentheticals,
 * indented dialogue, and right-aligned transitions.
 */
export function LiveScreenplayPreview({
  compact = false,
  className = '',
}: LiveScreenplayPreviewProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [runKey, setRunKey] = useState(0);

  const scene = SCREENPLAY_SCENES[sceneIdx];

  const totalChars = useMemo(
    () => scene.blocks.reduce((sum, b) => sum + b.text.length, 0),
    [scene]
  );

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setProgress(totalChars);
      return;
    }

    setProgress(0);
    let current = 0;
    let timer: number | undefined;
    let pauseTimer: number | undefined;

    const tick = () => {
      if (current < totalChars) {
        current += 1;
        setProgress(current);
        // Natural typewriter pacing — quicker mid-word, subtle beat at sentence stops
        const nextDelay = current % 17 === 0 ? 58 : 26;
        timer = window.setTimeout(tick, nextDelay);
      } else {
        // Hold finished formatted page, then smoothly restart
        pauseTimer = window.setTimeout(() => {
          current = 0;
          setProgress(0);
          timer = window.setTimeout(tick, 420);
        }, 3200);
      }
    };

    timer = window.setTimeout(tick, 280);

    return () => {
      if (timer) window.clearTimeout(timer);
      if (pauseTimer) window.clearTimeout(pauseTimer);
    };
  }, [sceneIdx, totalChars, runKey]);

  const renderedBlocks = useMemo(() => {
    let remaining = progress;
    const output: {
      type: BlockType;
      visible: string;
      isCursorHere: boolean;
    }[] = [];

    for (let i = 0; i < scene.blocks.length; i += 1) {
      const block = scene.blocks[i];
      if (remaining <= 0) break;

      if (remaining >= block.text.length) {
        const isLastComplete =
          remaining === block.text.length && i === scene.blocks.length - 1;
        output.push({
          type: block.type,
          visible: block.text,
          isCursorHere: isLastComplete,
        });
        remaining -= block.text.length;
      } else {
        output.push({
          type: block.type,
          visible: block.text.slice(0, remaining),
          isCursorHere: true,
        });
        remaining = 0;
      }
    }

    return output;
  }, [scene, progress]);

  const activeBlockType =
    renderedBlocks.length > 0
      ? renderedBlocks[renderedBlocks.length - 1].type
      : 'heading';

  const formatLabels: Record<BlockType, string> = {
    heading: 'Scene Heading',
    action: 'Action',
    character: 'Character',
    parenthetical: 'Parenthetical',
    dialogue: 'Dialogue',
    transition: 'Transition',
  };

  return (
    <div
      className={`flex h-full flex-col justify-between bg-[#0B0A08] text-[#F5F2EC] ${
        compact ? 'p-4' : 'border border-[#25211C] p-6'
      } ${className}`}
    >
      {/* Top screenplay format header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#25211C] pb-2.5 text-[10.5px] text-[#938C80]">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[#C9AC77]">{scene.label}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{formatLabels[activeBlockType]}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {!compact &&
            SCREENPLAY_SCENES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSceneIdx(idx)}
                className={`px-2 py-0.5 font-mono text-[10px] transition-colors ${
                  idx === sceneIdx
                    ? 'bg-[#C9AC77] text-[#070605]'
                    : 'text-[#938C80] hover:text-[#FAF8F4]'
                }`}
              >
                {s.label}
              </button>
            ))}
          <button
            type="button"
            aria-label="Replay screenplay typing animation"
            onClick={() => setRunKey((k) => k + 1)}
            className="inline-flex h-6 w-6 items-center justify-center text-[#938C80] transition-colors hover:text-[#C9AC77]"
          >
            <RotateCcw className="h-3 w-3 stroke-[1.75]" />
          </button>
        </div>
      </div>

      {/* Live formatted screenplay sheet */}
      <div
        className={`my-auto flex-1 overflow-hidden ${
          compact ? 'space-y-2.5 py-3.5' : 'space-y-3 py-4'
        }`}
      >
        {renderedBlocks.map((b, i) => (
          <p key={`${scene.id}-${i}`} className={getBlockClasses(b.type, compact)}>
            {b.visible}
            {b.isCursorHere && (
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-[1.05em] w-[6px] translate-y-[2px] animate-pulse bg-[#C9AC77]"
              />
            )}
          </p>
        ))}
        {renderedBlocks.length === 0 && (
          <p className={getBlockClasses('heading', compact)}>
            <span
              aria-hidden="true"
              className="inline-block h-[1.05em] w-[6px] translate-y-[2px] animate-pulse bg-[#C9AC77]"
            />
          </p>
        )}
      </div>

      {/* Quiet bottom status line */}
      <div className="flex items-center justify-between border-t border-[#25211C] pt-2.5 text-[10px] text-[#938C80]">
        <span>{scene.draft} · Live screenplay format</span>
        <span className="font-mono tabular text-[#C9AC77]">
          {Math.round((progress / totalChars) * 100)}%
        </span>
      </div>
    </div>
  );
}
