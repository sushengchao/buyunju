const sampleRate = 22050;
const tau = Math.PI * 2;

const arrangements = {
    fire: { harmony: [0, 5, 7, 0], scale: [0, 2, 4, 7, 9], melody: [0, 2, 4, 3, 2, 1], brightness: 0.48 },
    earth: { harmony: [0, -3, 5, 0], scale: [0, 2, 4, 7, 9], melody: [2, 0, 1, 3, 2, 0], brightness: 0.22 },
    air: { harmony: [0, 7, 5, 7], scale: [0, 2, 4, 7, 11], melody: [0, 3, 1, 4, 2, 3], brightness: 0.36 },
    water: { harmony: [0, -4, 3, 0], scale: [0, 3, 5, 7, 10], melody: [2, 4, 3, 1, 2, 0], brightness: 0.17 }
};

function addTone(samples, pitch, start, length, level, brightness, soft = false) {
    const first = Math.round(start * sampleRate);
    const count = Math.min(Math.round(length * sampleRate), samples.length - first);
    const phase = tau * 440 * 2 ** ((pitch - 69) / 12) / sampleRate;
    const attack = sampleRate * (soft ? 0.7 : 0.035);
    for (let index = 0; index < count; index++) {
        const position = index / count;
        const envelope = Math.min(1, index / attack) * (1 - position) ** (soft ? 1.7 : 3.3);
        const angle = index * phase;
        const tone = Math.sin(angle) + brightness * Math.sin(2 * angle) + brightness * 0.2 * Math.sin(3 * angle);
        samples[first + index] += level * envelope * tone;
    }
}

export function renderMusic({ theme, pitch, tempo, variation }) {
    const { harmony, scale, melody, brightness } = arrangements[theme];
    const beat = 60 / tempo;
    const samples = new Float32Array(Math.ceil(sampleRate * 32 * beat));
    for (const [index, chord] of harmony.entries()) {
        const start = index * 8 * beat;
        for (const [position, note] of [0, theme === 'water' ? 3 : 4, 7].entries()) {
            addTone(samples, pitch + chord + note, start + position * 0.13, 7.75 * beat, 0.075, 0.12, true);
        }
        addTone(samples, pitch + chord - 12, start, 6 * beat, 0.13, 0.10, true);

        for (const [step, offset] of [0.5, 1.75, 3, 4.5, 5.75, 7].entries()) {
            const degree = melody[(step + index + variation) % melody.length];
            const note = pitch + chord + 12 + scale[degree];
            const time = start + offset * beat;
            addTone(samples, note, time, 1.5 * beat, step % 3 === 0 ? 0.19 : 0.14, brightness);
            addTone(samples, note, time + 0.54 * beat, 1.4 * beat, 0.048, brightness * 0.45);
        }
    }
    return wav(samples);
}

function wav(samples) {
    const size = samples.length * 2;
    const buffer = new ArrayBuffer(44 + size);
    const data = new DataView(buffer);
    data.setUint32(0, 0x52494646); // RIFF
    data.setUint32(4, 36 + size, true);
    data.setUint32(8, 0x57415645); // WAVE
    data.setUint32(12, 0x666d7420); // fmt
    data.setUint32(16, 16, true);
    data.setUint16(20, 1, true);
    data.setUint16(22, 1, true);
    data.setUint32(24, sampleRate, true);
    data.setUint32(28, sampleRate * 2, true);
    data.setUint16(32, 2, true);
    data.setUint16(34, 16, true);
    data.setUint32(36, 0x64617461); // data
    data.setUint32(40, size, true);

    for (let index = 0; index < samples.length; index++) {
        const fade = Math.min(1, index / 440, (samples.length - 1 - index) / 3300);
        const sample = Math.tanh(samples[index] * 1.8) * fade;
        data.setInt16(44 + index * 2, Math.round(sample * 32767), true);
    }
    return new Blob([buffer], { type: 'audio/wav' });
}
