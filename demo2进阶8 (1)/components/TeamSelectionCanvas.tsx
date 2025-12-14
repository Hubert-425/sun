
import React, { useEffect, useRef, useState } from 'react';
import { 
  GAME_WIDTH, 
  GAME_HEIGHT, 
  BALL_RADIUS, 
  DREAM_TEAM_CONFIGS,
  NIGHTMARE_TEAM_CONFIGS,
  POWERUP_RADIUS
} from '../constants';
import { PlayerConfig, TeamType } from '../types';
import { audio } from '../utils/audio';

interface TeamSelectionCanvasProps {
  onComplete: () => void;
}

// Reuse Particle class (Internal copy to keep component self-contained or import if extracted)
class VisualParticle {
    x: number; y: number; vx: number; vy: number;
    life: number; color: string; size: number;
    
    constructor(x: number, y: number, color: string) {
        this.x = x; this.y = y;
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 2;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.life = 30 + Math.random() * 30;
        this.color = color;
        this.size = 2 + Math.random() * 3;
    }
    update() {
        this.x += this.vx; this.y += this.vy;
        this.life--;
        this.vx *= 0.95; this.vy *= 0.95;
    }
    draw(ctx: CanvasRenderingContext2D) {
        if(this.life <= 0) return;
        ctx.globalAlpha = this.life / 60;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1;
    }
}

// Helper to get color info
const hexToRgb = (hex: string) => {
    const bigint = parseInt(hex.slice(1), 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return { r, g, b };
};

type Phase = 'APPEARING' | 'SELECTING' | 'ASSIGNING' | 'REVEALING' | 'REORDERING' | 'COUNTDOWN' | 'FINISHED';

interface OrbSlot {
    id: number;
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    isSelected: boolean;
    assignedConfig: PlayerConfig | null; // Null until reveal
    currentRadius: number;
    targetRadius: number;
}

const TeamSelectionCanvas: React.FC<TeamSelectionCanvasProps> = ({ onComplete }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const requestRef = useRef<number>(0);
    const particlesRef = useRef<VisualParticle[]>([]);
    const spherePointsRef = useRef<{x: number, y: number, z: number}[]>([]);
    
    // Logic State
    const [phase, setPhase] = useState<Phase>('APPEARING');
    const [countdown, setCountdown] = useState<number>(5);
    const timerRef = useRef<number>(0);
    
    // Animation Timestamps
    const phaseStartTimeRef = useRef<number>(Date.now());

    // Visual Constants
    const INITIAL_ORB_RADIUS = 85; // Much larger selection size
    const FINAL_ORB_RADIUS = BALL_RADIUS * 1.8; // ~32.4px

    // Initial Positions: 2 Rows of 3, centered, wide spacing
    const createInitialSlots = () => {
        const slots: OrbSlot[] = [];
        // Gap of 380px means total width approx 760px (half screen)
        const gap = 380; 
        const startX = GAME_WIDTH / 2 - gap;
        const row1Y = GAME_HEIGHT / 2 - 220; // Spread vertically
        const row2Y = GAME_HEIGHT / 2 + 220;
        
        for(let i=0; i<3; i++) {
            slots.push({ 
                id: i, 
                x: startX + i*gap, y: row1Y, 
                targetX: startX + i*gap, targetY: row1Y, 
                isSelected: false, 
                assignedConfig: null, 
                currentRadius: INITIAL_ORB_RADIUS,
                targetRadius: INITIAL_ORB_RADIUS
            });
        }
        for(let i=0; i<3; i++) {
            slots.push({ 
                id: i+3, 
                x: startX + i*gap, y: row2Y, 
                targetX: startX + i*gap, targetY: row2Y, 
                isSelected: false, 
                assignedConfig: null, 
                currentRadius: INITIAL_ORB_RADIUS,
                targetRadius: INITIAL_ORB_RADIUS
            });
        }
        return slots;
    };

    const slotsRef = useRef<OrbSlot[]>(createInitialSlots());

    // Initialize 3D Sphere points
    useEffect(() => {
        const spherePoints = [];
        const sphereCount = 500;
        const phi = Math.PI * (3 - Math.sqrt(5));
        for (let i = 0; i < sphereCount; i++) {
            const y = 1 - (i / (sphereCount - 1)) * 2;
            const radius = Math.sqrt(1 - y * y);
            const theta = phi * i;
            spherePoints.push({
                x: Math.cos(theta) * radius,
                y: y,
                z: Math.sin(theta) * radius
            });
        }
        spherePointsRef.current = spherePoints;
        phaseStartTimeRef.current = Date.now(); // Reset on mount
        
        // Sound on appearance
        audio.playOrbAppear();

    }, []);

    // Phase Management
    useEffect(() => {
        phaseStartTimeRef.current = Date.now();

        if (phase === 'APPEARING') {
            // 1.5s Appear animation
            timerRef.current = window.setTimeout(() => {
                setPhase('SELECTING');
            }, 1500);
            return () => clearTimeout(timerRef.current);
        }

        if (phase === 'SELECTING') {
            const check = setInterval(() => {
                if (slotsRef.current.every(s => s.isSelected)) {
                    setPhase('ASSIGNING');
                    clearInterval(check);
                }
            }, 100);
            return () => clearInterval(check);
        }
        
        if (phase === 'ASSIGNING') {
            // Wait 5 seconds then assign
            timerRef.current = window.setTimeout(() => {
                assignRoles();
                setPhase('REVEALING');
            }, 5000);
            return () => clearTimeout(timerRef.current);
        }

        if (phase === 'REVEALING') {
            audio.playOrbReveal(); // SFX
            // Wait 5 seconds (1.5s is transition, rest is hold)
            timerRef.current = window.setTimeout(() => {
                calculateTargetPositions();
                setPhase('REORDERING');
            }, 5000);
            return () => clearTimeout(timerRef.current);
        }

        if (phase === 'REORDERING') {
            audio.playTeamAssemble(); // SFX
            // Move phase lasts 3 seconds
            timerRef.current = window.setTimeout(() => {
                setPhase('COUNTDOWN');
            }, 3000);
            return () => clearTimeout(timerRef.current);
        }

        if (phase === 'COUNTDOWN') {
            let count = 5;
            setCountdown(count);
            const interval = setInterval(() => {
                count--;
                setCountdown(count);
                if (count <= 0) {
                    clearInterval(interval);
                    onComplete();
                }
            }, 1000);
            return () => clearInterval(interval);
        }

    }, [phase]);

    const assignRoles = () => {
        const allConfigs = [...DREAM_TEAM_CONFIGS, ...NIGHTMARE_TEAM_CONFIGS];
        // Shuffle
        for (let i = allConfigs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [allConfigs[i], allConfigs[j]] = [allConfigs[j], allConfigs[i]];
        }
        
        slotsRef.current.forEach((slot, index) => {
            slot.assignedConfig = allConfigs[index];
        });
    };

    const calculateTargetPositions = () => {
        const gap = 150; // Tighter gap for final list
        const startX = GAME_WIDTH / 2 - gap;
        const dreamY = GAME_HEIGHT / 2 - 150;
        const nightmareY = GAME_HEIGHT / 2 + 150;

        slotsRef.current.forEach(slot => {
            if (!slot.assignedConfig) return;
            const isDream = slot.assignedConfig.originalTeam === TeamType.DREAM;
            const index = slot.assignedConfig.originalIndex; // 0, 1, 2
            
            slot.targetX = startX + index * gap;
            slot.targetY = isDream ? dreamY : nightmareY;
            
            // Set target radius to game size
            slot.targetRadius = FINAL_ORB_RADIUS;
        });
    };

    const handleClick = (e: React.MouseEvent) => {
        if (phase !== 'SELECTING') return;
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        
        const scaleX = GAME_WIDTH / rect.width;
        const scaleY = GAME_HEIGHT / rect.height;
        
        const clickX = (e.clientX - rect.left) * scaleX;
        const clickY = (e.clientY - rect.top) * scaleY;

        slotsRef.current.forEach(slot => {
            if (slot.isSelected) return;
            const dx = clickX - slot.x;
            const dy = clickY - slot.y;
            // Larger hitbox for larger orbs
            if (dx*dx + dy*dy < 100*100) { 
                slot.isSelected = true;
                audio.playClick(); // SFX
                for(let i=0; i<30; i++) {
                    particlesRef.current.push(new VisualParticle(slot.x, slot.y, '#ffffff'));
                }
            }
        });
    };

    const drawOrb = (ctx: CanvasRenderingContext2D, slot: OrbSlot, time: number) => {
        // ... (Same drawing logic, just ensuring audio was hooked above) ...
        const { x, y, isSelected, assignedConfig, currentRadius } = slot;
        const VISUAL_RADIUS = currentRadius;
        let revealMix = 0;
        let opacity = 1;

        if (phase === 'APPEARING') {
            const progress = (Date.now() - phaseStartTimeRef.current) / 1500;
            opacity = Math.min(1, Math.max(0, progress));
        } else if (phase === 'REVEALING') {
            const progress = (Date.now() - phaseStartTimeRef.current) / 1500;
            revealMix = Math.min(1, Math.max(0, progress));
        } else if (phase === 'REORDERING' || phase === 'COUNTDOWN') {
            revealMix = 1;
        }

        ctx.save();
        ctx.globalAlpha = opacity;
        
        if (revealMix < 1) {
            ctx.save();
            ctx.globalAlpha = opacity * (1 - revealMix);
            const haloGrad = ctx.createRadialGradient(x, y, VISUAL_RADIUS * 0.3, x, y, VISUAL_RADIUS * 1.5);
            haloGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)'); 
            haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = haloGrad; ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 1.5, 0, Math.PI * 2); ctx.fill();
            const spherePoints = spherePointsRef.current; const pRotation = time / 1200;
            for (let i = 0; i < spherePoints.length; i++) {
                 if (i % 4 !== 0) continue; const p = spherePoints[i];
                 let rx = p.x * Math.cos(pRotation) - p.z * Math.sin(pRotation); let rz = p.x * Math.sin(pRotation) + p.z * Math.cos(pRotation); let ry = p.y;
                 const scale = 1 + rz * 0.3; const alpha = 0.5 + (rz + 1) * 0.25;
                 if (alpha > 0.1) {
                     const px = x + rx * VISUAL_RADIUS * 0.9; const py = y + ry * VISUAL_RADIUS * 0.9;
                     const size = (VISUAL_RADIUS / INITIAL_ORB_RADIUS) * 3 * scale;
                     ctx.globalAlpha = Math.min(1, alpha) * opacity * (1 - revealMix);
                     const isWhite = ((i * 123 + Math.floor(time/50)) % 100) < 63;
                     ctx.fillStyle = isWhite ? '#FFFFFF' : '#000000'; ctx.fillRect(px, py, size, size);
                 }
            }
            ctx.restore();
        }

        if (revealMix > 0 && assignedConfig) {
             ctx.save();
             ctx.globalAlpha = opacity * revealMix;
             const color = assignedConfig.color; const rgb = hexToRgb(color);
             const haloGrad = ctx.createRadialGradient(x, y, VISUAL_RADIUS * 0.4, x, y, VISUAL_RADIUS * 1.5);
             haloGrad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.5)`); haloGrad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
             ctx.fillStyle = haloGrad; ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 1.5, 0, Math.PI * 2); ctx.fill();
             const spherePoints = spherePointsRef.current;
             const rotationX = time / 1500; const rotationY = time / 1200;
             const cosX = Math.cos(rotationX); const sinX = Math.sin(rotationX); const cosY = Math.cos(rotationY); const sinY = Math.sin(rotationY);
             const bright = `rgb(${Math.min(255, rgb.r + 120)}, ${Math.min(255, rgb.g + 120)}, ${Math.min(255, rgb.b + 120)})`;
             const palette = [bright, color, `rgb(${Math.floor(rgb.r * 0.7)}, ${Math.floor(rgb.g * 0.7)}, ${Math.floor(rgb.b * 0.7)})`, bright];
             for (let i = 0; i < spherePoints.length; i++) {
                 if (i % 2 !== 0) continue; const p = spherePoints[i];
                 let rx = p.x * cosY - p.z * sinY; let rz = p.x * sinY + p.z * cosY; let ry = p.y;
                 let ry2 = ry * cosX - rz * sinX; let rz2 = ry * sinX + rz * cosX;
                 const scale = 1 + rz2 * 0.3; const alpha = 0.4 + (rz2 + 1) * 0.3;
                 if (alpha > 0.1) {
                     const size = (VISUAL_RADIUS / INITIAL_ORB_RADIUS) * 2.5 * scale;
                     ctx.globalAlpha = Math.min(1, alpha) * opacity * revealMix;
                     const colorIndex = Math.floor(Math.abs(rz2 * 2 + i % 3)) % palette.length;
                     ctx.fillStyle = palette[colorIndex];
                     const px = x + rx * VISUAL_RADIUS * 0.85; const py = y + ry2 * VISUAL_RADIUS * 0.85; ctx.fillRect(px, py, size, size);
                 }
             }
             if (phase === 'REORDERING' || phase === 'COUNTDOWN') {
                ctx.fillStyle = '#ffffff'; ctx.font = "bold 14px 'Quicksand'"; ctx.textAlign = "center";
                let label = "";
                if (assignedConfig.controls) label = `${assignedConfig.controls.cw}`;
                else if (assignedConfig.originalIndex === 0) label = "▲";
                if (Math.abs(currentRadius - FINAL_ORB_RADIUS) < 5) { ctx.fillText(label, x, y + 5); }
             }
             ctx.restore();
        }

        if (phase === 'SELECTING' || phase === 'APPEARING') {
            ctx.save(); ctx.globalAlpha = opacity;
            if (isSelected) {
                ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 1.2, 0, Math.PI*2);
                ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
            } else if (phase === 'SELECTING') {
                const pulse = Math.sin(time / 200) * 0.05 + 1;
                ctx.beginPath(); ctx.arc(x, y, VISUAL_RADIUS * 1.1 * pulse, 0, Math.PI*2);
                ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 2; ctx.stroke();
            }
            ctx.restore();
        }
        ctx.restore();
    };

    const drawParticlesAbsorption = (ctx: CanvasRenderingContext2D, slot: OrbSlot, now: number) => {
        const particleCount = 6; const period = 1500; const progress = (now % period) / period; 
        ctx.save(); ctx.fillStyle = slot.assignedConfig && phase !== 'APPEARING' ? slot.assignedConfig.color : '#ffffff';
        for (let i = 0; i < particleCount; i++) {
             const angle = (i / particleCount) * Math.PI * 2 + (now / 200);
             for (let j = 0; j < 3; j++) {
                 const p = (progress + j/3) % 1; const dist = slot.currentRadius * 3.0 * (1 - p); const alpha = p; 
                 const px = slot.x + Math.cos(angle) * dist; const py = slot.y + Math.sin(angle) * dist; const size = 2 + 2 * (1-p);
                 ctx.globalAlpha = alpha; ctx.fillRect(px, py, size, size);
             }
        }
        ctx.restore();
    };

    const draw = (ctx: CanvasRenderingContext2D) => {
        const now = Date.now();
        ctx.fillStyle = '#fbcfe8'; ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        if (Math.random() < 0.2) particlesRef.current.push(new VisualParticle(Math.random()*GAME_WIDTH, Math.random()*GAME_HEIGHT, 'rgba(255,255,255,0.5)'));

        slotsRef.current.forEach(slot => {
            if (phase === 'REORDERING') {
                slot.x += (slot.targetX - slot.x) * 0.02; slot.y += (slot.targetY - slot.y) * 0.02;
                slot.currentRadius += (slot.targetRadius - slot.currentRadius) * 0.02;
            }
            if (phase === 'APPEARING') drawParticlesAbsorption(ctx, slot, now);
            if (phase === 'REVEALING') { if (now - phaseStartTimeRef.current < 1500) drawParticlesAbsorption(ctx, slot, now); }
            if (Math.random() < 0.1 && (phase === 'SELECTING' || phase === 'REORDERING')) {
                 particlesRef.current.push(new VisualParticle(slot.x + (Math.random()-0.5) * slot.currentRadius, slot.y + (Math.random()-0.5) * slot.currentRadius, slot.assignedConfig ? slot.assignedConfig.color : '#ffffff'));
            }
            drawOrb(ctx, slot, now);
        });

        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
            const p = particlesRef.current[i]; p.update(); p.draw(ctx);
            if (p.life <= 0) particlesRef.current.splice(i, 1);
        }

        ctx.fillStyle = '#831843'; ctx.font = "bold 32px 'Quicksand'"; ctx.textAlign = 'center';
        if (phase === 'APPEARING') {
        } else if (phase === 'SELECTING') {
            const selectedCount = slotsRef.current.filter(s => s.isSelected).length;
            ctx.fillText(`请选择原初梦中梦 (${selectedCount}/6)`, GAME_WIDTH/2, 100);
            ctx.font = "20px 'Quicksand'"; ctx.fillStyle = 'rgba(131, 24, 67, 0.6)'; ctx.fillText("点击光球确认加入", GAME_WIDTH/2, 140);
        } else if (phase === 'ASSIGNING') {
            ctx.fillText("正在连接梦境意识...", GAME_WIDTH/2, 100);
        } else if (phase === 'REVEALING') {
            ctx.fillText("身份揭示", GAME_WIDTH/2, 100);
        } else if (phase === 'REORDERING') {
            ctx.fillText("阵营集结...", GAME_WIDTH/2, 100);
        } else if (phase === 'COUNTDOWN') {
            ctx.fillText("准备就绪", GAME_WIDTH/2, 100);
            ctx.save(); ctx.font = "bold 120px 'Quicksand'"; ctx.fillStyle = 'rgba(131, 24, 67, 0.8)';
            ctx.fillText(countdown.toString(), GAME_WIDTH/2, GAME_HEIGHT/2 + 40); ctx.restore();
        }

        if (phase === 'REORDERING' || phase === 'COUNTDOWN') {
             ctx.save(); ctx.font = "bold 24px 'Quicksand'";
             ctx.fillStyle = 'rgba(190, 24, 93, 0.4)'; ctx.fillText("美梦队 (Dream)", GAME_WIDTH/2, GAME_HEIGHT/2 - 220);
             ctx.fillStyle = 'rgba(76, 29, 149, 0.4)'; ctx.fillText("噩梦队 (Nightmare)", GAME_WIDTH/2, GAME_HEIGHT/2 + 220);
             ctx.restore();
        }
    };

    const tick = () => {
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
    }, [phase, countdown]);

    return (
        <canvas
            ref={canvasRef}
            width={GAME_WIDTH}
            height={GAME_HEIGHT}
            onClick={handleClick}
            className="w-full h-full block cursor-pointer"
            style={{ width: '100%', height: '100%', maxWidth: '1280px', aspectRatio: '16/9' }}
        />
    );
};

export default TeamSelectionCanvas;
