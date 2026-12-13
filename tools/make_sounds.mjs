// Generates small placeholder sound effects as WAV files.
// Run:  node tools/make_sounds.mjs
import {writeFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'audio');
mkdirSync(OUT, {recursive: true});
const RATE = 44100;

function writeWav(name, samples){
    const data = Buffer.alloc(samples.length * 2);
    samples.forEach((v, i) => data.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767 | 0, i * 2));
    const h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
    h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24);
    h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
    writeFileSync(path.join(OUT, name), Buffer.concat([h, data]));
    console.log(`${name}: ${(samples.length / RATE).toFixed(2)}s`);
}

// Energy pellet: a quick electric zap-up. A rising sweep with a buzzing FM shimmer and a crackle at the start.
{
    const n = Math.floor(RATE * 0.24), s = new Array(n);
    let phase = 0, seed = 777;
    for(let i = 0; i < n; i++){
        const t = i / RATE, p = Math.min(1, t / 0.16);
        const f = 450 * Math.pow(4, p);                                   // 450 Hz up to 1800 Hz
        phase += 2 * Math.PI * f / RATE;
        const buzz = Math.sin(phase + 2.2 * Math.sin(2 * Math.PI * 95 * t));            // electric shimmer
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const crackle = (seed / 0x7fffffff * 2 - 1) * Math.exp(-t * 60) * 0.35;
        const env = Math.min(1, t / 0.003) * Math.exp(-Math.max(0, t - 0.08) * 16);
        s[i] = (buzz * 0.55 + Math.sin(phase * 0.5) * 0.25 + crackle) * env;
    }
    writeWav('coin.wav', s.map(v => v * 0.85));       // (file name kept: the game loads coin.wav)
}

// Charge shot: a rising hum while you hold the button
{
    const n = Math.floor(RATE * 1.4), s = new Array(n);
    let phase = 0;
    for(let i = 0; i < n; i++){
        const t = i / RATE, f = 180 + 720 * (t / 1.4) ** 1.4;
        phase += 2 * Math.PI * f / RATE;
        const trem = 0.75 + 0.25 * Math.sin(2 * Math.PI * 14 * t);
        s[i] = (Math.sin(phase) * 0.55 + Math.sin(phase * 2) * 0.2) * trem * (0.25 + 0.75 * t / 1.4) * Math.min(1, t / 0.03);
    }
    writeWav('charge.wav', s);
}
// Charge ready: bright two-note chime
{
    const n = Math.floor(RATE * 0.3), s = new Array(n).fill(0);
    [[1568, 0], [2093, 0.07]].forEach(([freq, start]) => {
        for(let i = 0; i < RATE * 0.22; i++){
            const k = Math.floor(start * RATE) + i; if(k >= n) break;
            const t = i / RATE;
            s[k] += Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 16) * 0.5;
        }
    });
    writeWav('charge_ready.wav', s);
}
// Big shot: a low whoosh falling in pitch with a burst of noise
{
    const n = Math.floor(RATE * 0.5), s = new Array(n);
    let phase = 0, seed = 12345;
    for(let i = 0; i < n; i++){
        const t = i / RATE, f = 90 + 700 * Math.exp(-t * 7);
        phase += 2 * Math.PI * f / RATE;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const noise = (seed / 0x7fffffff * 2 - 1) * Math.exp(-t * 14);
        s[i] = (Math.sin(phase) * 0.7 * Math.exp(-t * 5) + noise * 0.4) * Math.min(1, t / 0.004);
    }
    writeWav('big_shot.wav', s);
}

// Countdown beep (3, 2, 1; the game plays it higher for GO)
{
    const n = Math.floor(RATE * 0.18), s = new Array(n);
    for(let i = 0; i < n; i++){
        const t = i / RATE;
        s[i] = Math.sin(2 * Math.PI * 660 * t) * Math.exp(-t * 14) * Math.min(1, t / 0.003) * 0.8
             + Math.sin(2 * Math.PI * 1320 * t) * Math.exp(-t * 22) * 0.2;
    }
    writeWav('beep.wav', s);
}
// Hyperdrive: a rising engine whine plus a growing rush of air, then a snap as the ship jumps
{
    const dur = 2.5, n = Math.floor(RATE * dur), s = new Array(n);
    let phase = 0, lp = 0, seed = 4242;
    for(let i = 0; i < n; i++){
        const t = i / RATE, p = Math.min(1, t / 2.1);
        const f = 70 * Math.pow(22, p * p);                              // 70 Hz up to ~1500 Hz, speeding up
        phase += 2 * Math.PI * f / RATE;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const noise = seed / 0x7fffffff * 2 - 1;
        const k = 0.03 + 0.5 * p;                                        // the air rush gets brighter
        lp += (noise - lp) * k;
        const saw = ((phase / (2 * Math.PI)) % 1) * 2 - 1;
        let amp = 0.15 + 0.85 * p * p;
        if(t > 2.1) amp *= Math.max(0, 1 - (t - 2.1) / 0.4);            // sudden jump: cut off
        s[i] = (saw * 0.28 + Math.sin(phase) * 0.3 + lp * 0.9) * amp * Math.min(1, t / 0.15) * 0.8;
    }
    writeWav('hyperdrive.wav', s);
}
// Rocket flying along the map: a smooth, quiet whoosh that swells and fades
{
    const dur = 2.4, n = Math.floor(RATE * dur), s = new Array(n);
    let phase = 0, lp = 0, seed = 99;
    for(let i = 0; i < n; i++){
        const t = i / RATE, env = Math.sin(Math.PI * Math.min(1, t / dur)) ** 1.5;
        const f = 95 + 60 * Math.sin(Math.PI * t / dur) + 4 * Math.sin(2 * Math.PI * 7 * t);
        phase += 2 * Math.PI * f / RATE;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        lp += ((seed / 0x7fffffff * 2 - 1) - lp) * 0.08;
        const saw = ((phase / (2 * Math.PI)) % 1) * 2 - 1;
        s[i] = (saw * 0.22 + Math.sin(phase) * 0.3 + lp * 0.8) * env * 0.7;
    }
    writeWav('map_fly.wav', s);
}
