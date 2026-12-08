import type { Level } from '../../core/types';
import { GameShell } from './GameShell';

export interface GameHeaderProps {
  title: string;
  titleColorClass?: string;
  level: Level;
  totalStars: number;
  onChangeLevel: (level: Level) => void;
  onRepeatPrompt?: () => void;
  onBackHome: () => void;
}

/**
 * Legacy wrapper preserved for compatibility; delegates to compact single-row GameShell header.
 */
export function GameHeader(props: GameHeaderProps) {
  return (
    <GameShell
      title={props.title}
      titleColorClass={props.titleColorClass}
      level={props.level}
      totalStars={props.totalStars}
      onChangeLevel={props.onChangeLevel}
      onRepeatPrompt={props.onRepeatPrompt}
      onBackHome={props.onBackHome}
      bgClassName="bg-transparent !h-auto"
    >
      {null}
    </GameShell>
  );
}
