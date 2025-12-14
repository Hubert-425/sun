
export enum TeamType {
  DREAM = 'DREAM',
  NIGHTMARE = 'NIGHTMARE',
  DRAW = 'DRAW',
}

export interface ControlScheme {
  cw: string; // Clockwise key
  ccw: string; // Counter-clockwise key
}

export interface MoveScheme {
  up: string;
  down: string;
  left: string;
  right: string;
}

export interface PlayerConfig {
  id: string; // unique id (e.g., 'dream-1')
  originalTeam: TeamType;
  originalIndex: number; // 0, 1, 2
  color: string;
  secondaryColor: string; // For the spiral pattern
  controls: ControlScheme | null; // Null for heads (who use moveScheme)
}

// Runtime state for a single ball
export interface BallEntity {
  config: PlayerConfig;
  angle: number; // Current angle relative to parent (radians)
  // Absolute position (calculated each frame)
  x: number;
  y: number;
  // Previous position for physics/trail calculation
  prevX?: number;
  prevY?: number;
}

export interface HeadState {
    x: number; 
    y: number; 
    vx: number; 
    vy: number;
    // New charge mechanic properties
    chargeStartTime: number; // Keep for legacy refs or init, but chargeProgress drives logic now
    chargeProgress: number; // 0.0 to 1.0
    isCharged: boolean; // True if charge is complete and waiting for input
    dashEndTime: number; // Timestamp when the dash speed boost ends
}

export type PowerUpStatus = 'HIDDEN' | 'SPAWNING' | 'ACTIVE' | 'DESPAWNING';

export interface PowerUpState {
    status: PowerUpStatus;
    x: number;
    y: number;
    stateStartTime: number; // Timestamp when the current status began
}

export interface GameState {
  dreamChain: BallEntity[];
  nightmareChain: BallEntity[];
  headPos: {
    dream: HeadState;
    nightmare: HeadState;
  };
  winner: TeamType | null;
  isPlaying: boolean;
  captureCooldownEnd: number; // Timestamp when cooldown ends
  gameStartTime: number;
  powerUp: PowerUpState;
  shields: {
      dream: boolean;
      nightmare: boolean;
  };
  shieldExpiration: {
      dream: number;
      nightmare: number;
  };
}
