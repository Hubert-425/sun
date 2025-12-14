
import React, { useEffect, useRef } from 'react';
import { audio } from '../utils/audio';

interface ParticleTitleProps {
    text?: string;
    scale?: number;
    density?: number; // 1.0 = standard, 1.5 = +50% density
    dissipate?: boolean; // If true, particles explode/fade out
    particleSize?: number; // Multiplier for individual particle radius (default 1.0)
    turbulence?: number; // Multiplier for movement amplitude (default 1.0)
}

const ParticleTitle: React.FC<ParticleTitleProps> = ({ 
    text = "梦中梦", 
    scale = 1.0, 
    density = 1.0,
    dissipate = false,
    particleSize = 1.0,
    turbulence = 1.0
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const particlesRef = useRef<any[]>([]);
    const animationFrameRef = useRef<number>(0);
    const hasInitializedRef = useRef(false);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        // Set high resolution
        const dpr = window.devicePixelRatio || 1;
        const updateSize = () => {
            const parent = canvas.parentElement;
            if (parent) {
                // Ensure canvas renders clearly
                canvas.width = parent.clientWidth * dpr;
                canvas.height = parent.clientHeight * dpr;
                ctx.scale(dpr, dpr);
                hasInitializedRef.current = false; // Force re-init on resize
            }
        };
        updateSize();

        class Particle {
            x: number;
            y: number; // Current Position
            originX: number;
            originY: number; // Target Position
            size: number;
            color: string;
            
            // Physics
            vx: number;
            vy: number;
            friction: number;
            ease: number;
            
            // Turbulence
            tOffset1: number;
            tOffset2: number;
            tSpeed: number;
            
            // Dissipation state
            isDissipating: boolean;

            constructor(x: number, y: number) {
                this.originX = x;
                this.originY = y;
                // Explode in initially or just exist
                this.x = Math.random() * (canvas!.width / dpr);
                this.y = Math.random() * (canvas!.height / dpr);
                
                // Apply particleSize prop here
                this.size = ((Math.random() * 2 + 1) * scale) * particleSize;
                
                const colors = ['#831843', '#be185d', '#db2777', '#f472b6'];
                this.color = colors[Math.floor(Math.random() * colors.length)];
                
                this.vx = 0;
                this.vy = 0;
                this.friction = 0.92;
                this.ease = 0.08;

                this.tOffset1 = Math.random() * 100;
                this.tOffset2 = Math.random() * 100;
                this.tSpeed = 0.5 + Math.random() * 0.5;
                
                this.isDissipating = false;
            }

            draw() {
                if (!ctx) return;
                ctx.fillStyle = this.color;
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();
            }

            update(mouse: { x: number, y: number, radius: number }, time: number, shouldDissipate: boolean) {
                // Dissipation Logic
                if (shouldDissipate) {
                    if (!this.isDissipating) {
                        // Init explosion velocity
                        const angle = Math.random() * Math.PI * 2;
                        const speed = 2 + Math.random() * 5;
                        this.vx = Math.cos(angle) * speed;
                        this.vy = Math.sin(angle) * speed;
                        this.isDissipating = true;
                    }
                    this.x += this.vx;
                    this.y += this.vy;
                    this.size *= 0.96; // Shrink
                    return;
                }

                // Normal Behavior
                const t = time * 0.0015;
                // Apply turbulence prop here
                const ampX = 6 * scale * turbulence;
                const ampY = 4 * scale * turbulence;

                const noiseX = Math.sin(this.originY * 0.05 + t * this.tSpeed + this.tOffset1) * ampX
                             + Math.cos(this.originX * 0.1 + t * 2) * (ampX * 0.5);
                const noiseY = Math.cos(this.originX * 0.05 + t * this.tSpeed + this.tOffset2) * ampY
                             + Math.sin(this.originY * 0.1 + t * 2) * (ampY * 0.5);

                const targetX = this.originX + noiseX;
                const targetY = this.originY + noiseY;

                // Mouse Interaction
                const dx = mouse.x - this.x;
                const dy = mouse.y - this.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < mouse.radius) {
                    const force = -mouse.radius / distance;
                    const angle = Math.atan2(dy, dx);
                    this.vx += force * Math.cos(angle);
                    this.vy += force * Math.sin(angle);
                    
                    // Trigger Sound
                    audio.playParticleInteract();
                }

                this.x += (this.vx *= this.friction) + (targetX - this.x) * this.ease;
                this.y += (this.vy *= this.friction) + (targetY - this.y) * this.ease;
            }
        }

        const init = () => {
            if (!ctx) return;
            particlesRef.current = [];
            
            const w = canvas.width / dpr;
            const h = canvas.height / dpr;

            // 1. Calculate Font Size
            const charCount = text.replace(/[^\x00-\xff]/g, "xx").length / 2;
            const maxFontSize = 180 * scale; 
            const dynamicSize = Math.min(maxFontSize, (w * 0.8) / Math.max(1, charCount));

            ctx.fillStyle = 'white';
            ctx.font = `900 ${dynamicSize}px "Quicksand", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, w / 2, h / 2);

            const textCoordinates = ctx.getImageData(0, 0, canvas.width, canvas.height);
            
            // DENSITY LOGIC: Reduce step size to increase density
            // Base step is 4 * dpr. Higher density = lower step.
            const baseStep = 4 * dpr;
            const step = Math.max(1, Math.floor(baseStep / density)); 
            
            for (let y = 0; y < textCoordinates.height; y += step) {
                for (let x = 0; x < textCoordinates.width; x += step) {
                    if (textCoordinates.data[(y * 4 * textCoordinates.width) + (x * 4) + 3] > 128) {
                        particlesRef.current.push(new Particle(x / dpr, y / dpr));
                    }
                }
            }
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        };

        const mouse = { x: -1000, y: -1000, radius: 80 };

        const animate = () => {
            if (!ctx) return;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            const time = Date.now();
            // Filter out dead particles if dissipating to save perf
            if (dissipate) {
                 particlesRef.current = particlesRef.current.filter(p => p.size > 0.1);
            }

            for (let i = 0; i < particlesRef.current.length; i++) {
                particlesRef.current[i].draw();
                particlesRef.current[i].update(mouse, time, dissipate);
            }

            animationFrameRef.current = requestAnimationFrame(animate);
        };

        const handleMouseMove = (e: MouseEvent) => {
            const rect = canvas.getBoundingClientRect();
            mouse.x = e.clientX - rect.left;
            mouse.y = e.clientY - rect.top;
        };
        
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('resize', updateSize); 
        
        // Always re-init if text or scale changes, or if not initialized
        if (!hasInitializedRef.current || particlesRef.current.length === 0) {
            init();
            hasInitializedRef.current = true;
        }
        
        animate();

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('resize', updateSize);
            cancelAnimationFrame(animationFrameRef.current);
        };
    }, [text, scale, density, dissipate, particleSize, turbulence]); 

    return (
        <canvas 
            ref={canvasRef} 
            className="w-full h-full pointer-events-auto cursor-default"
            style={{ touchAction: 'none' }}
        />
    );
};

export default ParticleTitle;
