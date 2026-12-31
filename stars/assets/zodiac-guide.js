import { zodiacArtUrl, zodiacElements, zodiacProfiles } from './zodiac-data.js';

export function setupZodiacGuide({ byId, playSign }) {
    const section = byId('zodiac-guide');
    const title = byId('zodiac-guide-title');
    const art = byId('zodiac-art');
    const motion = byId('zodiac-motion');
    let activeSign;

    byId('zodiac-guide-play').addEventListener('click', () => playSign(activeSign));
    motion.addEventListener('click', () => {
        const paused = section.toggleAttribute('data-motion-paused');
        motion.textContent = paused ? '恢复动效' : '暂停动效';
    });
    return {
        show(code) {
            const profile = zodiacProfiles.get(code);
            section.hidden = !profile;
            if (!profile) {
                activeSign = undefined;
                art.replaceChildren();
                return;
            }
            if (code === activeSign) return;
            activeSign = code;
            section.dataset.theme = profile.theme;
            section.dataset.sign = code;
            const illustration = new Image();
            illustration.alt = '';
            illustration.decoding = 'async';
            illustration.src = zodiacArtUrl(code);
            art.replaceChildren(illustration);
            title.textContent = profile.name;
            byId('zodiac-guide-english').textContent = profile.english;
            byId('zodiac-guide-glyph').textContent = profile.glyph + '\uFE0E';
            byId('zodiac-guide-dates').textContent = profile.dates;
            byId('zodiac-guide-element').textContent = zodiacElements[profile.theme];
            byId('zodiac-guide-symbol').textContent = profile.symbol;
            byId('zodiac-guide-modality').textContent = profile.modality;
            byId('zodiac-guide-ruler').textContent = profile.ruler;
            const modernRuler = byId('zodiac-guide-modern-ruler');
            modernRuler.hidden = !profile.modernRuler;
            modernRuler.textContent = profile.modernRuler ? `现代：${profile.modernRuler}` : '';
            byId('zodiac-guide-opposite').textContent = `对宫 · ${zodiacProfiles.get(profile.opposite).name}`;
            byId('zodiac-guide-summary').textContent = profile.summary;
            byId('zodiac-guide-work').textContent = profile.work;
            byId('zodiac-guide-relationships').textContent = profile.relationships;
            title.focus({ preventScroll: true });
        }
    };
}
