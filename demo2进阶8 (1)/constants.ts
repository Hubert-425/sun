
import { PlayerConfig, TeamType } from './types';

export const GAME_WIDTH = 1536; 
export const GAME_HEIGHT = 864; 
export const BALL_RADIUS = 18.0; 
export const CHAIN_DISTANCE = 63.0; 
// Reduced speeds to 75% of original
export const ROTATION_SPEED = 0.01171875; // Was 0.015625
export const MOVE_SPEED = 1.7578125; // Was 2.34375
export const CAPTURE_COOLDOWN_MS = 7000; 
export const DASH_MULTIPLIER = 5.0; 

// Game Mechanics Constants
export const GAME_DURATION_MS = 240000; // 4 Minutes
export const INITIAL_MAP_SCALE = 1.5; // Starts at 150% size
export const FINAL_MAP_SCALE = 0.75;   // Ends at 75% size

// PowerUp Constants
export const POWERUP_RADIUS = 28.0;
export const POWERUP_LIFETIME_MS = 30000; // Disappears after 30 seconds
export const POWERUP_APPEAR_MS = 1000; // 1 second appear animation
export const POWERUP_DISAPPEAR_MS = 1000; // 1 second disappear animation
export const SHIELD_DURATION_MS = 30000; // Shield lasts for 30 seconds

// PowerUp Spawn Schedule (in milliseconds from start)
// 30s, then every 1 minute (90s, 150s, 210s)
export const POWERUP_SPAWN_SCHEDULE = [
    30000,
    90000,
    150000,
    210000
];

// Dream Team Configuration (Saturated/Vibrant Pastel)
export const DREAM_TEAM_CONFIGS: PlayerConfig[] = [
  {
    id: 'dream-1',
    originalTeam: TeamType.DREAM,
    originalIndex: 0,
    color: '#ff8080', // More Saturated Red
    secondaryColor: '#ff4d4d', 
    controls: null, 
  },
  {
    id: 'dream-2',
    originalTeam: TeamType.DREAM,
    originalIndex: 1,
    color: '#ffaa66', // More Saturated Orange
    secondaryColor: '#ff8833', 
    controls: { cw: '1', ccw: '2' }, // Numpad 1, 2
  },
  {
    id: 'dream-3',
    originalTeam: TeamType.DREAM,
    originalIndex: 2,
    color: '#ffd440', // More Saturated Yellow
    secondaryColor: '#ffcc00', 
    controls: { cw: '8', ccw: '9' }, // Numpad 8, 9
  },
];

// Nightmare Team Configuration (Desaturated/Muted Purple)
export const NIGHTMARE_TEAM_CONFIGS: PlayerConfig[] = [
  {
    id: 'nightmare-1',
    originalTeam: TeamType.NIGHTMARE,
    originalIndex: 0,
    color: '#30203d', // Desaturated Deep Purple
    secondaryColor: '#201529', 
    controls: null, 
  },
  {
    id: 'nightmare-2',
    originalTeam: TeamType.NIGHTMARE,
    originalIndex: 1,
    color: '#594a6e', // Desaturated Medium Purple
    secondaryColor: '#453857', 
    controls: { cw: 'b', ccw: 'n' },
  },
  {
    id: 'nightmare-3',
    originalTeam: TeamType.NIGHTMARE,
    originalIndex: 2,
    color: '#806fa3', // Desaturated Light Purple
    secondaryColor: '#6a5a8a', 
    controls: { cw: 'o', ccw: 'p' },
  },
];
