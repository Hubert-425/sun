
// A procedural audio synthesizer using Web Audio API

type MusicTheme = 'CALM' | 'DARK' | 'BRIGHT' | 'NONE';

class AudioController {
    ctx: AudioContext | null = null;
    masterGain: GainNode | null = null;
    musicGain: GainNode | null = null;
    sfxGain: GainNode | null = null;
    
    isMuted: boolean = false;
    
    // Loops
    heartbeatInterval: number | null = null;
    birdsInterval: number | null = null;
    musicInterval: number | null = null;
    
    currentTheme: MusicTheme = 'NONE';

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.5; // Increased overall volume slightly
            this.masterGain.connect(this.ctx.destination);

            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = 0.6; // Increased music volume significantly for immersion
            this.musicGain.connect(this.masterGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = 0.5; 
            this.sfxGain.connect(this.masterGain);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // --- Core Generators ---

    // Play a tone with ADSR envelope
    playTone(freq: number, type: OscillatorType, duration: number, vol: number = 1, attack: number = 0.01, release: number = 0.1, output: GainNode | null = null) {
        if (!this.ctx || !this.masterGain || this.isMuted) return;
        const target = output || this.sfxGain || this.masterGain;

        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(vol, t + attack);
        gain.gain.exponentialRampToValueAtTime(0.001, t + attack + duration + release);

        osc.connect(gain);
        gain.connect(target!);

        osc.start(t);
        osc.stop(t + attack + duration + release + 0.1);
    }

    // Soft Noise for Dash/Wind
    playFilteredNoise(duration: number, vol: number = 1) {
        if (!this.ctx || !this.sfxGain || this.isMuted) return;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(400, this.ctx.currentTime); // Low frequency for "soft" whoosh
        filter.frequency.linearRampToValueAtTime(100, this.ctx.currentTime + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + duration);
        
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        noise.start();
    }

    // --- SFX Presets ---

    playClick() {
        this.init();
        // Soft blip
        this.playTone(800, 'sine', 0.05, 0.3, 0.005, 0.05);
    }

    playParticleInteract() {
        // Disabled interaction sound as requested
    }

    playOrbAppear() {
        this.init();
        this.playTone(300, 'sine', 0.3, 0.3, 0.1, 0.5);
    }

    playOrbReveal() {
        this.init();
        this.playTone(400, 'triangle', 0.2, 0.2);
        this.playTone(600, 'sine', 0.4, 0.2, 0.1);
    }

    playTeamAssemble() {
        this.init();
        this.playTone(200, 'sawtooth', 0.5, 0.1, 0.05, 0.5);
    }

    playCountdown(isFinal: boolean = false) {
        this.init();
        if (isFinal) {
            this.playTone(880, 'square', 0.3, 0.2, 0.01, 0.5);
        } else {
            this.playTone(440, 'triangle', 0.1, 0.1); 
        }
    }

    playChargeComplete() {
        this.init();
        this.playTone(800, 'sine', 0.5, 0.1, 0.2, 0.5);
        this.playTone(1200, 'sine', 0.5, 0.05, 0.3, 0.5);
    }

    playDash() {
        this.init();
        // Replaced sawtooth with soft filtered noise (Airy)
        this.playFilteredNoise(0.4, 0.5);
    }

    playPowerUpSpawn() {
        this.init();
        this.playTone(1000, 'sine', 0.5, 0.2, 0.5, 0.5);
    }

    playPowerUpCollect() {
        this.init();
        this.playTone(1500, 'sine', 0.1, 0.2);
        this.playTone(2000, 'sine', 0.1, 0.2, 0.05);
    }

    playAlert() { 
        this.init();
        this.playTone(600, 'sine', 0.3, 0.2);
        setTimeout(() => this.playTone(600, 'sine', 0.3, 0.2), 250);
    }

    playNightmareWin() {
        this.init();
        this.playTone(100, 'sawtooth', 1.0, 0.4, 0.01, 2.0);
        this.playTone(150, 'square', 0.8, 0.3, 0.1, 1.5);
    }

    playDreamWin() {
        this.init();
        // Major Chord Arpeggio
        this.playTone(523.25, 'sine', 0.5, 0.3); // C5
        setTimeout(() => this.playTone(659.25, 'sine', 0.5, 0.3), 100); // E5
        setTimeout(() => this.playTone(783.99, 'sine', 0.8, 0.3), 200); // G5
    }

    playDraw() {
        this.init();
        this.playTone(400, 'triangle', 0.5, 0.3);
        setTimeout(() => this.playTone(380, 'triangle', 0.5, 0.3), 300);
    }

    // --- Ambient Loops (SFX) ---

    startHeartbeat(level: number) { // level 0 to 1
        this.stopAmbient();
        if (!this.ctx) return;
        
        const intervalMs = Math.max(300, 1000 - level * 700); 
        // Level 1 (level approx 0.33) -> Much softer volume requested
        // If level is low, volume is very low.
        let volume = level < 0.4 ? 0.1 : 0.3 + level * 0.6;
        
        const beat = () => {
            // Low thud
            this.playTone(60, 'sine', 0.1, volume, 0.01, 0.05, this.sfxGain);
            setTimeout(() => {
                this.playTone(50, 'sine', 0.1, volume * 0.8, 0.01, 0.1, this.sfxGain);
            }, 150);
        };
        beat();
        this.heartbeatInterval = window.setInterval(beat, intervalMs);
    }

    startBirds(level: number) {
        this.stopAmbient();
        if (!this.ctx) return;

        const density = 2000 - level * 1500; 
        const chirp = () => {
            if (Math.random() < 0.3 + level * 0.5) {
                const f = 2000 + Math.random() * 2000;
                this.playTone(f, 'sine', 0.1, 0.05 + level * 0.1, 0.01, 0.1, this.sfxGain);
            }
        };
        this.birdsInterval = window.setInterval(chirp, 200);
    }

    stopAmbient() {
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
        if (this.birdsInterval) clearInterval(this.birdsInterval);
        this.heartbeatInterval = null;
        this.birdsInterval = null;
    }

    // --- Generative Music System ---

    setMusic(theme: MusicTheme) {
        if (this.currentTheme === theme) return;
        this.stopMusic();
        this.currentTheme = theme;
        this.init();

        if (theme === 'CALM') this.startCalmMusic();
        if (theme === 'DARK') this.startDarkMusic();
        if (theme === 'BRIGHT') this.startBrightMusic();
    }

    stopMusic() {
        if (this.musicInterval) clearInterval(this.musicInterval);
        this.musicInterval = null;
    }

    startCalmMusic() {
        // Changed to "Depressive Dark / Melancholic" as requested
        // Low Minor Scale Pads (A Minor: A, C, E)
        const scale = [110.00, 130.81, 164.81, 220.00]; // Low A2, C3, E3, A3
        
        const playNote = () => {
            const freq = scale[Math.floor(Math.random() * scale.length)];
            // Long attack, very long release -> Melancholic Pad
            this.playTone(freq, 'sine', 3.0, 0.2, 1.5, 4.0, this.musicGain);
            
            // Occasional dissonant overtone
            if(Math.random() > 0.8) {
                this.playTone(freq * 1.5, 'sine', 2.0, 0.05, 1.0, 3.0, this.musicGain);
            }
        };
        
        playNote();
        this.musicInterval = window.setInterval(playNote, 3000); // Very slow tempo
    }

    startDarkMusic() {
        // Oppressive, Scary, Deep Drones
        const playDrone = () => {
            // Low cluster: D1, Eb1 (Semitone clash), F1
            const freqs = [36.71, 38.89, 43.65]; 
            const f = freqs[Math.floor(Math.random() * freqs.length)];
            
            // Louder, Sawtooth/Triangle for edge
            this.playTone(f, 'triangle', 4.0, 0.25, 1.0, 2.0, this.musicGain);
            this.playTone(f * 2.01, 'sine', 3.0, 0.1, 2.0, 2.0, this.musicGain); // Detuned octave
            
            // Eerie high pitch whistle
            if (Math.random() > 0.7) {
                this.playTone(500 + Math.random()*100, 'sine', 1.5, 0.05, 0.5, 1.5, this.musicGain);
            }
        };
        playDrone();
        this.musicInterval = window.setInterval(playDrone, 2500);
    }

    startBrightMusic() {
        // Still kept somewhat muted/dreamy but slightly more hopeful for "Dream Winning"
        // F Major 7 chords
        const scale = [349.23, 440.00, 523.25, 659.25]; // F4 A4 C5 E5
        
        const playArp = () => {
            const f = scale[Math.floor(Math.random() * scale.length)];
            this.playTone(f, 'sine', 0.5, 0.15, 0.1, 0.8, this.musicGain);
        };
        playArp();
        this.musicInterval = window.setInterval(playArp, 600);
    }
}

export const audio = new AudioController();
