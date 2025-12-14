
import React, { useEffect, useRef, useState } from 'react';
import { 
  GAME_WIDTH, 
  GAME_HEIGHT, 
  BALL_RADIUS, 
  CHAIN_DISTANCE, 
  ROTATION_SPEED, 
  MOVE_SPEED, 
  CAPTURE_COOLDOWN_MS,
  DASH_MULTIPLIER,
  DREAM_TEAM_CONFIGS,
  NIGHTMARE_TEAM_CONFIGS,
  POWERUP_RADIUS,
  SHIELD_DURATION_MS,
  GAME_DURATION_MS,
  INITIAL_MAP_SCALE,
  FINAL_MAP_SCALE,
  POWERUP_SPAWN_SCHEDULE,
  POWERUP_LIFETIME_MS,
  POWERUP_APPEAR_MS,
  POWERUP_DISAPPEAR_MS
} from '../constants';
import { TeamType, BallEntity, GameState, HeadState, PowerUpStatus } from '../types';
import ParticleTitle from './ParticleTitle';
import { audio } from '../utils/audio';

interface GameCanvasProps {
  onGameOver: (winner: TeamType, reason: 'TIMEOUT' | 'ELIMINATION') => void;
  gameActive: boolean;
  onRestart: () => void;
  onQuit?: () => void;
}

// Background Particle Interface
interface BgParticle {
    x: number;
    y: number;
    color: string;
    speed: number;
    size: number;
    // New physics: Disturbance Velocity (Inertia)
    dx: number;
    dy: number;
}

// Organic Bubble Particle for Game Effects
class Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    color: string;
    size: number;
    wobbleOffset: number;
    
    constructor(
        x: number, 
        y: number, 
        color: string, 
        vx?: number, 
        vy?: number, 
        speedMultiplier: number = 1,
        sizeScale: number = 1 
    ) {
        this.x = x;
        this.y = y;
        
        if (vx !== undefined && vy !== undefined) {
            this.vx = vx + (Math.random() - 0.5) * 1.5;
            this.vy = vy + (Math.random() - 0.5) * 1.5;
        } else {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 1.5 * speedMultiplier;
            this.vx = Math.cos(angle) * speed;
            this.vy = Math.sin(angle) * speed;
        }

        this.maxLife = 40 + Math.random() * 40; 
        this.life = this.maxLife;
        this.color = color;
        this.size = (4.5 + Math.random() * 9) * sizeScale; 
        this.wobbleOffset = Math.random() * 100;
    }

    update() {
        const time = Date.now() / 300;
        const turbScale = 0.05; 
        const freq = 0.005; 
        
        const turbX = Math.sin(this.y * freq + time) * turbScale;
        const turbY = Math.cos(this.x * freq + time) * turbScale;
        
        this.vx += turbX;
        this.vy += turbY;

        this.x += this.vx;
        this.y += this.vy;
        
        this.vx *= 0.95;
        this.vy *= 0.95;
        
        this.life--;
    }

    draw(ctx: CanvasRenderingContext2D) {
        if (this.size < 0.5 || this.life <= 0) return;
        
        ctx.globalAlpha = 1; 
        ctx.fillStyle = this.color;
        
        const dx = Math.round(this.x - this.size / 2);
        const dy = Math.round(this.y - this.size / 2);
        const s = Math.round(this.size);
        
        ctx.fillRect(dx, dy, s, s);
    }
}

// Color Utility Functions
const hexToRgb = (hex: string) => {
    const bigint = parseInt(hex.slice(1), 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return { r, g, b };
};

const rgbToHex = (r: number, g: number, b: number) => {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
};

const lerpColor = (start: string, end: string, amount: number) => {
    const s = hexToRgb(start);
    const e = hexToRgb(end);
    const r = Math.round(s.r + (e.r - s.r) * amount);
    const g = Math.round(s.g + (e.g - s.g) * amount);
    const b = Math.round(s.b + (e.b - s.b) * amount);
    return rgbToHex(r, g, b);
};

interface ExtendedGameState extends GameState {
    introEndTime: number;
    appearAnimEndTime: number;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ onGameOver, gameActive, onRestart, onQuit }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const keysPressed = useRef<Set<string>>(new Set());
  const particlesRef = useRef<Particle[]>([]);
  const lastTimeRef = useRef<number>(Date.now());
  const nextPowerUpIndexRef = useRef<number>(0);
  
  const [announcement, setAnnouncement] = useState<{
      text: string;
      dissipate: boolean;
      visible: boolean;
  }>({ text: '', dissipate: false, visible: false });
  
  const oneMinuteTriggered = useRef(false);
  const lastCountdownSecond = useRef(-1);

  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgParticlesRef = useRef<BgParticle[]>([]);
  
  const textureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const spherePointsRef = useRef<{x: number, y: number, z: number}[]>([]);

  const WORLD_WIDTH = GAME_WIDTH * INITIAL_MAP_SCALE;
  const WORLD_HEIGHT = GAME_HEIGHT * INITIAL_MAP_SCALE;

  const gameState = useRef<ExtendedGameState>({
    dreamChain: [],
    nightmareChain: [],
    headPos: {
      dream: { x: 100, y: GAME_HEIGHT / 2, vx: 0, vy: 0, chargeStartTime: 0, chargeProgress: 0, isCharged: false, dashEndTime: 0 },
      nightmare: { x: GAME_WIDTH - 100, y: GAME_HEIGHT / 2, vx: 0, vy: 0, chargeStartTime: 0, chargeProgress: 0, isCharged: false, dashEndTime: 0 },
    },
    winner: null,
    isPlaying: false,
    captureCooldownEnd: 0,
    gameStartTime: 0,
    powerUp: { status: 'HIDDEN', x: 0, y: 0, stateStartTime: 0 },
    shields: { dream: false, nightmare: false },
    shieldExpiration: { dream: 0, nightmare: 0 },
    introEndTime: 0, 
    appearAnimEndTime: 0 
  });

  const initGame = () => {
    const dreamHeadStart = { x: WORLD_WIDTH - 200, y: WORLD_HEIGHT / 2 };
    const nightmareHeadStart = { x: 200, y: WORLD_HEIGHT / 2 };

    const dreamChain: BallEntity[] = DREAM_TEAM_CONFIGS.map((config, index) => ({
      config: { ...config }, 
      angle: 0, 
      x: 0, 
      y: 0,
      prevX: 0,
      prevY: 0
    }));

    const nightmareChain: BallEntity[] = NIGHTMARE_TEAM_CONFIGS.map((config, index) => ({
      config: { ...config },
      angle: Math.PI, 
      x: 0, 
      y: 0,
      prevX: 0,
      prevY: 0
    }));

    const resolveInitialPositions = (chain: BallEntity[], headX: number, headY: number, angle: number) => {
         if(chain.length === 0) return;
         chain[0].x = headX;
         chain[0].y = headY;
         chain[0].angle = angle;
         chain[0].prevX = headX;
         chain[0].prevY = headY;
         
         for(let i=1; i<chain.length; i++) {
             const parent = chain[i-1];
             chain[i].angle = angle;
             chain[i].x = parent.x + Math.cos(angle) * CHAIN_DISTANCE;
             chain[i].y = parent.y + Math.sin(angle) * CHAIN_DISTANCE;
             chain[i].prevX = chain[i].x;
             chain[i].prevY = chain[i].y;
         }
    };

    resolveInitialPositions(dreamChain, dreamHeadStart.x, dreamHeadStart.y, 0);
    resolveInitialPositions(nightmareChain, nightmareHeadStart.x, nightmareHeadStart.y, Math.PI);

    const now = Date.now();
    const introDuration = 3000;
    const appearDuration = 2000;

    gameState.current = {
      dreamChain,
      nightmareChain,
      headPos: {
        dream: { x: dreamHeadStart.x, y: dreamHeadStart.y, vx: 0, vy: 0, chargeStartTime: 0, chargeProgress: 0, isCharged: false, dashEndTime: 0 },
        nightmare: { x: nightmareHeadStart.x, y: nightmareHeadStart.y, vx: 0, vy: 0, chargeStartTime: 0, chargeProgress: 0, isCharged: false, dashEndTime: 0 },
      },
      winner: null,
      isPlaying: true,
      captureCooldownEnd: 0,
      gameStartTime: now + introDuration, 
      introEndTime: now + introDuration, 
      appearAnimEndTime: now + appearDuration, 
      powerUp: { status: 'HIDDEN', x: 0, y: 0, stateStartTime: 0 },
      shields: { dream: false, nightmare: false },
      shieldExpiration: { dream: 0, nightmare: 0 },
    };
    
    particlesRef.current = [];
    nextPowerUpIndexRef.current = 0;
    lastTimeRef.current = now;
    
    setAnnouncement({ text: '', dissipate: false, visible: false });
    oneMinuteTriggered.current = false;
    lastCountdownSecond.current = -1;
    
    // Play Intro Sound & Music
    audio.playTeamAssemble();
    // Start with Calm music
    audio.setMusic('CALM');

    setTimeout(() => audio.playCountdown(), 0);
    setTimeout(() => audio.playCountdown(), 1000);
    setTimeout(() => audio.playCountdown(), 2000);
    setTimeout(() => audio.playCountdown(true), 3000); 
  };

  useEffect(() => {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = WORLD_WIDTH;
    bgCanvas.height = WORLD_HEIGHT;
    const bgCtx = bgCanvas.getContext('2d');
    
    if (bgCtx) {
        const gradient = bgCtx.createLinearGradient(0, 0, bgCanvas.width, bgCanvas.height);
        gradient.addColorStop(0, '#fbcfe8'); 
        gradient.addColorStop(1, '#f9a8d4'); 
        bgCtx.fillStyle = gradient;
        bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
    }
    bgCanvasRef.current = bgCanvas;

    const bgParticles: BgParticle[] = [];
    const numParticles = 3500 * (INITIAL_MAP_SCALE * INITIAL_MAP_SCALE); 
    
    const fluidColors = [
        'rgba(244, 114, 182, 0.35)', 
        'rgba(249, 168, 212, 0.35)', 
        'rgba(251, 207, 232, 0.40)', 
        'rgba(253, 164, 175, 0.35)', 
    ];

    for (let i = 0; i < numParticles; i++) {
        bgParticles.push({
            x: Math.random() * WORLD_WIDTH,
            y: Math.random() * WORLD_HEIGHT,
            color: fluidColors[Math.floor(Math.random() * fluidColors.length)],
            speed: (0.3 + Math.random() * 0.7) * 0.25, 
            size: Math.random() * 4.0 + 2.0,
            dx: 0, 
            dy: 0 
        });
    }
    bgParticlesRef.current = bgParticles;

    const tCanvas = document.createElement('canvas');
    tCanvas.width = WORLD_WIDTH;
    tCanvas.height = WORLD_HEIGHT;
    const tCtx = tCanvas.getContext('2d');
    if (tCtx) {
        const imageData = tCtx.createImageData(tCanvas.width, tCanvas.height);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 4) {
             const val = Math.random();
             if (val > 0.94) { 
                 data[i] = 244; data[i + 1] = 114; data[i + 2] = 182; data[i + 3] = 15; 
             } else {
                 data[i + 3] = 0;
             }
        }
        tCtx.putImageData(imageData, 0, 0);
    }
    textureCanvasRef.current = tCanvas;

    const spherePoints = [];
    const sphereCount = 1000;
    const phi = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < sphereCount; i++) {
        const y = 1 - (i / (sphereCount - 1)) * 2;
        const radius = Math.sqrt(1 - y * y);
        const theta = phi * i;

        const x = Math.cos(theta) * radius;
        const z = Math.sin(theta) * radius;
        spherePoints.push({ x, y, z });
    }
    spherePointsRef.current = spherePoints;

  }, []);

  useEffect(() => {
    if (gameActive) {
      initGame();
    } else {
        audio.stopAmbient(); 
        audio.stopMusic();
    }
    return () => {
        audio.stopAmbient();
        audio.stopMusic();
    };
  }, [gameActive]);

  useEffect(() => {
    const normalizeKey = (e: KeyboardEvent): string => {
        if (e.code === 'Numpad1' || e.key === '1') return '1';
        if (e.code === 'Numpad2' || e.key === '2') return '2';
        if (e.code === 'Numpad8' || e.key === '8') return '8';
        if (e.code === 'Numpad9' || e.key === '9') return '9';
        if (e.code === 'Digit1') return '1';
        if (e.code === 'Digit2') return '2';
        if (e.code === 'Digit8') return '8';
        if (e.code === 'Digit9') return '9';
        if (e.code === 'Numpad7') return '7';
        if (e.code === 'Numpad4') return '4';
        if (e.code === 'Numpad6') return '6';
        if (e.code === 'Digit7') return '7';
        if (e.code === 'Digit4') return '4';
        if (e.code === 'Digit6') return '6';
        return e.key.toLowerCase();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current.add(normalizeKey(e));
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(normalizeKey(e));
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const getChargeTimeNeeded = (chainLength: number) => {
      const count = Math.min(Math.max(1, chainLength), 5);
      return 1000 + (count - 1) * 250;
  };

  const updatePhysics = () => {
    const state = gameState.current;
    if (!state.isPlaying) return;
    const now = Date.now();
    const dt = now - lastTimeRef.current;
    lastTimeRef.current = now;

    const elapsedGameTime = Math.max(0, now - state.gameStartTime);
    const remainingTime = GAME_DURATION_MS - elapsedGameTime;
    
    // --- AMBIENT SOUND & MUSIC LOGIC ---
    const dreamCount = state.dreamChain.length;
    const nightmareCount = state.nightmareChain.length;
    
    // Music Switch Logic
    if (nightmareCount > dreamCount) {
        audio.setMusic('DARK');
        // Nightmare winning - Heartbeat
        const level = (nightmareCount - 3) / 3; 
        audio.startHeartbeat(Math.max(0, level));
    } else if (dreamCount > nightmareCount) {
        audio.setMusic('BRIGHT');
        // Dream winning - Birds
        const level = (dreamCount - 3) / 3;
        audio.startBirds(Math.max(0, level));
    } else {
        // Equal
        audio.setMusic('CALM');
        audio.stopAmbient();
    }

    // --- GAME END LOGIC ---
    if (remainingTime <= 0) {
        state.isPlaying = false;
        audio.stopAmbient();
        audio.stopMusic();
        if (state.dreamChain.length > state.nightmareChain.length) {
            state.winner = TeamType.DREAM;
            audio.playDreamWin();
            onGameOver(TeamType.DREAM, 'TIMEOUT');
        } else if (state.nightmareChain.length > state.dreamChain.length) {
            state.winner = TeamType.NIGHTMARE;
            audio.playNightmareWin();
            onGameOver(TeamType.NIGHTMARE, 'TIMEOUT');
        } else {
            state.winner = TeamType.DRAW;
            audio.playDraw();
            onGameOver(TeamType.DRAW, 'TIMEOUT');
        }
        return;
    }

    // --- ANNOUNCEMENTS ---
    if (remainingTime <= 60000 && !oneMinuteTriggered.current) {
        oneMinuteTriggered.current = true;
        setAnnouncement({ text: '最后一分钟！', dissipate: false, visible: true });
        audio.playAlert();
        
        setTimeout(() => {
            setAnnouncement(prev => ({ ...prev, dissipate: true })); 
            setTimeout(() => {
                setAnnouncement(prev => ({ ...prev, visible: false, dissipate: false }));
            }, 2000);
        }, 5000);
    } 
    
    if (remainingTime <= 10000 && remainingTime > 0) {
        const seconds = Math.ceil(remainingTime / 1000);
        if (seconds !== lastCountdownSecond.current) {
            lastCountdownSecond.current = seconds;
            
            const willDissipate = seconds === 1;
            
            setAnnouncement({ text: seconds.toString(), dissipate: false, visible: true });
            audio.playCountdown(seconds <= 3); 

            if (willDissipate) {
                setTimeout(() => {
                   setAnnouncement(prev => ({ ...prev, dissipate: true })); 
                   setTimeout(() => {
                        setAnnouncement(prev => ({ ...prev, visible: false })); 
                   }, 1000);
                }, 1000); 
            }
        }
    } 

    const timeProgress = Math.min(1, elapsedGameTime / GAME_DURATION_MS);
    const currentScale = INITIAL_MAP_SCALE - (INITIAL_MAP_SCALE - FINAL_MAP_SCALE) * timeProgress;
    const playableWidth = GAME_WIDTH * currentScale;
    const playableHeight = GAME_HEIGHT * currentScale;
    const mapMinX = (WORLD_WIDTH - playableWidth) / 2;
    const mapMaxX = mapMinX + playableWidth;
    const mapMinY = (WORLD_HEIGHT - playableHeight) / 2;
    const mapMaxY = mapMinY + playableHeight;

    if (state.shields.dream && state.shieldExpiration.dream > 0 && now > state.shieldExpiration.dream) state.shields.dream = false;
    if (state.shields.nightmare && state.shieldExpiration.nightmare > 0 && now > state.shieldExpiration.nightmare) state.shields.nightmare = false;

    const capturePrevPositions = (chain: BallEntity[]) => {
        chain.forEach(ball => { ball.prevX = ball.x; ball.prevY = ball.y; });
    };
    capturePrevPositions(state.dreamChain);
    capturePrevPositions(state.nightmareChain);

    if (now >= state.gameStartTime) {
        if (nextPowerUpIndexRef.current < POWERUP_SPAWN_SCHEDULE.length) {
            const nextSpawnTime = POWERUP_SPAWN_SCHEDULE[nextPowerUpIndexRef.current];
            if (elapsedGameTime >= nextSpawnTime) {
                nextPowerUpIndexRef.current++;
                
                const h1 = state.headPos.dream;
                const h2 = state.headPos.nightmare;
                const mx = (h1.x + h2.x) / 2;
                const my = (h1.y + h2.y) / 2;
                const dx = h2.x - h1.x;
                const dy = h2.y - h1.y;
                let px = -dy; let py = dx;
                const len = Math.sqrt(px*px + py*py);
                if (len < 0.001) { px = 0; py = 1; } else { px /= len; py /= len; }
                const padding = POWERUP_RADIUS + 80;
                const spawnMinX = mapMinX + padding; const spawnMaxX = mapMaxX - padding;
                const spawnMinY = mapMinY + padding; const spawnMaxY = mapMaxY - padding;
                
                let spawnX = WORLD_WIDTH / 2;
                let spawnY = WORLD_HEIGHT / 2;

                state.powerUp.x = spawnX;
                state.powerUp.y = spawnY;
                state.powerUp.status = 'SPAWNING';
                state.powerUp.stateStartTime = now;
                audio.playPowerUpSpawn();
            }
        }
    }

    if (state.powerUp.status === 'SPAWNING') {
        if (now >= state.powerUp.stateStartTime + POWERUP_APPEAR_MS) {
            state.powerUp.status = 'ACTIVE';
            state.powerUp.stateStartTime = now;
        }
    } else if (state.powerUp.status === 'ACTIVE') {
        if (now >= state.powerUp.stateStartTime + POWERUP_LIFETIME_MS) {
            state.powerUp.status = 'DESPAWNING';
            state.powerUp.stateStartTime = now;
        }
    } else if (state.powerUp.status === 'DESPAWNING') {
        if (now >= state.powerUp.stateStartTime + POWERUP_DISAPPEAR_MS) {
            state.powerUp.status = 'HIDDEN';
        }
    }

    if (state.powerUp.status === 'ACTIVE') {
        const dreamHead = state.headPos.dream;
        const distToDream = Math.hypot(dreamHead.x - state.powerUp.x, dreamHead.y - state.powerUp.y);
        const nightmareHead = state.headPos.nightmare;
        const distToNightmare = Math.hypot(nightmareHead.x - state.powerUp.x, nightmareHead.y - state.powerUp.y);
        const COLLECTION_RADIUS = BALL_RADIUS + POWERUP_RADIUS;

        if (distToDream < COLLECTION_RADIUS) {
            state.powerUp.status = 'HIDDEN'; 
            state.shields.dream = true;
            state.shieldExpiration.dream = now + SHIELD_DURATION_MS; 
            for(let i=0; i<30; i++) particlesRef.current.push(new Particle(state.powerUp.x, state.powerUp.y, '#ffe4e6'));
            audio.playPowerUpCollect();
        } else if (distToNightmare < COLLECTION_RADIUS) {
            state.powerUp.status = 'HIDDEN';
            state.shields.nightmare = true;
            state.shieldExpiration.nightmare = now + SHIELD_DURATION_MS; 
            for(let i=0; i<30; i++) particlesRef.current.push(new Particle(state.powerUp.x, state.powerUp.y, '#a21caf'));
            audio.playPowerUpCollect();
        }
    }

    const getTeamSpeed = (chainLength: number) => {
        const extraMembers = Math.max(0, chainLength - 3);
        const reduction = extraMembers * 0.1;
        const multiplier = Math.max(0.2, 1.0 - reduction);
        return MOVE_SPEED * multiplier;
    };

    const getDashDuration = (chainLength: number) => {
        const count = Math.min(Math.max(1, chainLength), 5);
        return 100 + (count - 1) * 25;
    };

    const processHeadMovement = (
        headState: HeadState, 
        baseSpeed: number, 
        chainLength: number,
        inputs: { up: boolean, down: boolean, left: boolean, right: boolean }
    ) => {
        if (now < state.introEndTime) return;

        let dx = 0; let dy = 0;
        if (inputs.up) dy -= 1;
        if (inputs.down) dy += 1;
        if (inputs.left) dx -= 1;
        if (inputs.right) dx += 1;
        
        const hasInput = dx !== 0 || dy !== 0;
        const chargeTimeNeeded = getChargeTimeNeeded(chainLength);
        const wasCharged = headState.isCharged;

        if (hasInput) {
            if (headState.isCharged) {
                headState.isCharged = false;
                headState.dashEndTime = now + getDashDuration(chainLength);
                headState.chargeProgress = 0; 
                audio.playDash(); // Sound Effect
            } else {
                headState.chargeProgress -= dt / chargeTimeNeeded;
            }
        } else {
            if (now >= headState.dashEndTime) {
                headState.chargeProgress += dt / chargeTimeNeeded;
            }
        }

        headState.chargeProgress = Math.max(0, Math.min(1.0, headState.chargeProgress));
        
        if (headState.chargeProgress >= 1.0) {
            if (!wasCharged) audio.playChargeComplete(); 
            headState.isCharged = true;
        } else {
            headState.isCharged = false; 
        }

        let currentSpeed = baseSpeed;
        if (now < headState.dashEndTime) {
            currentSpeed *= DASH_MULTIPLIER;
        }

        if (dx !== 0 || dy !== 0) {
            const len = Math.sqrt(dx*dx + dy*dy);
            const moveX = (dx/len) * currentSpeed;
            const moveY = (dy/len) * currentSpeed;
            headState.x += moveX;
            headState.y += moveY;
        }

        headState.x = Math.max(mapMinX + BALL_RADIUS, Math.min(mapMaxX - BALL_RADIUS, headState.x));
        headState.y = Math.max(mapMinY + BALL_RADIUS, Math.min(mapMaxY - BALL_RADIUS, headState.y));
    };

    processHeadMovement(
        state.headPos.dream,
        getTeamSpeed(state.dreamChain.length),
        state.dreamChain.length,
        {
            up: keysPressed.current.has('arrowup'),
            down: keysPressed.current.has('arrowdown'),
            left: keysPressed.current.has('arrowleft'),
            right: keysPressed.current.has('arrowright')
        }
    );

    processHeadMovement(
        state.headPos.nightmare,
        getTeamSpeed(state.nightmareChain.length),
        state.nightmareChain.length,
        {
            up: keysPressed.current.has('w'),
            down: keysPressed.current.has('s'),
            left: keysPressed.current.has('a'),
            right: keysPressed.current.has('d')
        }
    );

    const prepareChain = (chain: BallEntity[], headX: number, headY: number) => {
        if (chain.length > 0) {
            chain[0].x = headX;
            chain[0].y = headY;
        }
        for (let i = 1; i < chain.length; i++) {
            const ball = chain[i];
            if (ball.config.controls && now >= state.introEndTime) {
                let delta = 0;
                if (keysPressed.current.has(ball.config.controls.cw.toLowerCase())) delta += ROTATION_SPEED;
                if (keysPressed.current.has(ball.config.controls.ccw.toLowerCase())) delta -= ROTATION_SPEED;
                if (delta !== 0) {
                    chain[i].angle += delta;
                    for (let j = i + 1; j < chain.length; j++) {
                        chain[j].angle += delta * 0.5;
                    }
                }
            }
        }
        for (let i = 1; i < chain.length; i++) {
            const parent = chain[i-1];
            chain[i].x = parent.x + Math.cos(chain[i].angle) * CHAIN_DISTANCE;
            chain[i].y = parent.y + Math.sin(chain[i].angle) * CHAIN_DISTANCE;
        }
    };

    prepareChain(state.dreamChain, state.headPos.dream.x, state.headPos.dream.y);
    prepareChain(state.nightmareChain, state.headPos.nightmare.x, state.headPos.nightmare.y);

    const ITERATIONS = 8;
    const resolveOverlap = (b1: BallEntity, b2: BallEntity) => {
        const dx = b2.x - b1.x; const dy = b2.y - b1.y;
        const distSq = dx*dx + dy*dy;
        const minDist = BALL_RADIUS * 2;
        if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq);
            const overlap = minDist - dist;
            let nx = 0; let ny = 0;
            if (dist > 0.01) { nx = dx / dist; ny = dy / dist; } else {
                const angle = Math.random() * Math.PI * 2;
                nx = Math.cos(angle); ny = Math.sin(angle);
            }
            const separation = overlap * 0.5;
            b1.x -= nx * separation; b1.y -= ny * separation;
            b2.x += nx * separation; b2.y += ny * separation;
        }
    };
    const resolveChainLink = (chain: BallEntity[]) => {
        for (let i = 1; i < chain.length; i++) {
            const b1 = chain[i-1]; const b2 = chain[i];
            const dx = b2.x - b1.x; const dy = b2.y - b1.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            if (dist > 0.001) {
                const scale = CHAIN_DISTANCE / dist;
                b2.x = b1.x + dx * scale; b2.y = b1.y + dy * scale;
            } else {
                b2.x = b1.x + Math.cos(b2.angle) * CHAIN_DISTANCE; b2.y = b1.y + Math.sin(b2.angle) * CHAIN_DISTANCE;
            }
        }
    };
    const resolveWalls = (chain: BallEntity[]) => {
        for (let i = 0; i < chain.length; i++) {
            const b = chain[i];
            if (b.x < mapMinX + BALL_RADIUS) b.x = mapMinX + BALL_RADIUS;
            if (b.x > mapMaxX - BALL_RADIUS) b.x = mapMaxX - BALL_RADIUS;
            if (b.y < mapMinY + BALL_RADIUS) b.y = mapMinY + BALL_RADIUS;
            if (b.y > mapMaxY - BALL_RADIUS) b.y = mapMaxY - BALL_RADIUS;
        }
    };

    for (let iter = 0; iter < ITERATIONS; iter++) {
        resolveChainLink(state.dreamChain);
        resolveChainLink(state.nightmareChain);
        for (let i = 0; i < state.dreamChain.length; i++) {
            for (let j = i + 1; j < state.dreamChain.length; j++) resolveOverlap(state.dreamChain[i], state.dreamChain[j]);
        }
        for (let i = 0; i < state.nightmareChain.length; i++) {
            for (let j = i + 1; j < state.nightmareChain.length; j++) resolveOverlap(state.nightmareChain[i], state.nightmareChain[j]);
        }
        for (let d = 0; d < state.dreamChain.length; d++) {
            for (let n = 0; n < state.nightmareChain.length; n++) resolveOverlap(state.dreamChain[d], state.nightmareChain[n]);
        }
        resolveWalls(state.dreamChain);
        resolveWalls(state.nightmareChain);
    }
    
    // 2. Generate Trails
    const generateTrails = (chain: BallEntity[]) => {
        chain.forEach(ball => {
            if (ball.prevX !== undefined && ball.prevY !== undefined) {
                const dx = ball.x - ball.prevX;
                const dy = ball.y - ball.prevY;
                const speedSq = dx*dx + dy*dy;
                if (speedSq > 0.5) {
                    for(let i=0; i<3; i++) {
                        if (Math.random() < 0.4) {
                            const trailVx = -dx * 0.2; 
                            const trailVy = -dy * 0.2;
                            particlesRef.current.push(new Particle(
                                ball.x + (Math.random() - 0.5) * 10, 
                                ball.y + (Math.random() - 0.5) * 10,
                                ball.config.color, 
                                trailVx,
                                trailVy,
                                1, 
                                0.5
                            ));
                        }
                    }
                }
            }
        });
    };
    generateTrails(state.dreamChain);
    generateTrails(state.nightmareChain);

    const updateAngles = (chain: BallEntity[]) => {
        for (let i = 1; i < chain.length; i++) {
            const b1 = chain[i-1];
            const b2 = chain[i];
            b2.angle = Math.atan2(b2.y - b1.y, b2.x - b1.x);
        }
    };
    updateAngles(state.dreamChain);
    updateAngles(state.nightmareChain);

    const isCooldown = now < state.captureCooldownEnd;
    const checkCapture = (attackerHead: BallEntity, victimChain: BallEntity[], victimTeamType: TeamType): BallEntity | null => {
        if (victimChain.length === 0) return null;
        
        const tail = victimChain[victimChain.length - 1]; 
        const dx = attackerHead.x - tail.x;
        const dy = attackerHead.y - tail.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist < BALL_RADIUS * 2.2) {
            if (victimTeamType === TeamType.DREAM && state.shields.dream) {
                state.shields.dream = false;
                state.captureCooldownEnd = now + CAPTURE_COOLDOWN_MS;
                for(let i=0; i<50; i++) particlesRef.current.push(new Particle(tail.x, tail.y, '#ffffff')); 
                return null;
            }
            if (victimTeamType === TeamType.NIGHTMARE && state.shields.nightmare) {
                 state.shields.nightmare = false;
                 state.captureCooldownEnd = now + CAPTURE_COOLDOWN_MS;
                 for(let i=0; i<50; i++) particlesRef.current.push(new Particle(tail.x, tail.y, '#ffffff'));
                 return null;
            }
            for(let i=0; i<40; i++) particlesRef.current.push(new Particle(tail.x, tail.y, '#fef08a'));
            return victimChain.pop() || null;
        }
        return null;
    };

    if (!isCooldown && now >= state.gameStartTime) {
      let captureHappened = false;
      if (state.dreamChain.length > 0) {
        const capturedByDream = checkCapture(state.dreamChain[0], state.nightmareChain, TeamType.NIGHTMARE);
        if (capturedByDream) {
            capturedByDream.angle = Math.PI; 
            state.dreamChain.push(capturedByDream);
            const newIndex = state.dreamChain.length - 1;
            if (newIndex < 6) {
               const dreamColors = ['#ff8080', '#ffaa66', '#ffd440', '#80ff9f', '#5ce6ff', '#a680ff'];
               capturedByDream.config.color = dreamColors[newIndex % dreamColors.length];
            }
            captureHappened = true;
        }
      }
      if (!captureHappened && state.nightmareChain.length > 0) {
        const capturedByNightmare = checkCapture(state.nightmareChain[0], state.dreamChain, TeamType.DREAM);
        if (capturedByNightmare) {
            capturedByNightmare.angle = 0;
            state.nightmareChain.push(capturedByNightmare);
            const nightmareColors = ['#30203d', '#453252', '#594a6e', '#6d5f85', '#806fa3', '#9483ba'];
            const newIndex = state.nightmareChain.length - 1;
            if(newIndex < 6) capturedByNightmare.config.color = nightmareColors[newIndex % nightmareColors.length];
            captureHappened = true;
        }
      }
      if (captureHappened) {
        state.captureCooldownEnd = now + CAPTURE_COOLDOWN_MS;
      }
    }

    if (state.dreamChain.length >= 6) {
        state.winner = TeamType.DREAM;
        state.isPlaying = false;
        audio.stopAmbient();
        audio.stopMusic();
        audio.playDreamWin();
        onGameOver(TeamType.DREAM, 'ELIMINATION');
    } else if (state.nightmareChain.length >= 6) {
        state.winner = TeamType.NIGHTMARE;
        state.isPlaying = false;
        audio.stopAmbient();
        audio.stopMusic();
        audio.playNightmareWin();
        onGameOver(TeamType.NIGHTMARE, 'ELIMINATION');
    }
  };


  const draw = (ctx: CanvasRenderingContext2D) => {
     // ... (Previous drawing logic is maintained as is, only showing relevant updates) ...
     const now = Date.now();
     
     const elapsedGameTime = Math.max(0, now - gameState.current.gameStartTime);
     const timeProgress = Math.min(1, elapsedGameTime / GAME_DURATION_MS);
     const currentScale = INITIAL_MAP_SCALE - (INITIAL_MAP_SCALE - FINAL_MAP_SCALE) * timeProgress;
     
     const playableWidth = GAME_WIDTH * currentScale;
     const playableHeight = GAME_HEIGHT * currentScale;
     const mapMinX = (WORLD_WIDTH - playableWidth) / 2;
     const mapMinY = (WORLD_HEIGHT - playableHeight) / 2;
     const renderScale = GAME_WIDTH / playableWidth; 
     
     const dreamCount = gameState.current.dreamChain.length;
     const nightmareCount = gameState.current.nightmareChain.length;

     ctx.save();
     ctx.scale(renderScale, renderScale);
     ctx.translate(-mapMinX, -mapMinY);

     if (bgCanvasRef.current) {
         const bgCtx = bgCanvasRef.current.getContext('2d');
         if (bgCtx) {
            let topColor = 'hsla(335, 85%, 90%, 0.2)'; 
            let botColor = 'hsla(330, 85%, 85%, 0.2)';
            if (dreamCount === 4) { topColor = 'hsla(45, 90%, 85%, 0.2)'; botColor = 'hsla(20, 90%, 82%, 0.2)'; } 
            else if (dreamCount >= 5) { topColor = 'hsla(350, 100%, 92%, 0.2)'; botColor = 'hsla(30, 80%, 90%, 0.2)'; } 
            else if (nightmareCount === 4) { topColor = 'hsla(260, 40%, 40%, 0.2)'; botColor = 'hsla(240, 50%, 30%, 0.2)'; } 
            else if (nightmareCount >= 5) { topColor = 'hsla(265, 50%, 28%, 0.2)'; botColor = 'hsla(250, 60%, 22%, 0.2)'; }

            const gradient = bgCtx.createLinearGradient(0, 0, bgCanvasRef.current.width, bgCanvasRef.current.height);
            gradient.addColorStop(0, topColor); 
            gradient.addColorStop(1, botColor); 
            bgCtx.fillStyle = gradient;
            bgCtx.fillRect(0, 0, bgCanvasRef.current.width, bgCanvasRef.current.height);

            const time = now / 1000;
            const particles = bgParticlesRef.current;
            const dreamHead = gameState.current.headPos.dream;
            const nightmareHead = gameState.current.headPos.nightmare;
            const repulsionRadius = BALL_RADIUS * 4.32;

            for (const p of particles) {
                const spacingX = p.x * 0.0008;
                const spacingY = p.y * 0.0005;
                const freq = 0.005 + Math.sin(spacingX + spacingY + (time * 0.1)) * 0.003; 
                const distortion = Math.sin((p.x * 0.0015) + (time * 0.2)) * 3.0;
                const waveVal = Math.sin((p.y * freq) + (p.x * 0.002) + distortion);
                const angle = (Math.PI * 0.05) + (waveVal * 0.6); 
                
                let pushX = 0; let pushY = 0;
                
                const dxD = p.x - dreamHead.x; const dyD = p.y - dreamHead.y; const distD = Math.sqrt(dxD*dxD + dyD*dyD);
                if (distD < repulsionRadius) {
                    const force = (repulsionRadius - distD) / repulsionRadius;
                    pushX += (dxD / distD) * force * 3.0; pushY += (dyD / distD) * force * 3.0;
                }
                const dxN = p.x - nightmareHead.x; const dyN = p.y - nightmareHead.y; const distN = Math.sqrt(dxN*dxN + dyN*dyN);
                if (distN < repulsionRadius) {
                    const force = (repulsionRadius - distN) / repulsionRadius;
                    pushX += (dxN / distN) * force * 3.0; pushY += (dyN / distN) * force * 3.0;
                }

                p.dx += pushX * 0.2; p.dy += pushY * 0.2;
                p.dx *= 0.95; p.dy *= 0.95;
                p.x += Math.cos(angle) * p.speed + p.dx; p.y += Math.sin(angle) * p.speed + p.dy;
                
                if (p.x > WORLD_WIDTH + 10) p.x = -10; if (p.x < -10) p.x = WORLD_WIDTH + 10;
                if (p.y > WORLD_HEIGHT + 10) p.y = -10; if (p.y < -10) p.y = WORLD_HEIGHT + 10;

                let drawColor = p.color;
                if (nightmareCount >= 5) drawColor = 'rgba(138, 3, 3, 0.8)'; 
                bgCtx.fillStyle = drawColor;
                bgCtx.beginPath(); bgCtx.arc(p.x, p.y, p.size, 0, Math.PI*2); bgCtx.fill();
            }
         }
         ctx.globalCompositeOperation = 'source-over';
         ctx.drawImage(bgCanvasRef.current, 0, 0);

         const cx = WORLD_WIDTH / 2; const cy = WORLD_HEIGHT / 2;
         if (nightmareCount >= 4) {
             const isLevel2 = nightmareCount >= 5;
             const radiusStart = isLevel2 ? 0.3 : 0.6; const opacity = isLevel2 ? 0.85 : 0.6;
             const grad = ctx.createRadialGradient(cx, cy, playableHeight * radiusStart, cx, cy, playableHeight);
             grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, `rgba(0,0,0,${opacity})`);
             ctx.fillStyle = grad; ctx.fillRect(mapMinX, mapMinY, playableWidth, playableHeight);
         }
         if (dreamCount >= 4) {
             const isLevel2 = dreamCount >= 5;
             const radiusStart = isLevel2 ? 0.35 : 0.60; const opacity = isLevel2 ? 0.6 : 0.35; 
             const grad = ctx.createRadialGradient(cx, cy, playableHeight * radiusStart, cx, cy, playableHeight);
             grad.addColorStop(0, 'rgba(255, 255, 255, 0)'); grad.addColorStop(1, `rgba(255, 248, 220, ${opacity})`);
             ctx.fillStyle = grad; ctx.fillRect(mapMinX, mapMinY, playableWidth, playableHeight);
         }
     } else {
        ctx.fillStyle = '#fbcfe8'; ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
     }
     
     if (textureCanvasRef.current) {
        ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.6; 
        ctx.drawImage(textureCanvasRef.current, 0, 0);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1.0;
     }

     ctx.filter = 'none'; ctx.globalAlpha = 1.0;

     for (let i = particlesRef.current.length - 1; i >= 0; i--) {
         const p = particlesRef.current[i]; p.update(); p.draw(ctx);
         if (p.life <= 0) particlesRef.current.splice(i, 1);
     }

     // ... (Helper draw functions same as before) ...
     const drawAbsorption = (ball: BallEntity) => {
         const period = 2000; const progress = ((now % period) / period); const num = 4; 
         ctx.save(); ctx.fillStyle = ball.config.color;
         for(let i=0; i<num; i++) {
             const angle = (i/num)*Math.PI*2 + now/300;
             for(let j=0; j<3; j++) {
                 const p = (progress + j/3) % 1; const dist = BALL_RADIUS * 4.0 * (1-p);
                 const px = ball.x + Math.cos(angle)*dist; const py = ball.y + Math.sin(angle)*dist;
                 ctx.globalAlpha = p; ctx.fillRect(px, py, 2, 2);
             }
         }
         ctx.restore();
     }

     const drawFluidNode = (ball: BallEntity, index: number, totalInChain: number, currentTeam: TeamType) => {
         const { x, y } = ball;
         const { color: baseColor } = ball.config;
         const VISUAL_RADIUS = BALL_RADIUS * 1.8; 
         const headState = currentTeam === TeamType.DREAM ? gameState.current.headPos.dream : gameState.current.headPos.nightmare;
         let displayColor = baseColor;
         const progress = headState.chargeProgress;
         if (progress > 0) {
            const fillAmount = progress * totalInChain;
            const mixAmount = Math.max(0, Math.min(1, fillAmount - index));
            if (mixAmount > 0) displayColor = lerpColor(baseColor, '#FFFFFF', mixAmount);
         }
         if (gameState.current.isPlaying && now >= gameState.current.appearAnimEndTime) {
             for(let k = 0; k < 3; k++) {
                 const angle = Math.random() * Math.PI * 2; const dist = Math.random() * VISUAL_RADIUS * 1.1; 
                 const px = x + Math.cos(angle) * dist; const py = y + Math.sin(angle) * dist;
                 const vx = Math.cos(angle) * 0.15; const vy = Math.sin(angle) * 0.15;
                 particlesRef.current.push(new Particle(px, py, displayColor, vx, vy, 0.3, 0.35));
             }
         }
         const isWhite = displayColor.toLowerCase() === '#ffffff' || displayColor.toLowerCase() === '#fff';
         let palette: string[] = [];
         if (isWhite) { palette = ['#FFFFFF', '#e2e8f0', '#cbd5e1', '#ffffff']; } 
         else {
             const rgb = hexToRgb(displayColor);
             const bright = `rgb(${Math.min(255, rgb.r + 120)}, ${Math.min(255, rgb.g + 120)}, ${Math.min(255, rgb.b + 120)})`;
             const base = displayColor;
             const dark = `rgb(${Math.floor(rgb.r * 0.7)}, ${Math.floor(rgb.g * 0.7)}, ${Math.floor(rgb.b * 0.7)})`;
             palette = [bright, base, dark, bright];
         }
         ctx.save();
         if (now < gameState.current.appearAnimEndTime) {
             const remaining = gameState.current.appearAnimEndTime - now;
             let alpha = 1.0 - (remaining / 2000);
             alpha = Math.max(0, Math.min(1, alpha));
             ctx.globalAlpha = alpha;
             drawAbsorption(ball);
         }
         const haloRadius = VISUAL_RADIUS * 1.5; 
         const haloGrad = ctx.createRadialGradient(x, y, VISUAL_RADIUS * 0.4, x, y, haloRadius);
         if (isWhite) {
             haloGrad.addColorStop(0, 'rgba(255, 255, 255, 0.8)'); haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
             ctx.shadowBlur = 25; ctx.shadowColor = 'rgba(0,0,0,0.15)'; 
         } else {
             const rgb = hexToRgb(displayColor); const glowColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}`;
             haloGrad.addColorStop(0, `${glowColor}, 0.5)`); haloGrad.addColorStop(1, `${glowColor}, 0)`);
             ctx.shadowBlur = 15; ctx.shadowColor = displayColor; 
         }
         ctx.fillStyle = haloGrad; ctx.beginPath(); ctx.arc(x, y, haloRadius, 0, Math.PI * 2); ctx.fill(); ctx.restore();

         ctx.save();
         if (now < gameState.current.appearAnimEndTime) {
             const remaining = gameState.current.appearAnimEndTime - now;
             let alpha = 1.0 - (remaining / 2000); alpha = Math.max(0, Math.min(1, alpha));
             ctx.globalAlpha = alpha;
         }
         const time = now / 1500; const rotationX = time; const rotationY = time * 0.8;
         const spherePoints = spherePointsRef.current;
         const cosX = Math.cos(rotationX); const sinX = Math.sin(rotationX);
         const cosY = Math.cos(rotationY); const sinY = Math.sin(rotationY);
         const noiseFreq = 3.5; 
         for (let i = 0; i < spherePoints.length; i++) {
             if (i % 2 !== 0) continue;
             const p = spherePoints[i];
             let rx = p.x * cosY - p.z * sinY; let rz = p.x * sinY + p.z * cosY; let ry = p.y;
             let ry2 = ry * cosX - rz * sinX; let rz2 = ry * sinX + rz * cosX;
             const wave = Math.sin((p.x * noiseFreq) + (now / 500)) * Math.cos((p.y * noiseFreq) + (now / 600));
             const jitter = Math.sin((i * 0.5) + (now / 150)); const baseAmp = 0.3;
             const isScattering = jitter > 0.8; const scatterAmp = isScattering ? 0.6 : 0.05; 
             const distortion = (wave * baseAmp) + (jitter * scatterAmp);
             const finalX = rx * (1 + distortion); const finalY = ry2 * (1 + distortion); const finalZ = rz2;
             const scale = 1 + finalZ * 0.3; let alpha = 0.4 + (finalZ + 1) * 0.3; 
             if (isScattering) alpha *= 0.6; 
             const screenX = x + finalX * VISUAL_RADIUS * 0.85; const screenY = y + finalY * VISUAL_RADIUS * 0.85;
             if (alpha > 0.1) {
                 const size = 1.5 * scale;
                 ctx.globalAlpha = Math.min(1, alpha * ctx.globalAlpha); 
                 const colorIndex = Math.floor(Math.abs(finalZ * 2 + i % 3)) % palette.length;
                 ctx.fillStyle = palette[colorIndex]; ctx.fillRect(screenX, screenY, size, size);
             }
         }
         ctx.globalAlpha = 1.0; ctx.restore();

         const isFadingIn = now < gameState.current.appearAnimEndTime;
         if (isFadingIn) {
              const remaining = gameState.current.appearAnimEndTime - now;
              let alpha = 1.0 - (remaining / 2000); ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
         }

         const hasShield = currentTeam === TeamType.DREAM ? gameState.current.shields.dream : gameState.current.shields.nightmare;
         if (hasShield) {
            ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 1.6, 0, Math.PI * 2);
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.15)'; ctx.fill();
         }

         if (ball.config.originalIndex === 0) {
            const textColor = isWhite ? '#000000' : "#ffffff"; 
            ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = textColor; ctx.fill();
            if (headState.isCharged) {
                 ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 2.2, 0, Math.PI*2);
                 ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
            }
         }
         if (isFadingIn) ctx.globalAlpha = 1.0;
     };

     const dreamChain = gameState.current.dreamChain;
     [...dreamChain].reverse().forEach((ball, i) => {
         const realIndex = (dreamChain.length - 1) - i; drawFluidNode(ball, realIndex, dreamChain.length, TeamType.DREAM);
     });
     const nightmareChain = gameState.current.nightmareChain;
     [...nightmareChain].reverse().forEach((ball, i) => {
         const realIndex = (nightmareChain.length - 1) - i; drawFluidNode(ball, realIndex, nightmareChain.length, TeamType.NIGHTMARE);
     });

     const pu = gameState.current.powerUp;
     if (pu.status !== 'HIDDEN') {
         // ... (Powerup drawing mostly same) ...
         const { x, y } = pu; const VISUAL_RADIUS = POWERUP_RADIUS * 1.6;
         if (pu.status === 'SPAWNING') {
             const progress = (now - pu.stateStartTime) / POWERUP_APPEAR_MS; const clampedProgress = Math.min(1, Math.max(0, progress));
             ctx.save(); ctx.globalAlpha = clampedProgress;
             const particleCount = 20;
             for (let i = 0; i < particleCount; i++) {
                 const dist = VISUAL_RADIUS * 4.0 * (1 - clampedProgress); const angle = (i / particleCount) * Math.PI * 2 + (now / 500); 
                 const px = x + Math.cos(angle) * dist; const py = y + Math.sin(angle) * dist; const size = 3 + Math.random() * 2;
                 const isWhite = i % 2 === 0; ctx.fillStyle = isWhite ? '#FFFFFF' : '#000000';
                 ctx.beginPath(); ctx.arc(px, py, size, 0, Math.PI * 2); ctx.fill();
             }
             ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * clampedProgress, 0, Math.PI * 2);
             ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'; ctx.fill(); ctx.restore();
         } else if (pu.status === 'ACTIVE') {
             const time = now / 2400; 
             const haloGrad = ctx.createRadialGradient(x, y, VISUAL_RADIUS * 0.3, x, y, VISUAL_RADIUS * 1.5);
             haloGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)'); haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
             ctx.fillStyle = haloGrad; ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 1.5, 0, Math.PI * 2); ctx.fill();
             ctx.save(); ctx.shadowBlur = 30; ctx.shadowColor = 'rgba(0,0,0,0.5)'; 
             const spherePoints = spherePointsRef.current; const pRotation = time * 2; 
             for (let i = 0; i < spherePoints.length; i++) {
                 if (i % 4 !== 0) continue; const p = spherePoints[i];
                 let rx = p.x * Math.cos(pRotation) - p.z * Math.sin(pRotation); let rz = p.x * Math.sin(pRotation) + p.z * Math.cos(pRotation); let ry = p.y;
                 const noiseFreq = 3.5; const wave = Math.sin((p.x * noiseFreq) + (now / 400)) * Math.cos((p.y * noiseFreq) + (now / 400));
                 const jitter = Math.sin((i * 0.5) + (now / 200)); const isScattering = jitter > 0.85; const scatterAmp = isScattering ? 0.6 : 0.05;
                 const distortion = (wave * 0.3) + (jitter * scatterAmp); const finalX = rx * (1 + distortion); const finalY = ry * (1 + distortion);
                 const scale = 1 + rz * 0.3; let alpha = 0.5 + (rz + 1) * 0.25;
                 if (isScattering) alpha *= 0.6;
                 if (alpha > 0.1) {
                     const px = x + finalX * VISUAL_RADIUS * 0.9; const py = y + finalY * VISUAL_RADIUS * 0.9; const size = 2 * scale;
                     ctx.globalAlpha = Math.min(1, alpha); const isWhite = ((i * 123 + Math.floor(now/100)) % 100) < 63;
                     ctx.fillStyle = isWhite ? '#FFFFFF' : '#000000'; ctx.fillRect(px, py, size, size);
                 }
             }
             ctx.globalAlpha = 1.0; ctx.restore();
             ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 1.55, 0, Math.PI*2);
             ctx.strokeStyle = "rgba(0,0,0,0.1)"; ctx.lineWidth = 1; ctx.stroke();
             const elapsedActive = now - pu.stateStartTime; const remaining = Math.ceil((POWERUP_LIFETIME_MS - elapsedActive) / 1000);
             if (remaining < 10) {
                 ctx.fillStyle = "#ef4444"; ctx.font = "bold 12px 'Quicksand'"; ctx.textAlign = 'center'; ctx.fillText(`${remaining}s`, x, y + VISUAL_RADIUS + 15);
             }
         } else if (pu.status === 'DESPAWNING') {
             const progress = (now - pu.stateStartTime) / POWERUP_DISAPPEAR_MS; const clampedProgress = Math.min(1, Math.max(0, progress));
             ctx.save(); ctx.globalAlpha = 1 - clampedProgress;
             ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'; ctx.fill();
             const particleCount = 20;
             for (let i = 0; i < particleCount; i++) {
                 const dist = VISUAL_RADIUS + (VISUAL_RADIUS * 3.0 * clampedProgress); const angle = (i / particleCount) * Math.PI * 2 - (now / 500); 
                 const px = x + Math.cos(angle) * dist; const py = y + Math.sin(angle) * dist; const size = (3 + Math.random() * 2) * (1 - clampedProgress); 
                 const isWhite = i % 2 === 0; ctx.fillStyle = isWhite ? '#FFFFFF' : '#000000';
                 ctx.beginPath(); ctx.arc(px, py, size, 0, Math.PI * 2); ctx.fill();
             }
             ctx.restore();
         }
     }

     ctx.restore(); 

     // --- UI Elements ---
     
     if (now < gameState.current.introEndTime) {
         const remaining = Math.ceil((gameState.current.introEndTime - now) / 1000);
         const scale = (now % 1000) / 1000; const pulse = 1.0 - scale * 0.2; 
         ctx.save(); ctx.translate(GAME_WIDTH/2, GAME_HEIGHT/2); ctx.scale(pulse, pulse);
         ctx.fillStyle = 'rgba(131, 24, 67, 0.9)'; ctx.font = "bold 150px 'Quicksand'";
         ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(255, 255, 255, 0.5)'; ctx.shadowBlur = 20;
         ctx.fillText(remaining.toString(), 0, 0); ctx.restore();
     }

     const remainingGameTime = Math.max(0, GAME_DURATION_MS - elapsedGameTime);
     const minutes = Math.floor(remainingGameTime / 60000); const seconds = Math.floor((remainingGameTime % 60000) / 1000);
     const timeString = `${minutes}:${seconds.toString().padStart(2, '0')}`;
     const progress = Math.min(1, elapsedGameTime / GAME_DURATION_MS); const totalHours = 10; const currentVirtualHour = 24 + (progress * totalHours);
     const clockX = 110; const clockY = 110; const clockRadius = 70;
     
     ctx.save(); ctx.translate(clockX, clockY);
     ctx.beginPath(); ctx.arc(0, 0, clockRadius, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 255, 255, 0.42)'; ctx.fill();
     ctx.strokeStyle = '#831843'; ctx.lineWidth = 4; ctx.stroke();
     for(let i=0; i<12; i++) {
         const angle = (i * Math.PI) / 6; const innerR = i % 3 === 0 ? clockRadius * 0.7 : clockRadius * 0.85;
         const x1 = Math.cos(angle) * innerR; const y1 = Math.sin(angle) * innerR; const x2 = Math.cos(angle) * (clockRadius - 4); const y2 = Math.sin(angle) * (clockRadius - 4);
         ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = 'rgba(131, 24, 67, 0.4)'; ctx.lineWidth = i % 3 === 0 ? 3 : 1; ctx.stroke();
     }
     const displayHour = currentVirtualHour % 24; const hourAngle = ((displayHour % 12) / 12) * Math.PI * 2 - Math.PI/2; const minuteAngle = ((displayHour % 1) * 60 / 60) * Math.PI * 2 - Math.PI/2;
     ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hourAngle) * (clockRadius * 0.5), Math.sin(hourAngle) * (clockRadius * 0.5));
     ctx.strokeStyle = '#831843'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
     ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(minuteAngle) * (clockRadius * 0.75), Math.sin(minuteAngle) * (clockRadius * 0.75));
     ctx.strokeStyle = '#be185d'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
     ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fillStyle = '#831843'; ctx.fill();
     const h = Math.floor(displayHour); const m = Math.floor((displayHour % 1) * 60); const timeLabel = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
     ctx.fillStyle = '#831843'; ctx.font = "bold 24px 'Quicksand'"; ctx.textAlign = 'center'; ctx.fillText(timeLabel, 0, clockRadius + 35); ctx.restore();

     ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'; ctx.beginPath(); ctx.roundRect(GAME_WIDTH / 2 - 60, 20, 120, 50, 10); ctx.fill();
     ctx.fillStyle = '#831843'; ctx.font = "bold 32px 'Quicksand'"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(timeString, GAME_WIDTH / 2, 45);

     if (now < gameState.current.captureCooldownEnd && !gameState.current.shields.dream && !gameState.current.shields.nightmare) {
        const remaining = Math.ceil((gameState.current.captureCooldownEnd - now) / 1000);
        const barWidth = 300; const barHeight = 6; const barX = (GAME_WIDTH - barWidth) / 2; const barY = 85;
        ctx.fillStyle = "rgba(0, 0, 0, 0.2)"; ctx.beginPath(); ctx.roundRect(barX, barY, barWidth, barHeight, 3); ctx.fill();
        const totalDuration = CAPTURE_COOLDOWN_MS; const elapsed = totalDuration - (gameState.current.captureCooldownEnd - now);
        const progress = Math.max(0, elapsed / totalDuration);
        ctx.fillStyle = "#831843"; ctx.beginPath(); ctx.roundRect(barX, barY, barWidth * progress, barHeight, 3); ctx.fill();
        ctx.fillStyle = "#831843"; ctx.font = "600 20px 'Quicksand'"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(`再生中: ${remaining}秒`, GAME_WIDTH / 2, barY - 10);
     }
  };

  const tick = () => {
    if (gameState.current.isPlaying) updatePhysics();
    const canvas = canvasRef.current;
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) draw(ctx);
    }
    requestRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(tick);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, []);

  return (
    <div className="relative border border-pink-200 shadow-xl rounded-2xl overflow-hidden bg-[#fbcfe8]">
        {announcement.visible && (
            <div className="absolute top-20 left-0 w-full h-32 z-50 pointer-events-none flex items-center justify-center">
                <ParticleTitle 
                    text={announcement.text} 
                    scale={0.75} 
                    density={1.5}
                    dissipate={announcement.dissipate}
                />
            </div>
        )}
        <canvas
            ref={canvasRef}
            width={GAME_WIDTH}
            height={GAME_HEIGHT}
            className="w-full h-full block"
            style={{ width: '100%', height: '100%', maxWidth: '1280px', aspectRatio: '16/9' }}
        />
    </div>
  );
};

export default GameCanvas;
