import { signs, zodiacElements, zodiacProfiles } from './zodiac-data.js';
import { renderMusic } from './music-audio.js';

const tracks = new Map([
    ['ARIES',       { title: '晨焰', pitch: 53, tempo: 98, variation: 0 }],
    ['TAURUS',      { title: '苔径', pitch: 48, tempo: 72, variation: 0 }],
    ['GEMINI',      { title: '双向微风', pitch: 55, tempo: 96, variation: 0 }],
    ['CANCER',      { title: '月湾', pitch: 50, tempo: 67, variation: 0 }],
    ['LEO',         { title: '金色天幕', pitch: 57, tempo: 92, variation: 2 }],
    ['VIRGO',       { title: '雨后书页', pitch: 52, tempo: 78, variation: 2 }],
    ['LIBRA',       { title: '晚风回廊', pitch: 51, tempo: 84, variation: 2 }],
    ['SCORPIO',     { title: '深海回声', pitch: 47, tempo: 74, variation: 2 }],
    ['SAGITTARIUS', { title: '越过地平线', pitch: 55, tempo: 102, variation: 4 }],
    ['CAPRICORN',   { title: '冬山远光', pitch: 45, tempo: 70, variation: 4 }],
    ['AQUARIUS',    { title: '蓝色频率', pitch: 58, tempo: 90, variation: 4 }],
    ['PISCES',      { title: '漂浮的梦', pitch: 53, tempo: 64, variation: 4 }]
]);
const playlist = [...tracks.keys()];

export function setupMusic({ byId, message }) {
    const player = byId('music-player');
    const audio = byId('music-audio');
    const play = byId('music-play');
    const sign = byId('music-sign');
    const follow = byId('music-follow');
    const position = byId('music-position');
    const expand = byId('music-expand');
    let selected = playlist[0];
    let pageSign;
    let profileSign;
    let following = true;
    let source;

    for (const code of playlist) sign.add(new Option(signs.get(code), code));
    audio.volume = 0.65;

    function updateTrack() {
        const profile = zodiacProfiles.get(selected);
        player.dataset.theme = profile.theme;
        sign.value = selected;
        byId('music-title').textContent = tracks.get(selected).title;
        byId('music-glyph').textContent = profile.glyph + '\uFE0E';
        byId('music-caption').textContent = `${profile.name} · ${zodiacElements[profile.theme]}`;
    }

    function updatePlayback() {
        const playing = !audio.paused;
        expand.toggleAttribute('data-playing', playing);
        expand.setAttribute('aria-label', playing ? '星座音乐，正在播放' + tracks.get(selected).title : '星座音乐');
        play.setAttribute('aria-label', playing ? '暂停' : '播放');
        play.firstElementChild.textContent = playing ? 'Ⅱ' : '▶';
    }

    function updatePosition() {
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        position.disabled = !duration;
        position.max = duration || 1;
        position.value = audio.currentTime;
        byId('music-time').textContent = `${timeLabel(audio.currentTime)} / ${timeLabel(duration)}`;
    }

    async function startPlayback() {
        message('music-status');
        if (!source) {
            const theme = zodiacProfiles.get(selected).theme;
            source = URL.createObjectURL(renderMusic({ ...tracks.get(selected), theme }));
            audio.src = source;
        }
        const playingSource = source;
        try {
            await audio.play();
        } catch (error) {
            if (source === playingSource && error.name !== 'AbortError') {
                message('music-status', '暂时无法播放，请重新点击播放。');
            }
        }
    }

    function selectTrack(code, autoplay = !audio.paused) {
        if (code === selected) {
            if (autoplay && audio.paused) startPlayback();
            return;
        }
        if (source) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
            URL.revokeObjectURL(source);
            source = null;
        }
        selected = code;
        updateTrack();
        updatePlayback();
        updatePosition();
        message('music-status');
        if (autoplay) startPlayback();
    }

    function followMatch(autoplay) {
        if (following) selectTrack(pageSign || profileSign || playlist[0], autoplay);
    }

    function setFollowing(next, autoplay) {
        following = next;
        follow.setAttribute('aria-pressed', String(next));
        followMatch(autoplay);
    }

    function move(offset) {
        setFollowing(false);
        const index = (playlist.indexOf(selected) + playlist.length + offset) % playlist.length;
        selectTrack(playlist[index]);
    }

    byId('music-prev').addEventListener('click', () => move(-1));
    byId('music-next').addEventListener('click', () => move(1));
    play.addEventListener('click', () => {
        if (audio.paused) startPlayback();
        else audio.pause();
    });
    sign.addEventListener('change', () => {
        setFollowing(false);
        selectTrack(sign.value);
    });
    follow.addEventListener('click', () => setFollowing(!following));
    function setExpanded(expanded) {
        const restoreFocus = !expanded && player.contains(document.activeElement);
        player.hidden = !expanded;
        expand.setAttribute('aria-expanded', String(expanded));
        if (expanded) byId('music-close').focus({ preventScroll: true });
        else if (restoreFocus) expand.focus({ preventScroll: true });
    }
    expand.addEventListener('click', () => setExpanded(player.hidden));
    byId('music-close').addEventListener('click', () => setExpanded(false));
    document.addEventListener('click', event => {
        if (!player.hidden && !player.contains(event.target) && !expand.contains(event.target)) setExpanded(false);
    });
    document.addEventListener('keydown', event => {
        if (!player.hidden && event.key === 'Escape') setExpanded(false);
    });
    position.addEventListener('input', () => { audio.currentTime = Number(position.value); });
    for (const event of ['play', 'pause', 'emptied']) audio.addEventListener(event, updatePlayback);
    for (const event of ['loadedmetadata', 'timeupdate', 'emptied']) audio.addEventListener(event, updatePosition);

    updateTrack();
    return {
        collapse() {
            setExpanded(false);
        },
        playSign(code) {
            if (!tracks.has(code)) return;
            pageSign = code;
            setFollowing(true, true);
        },
        matchPage(code) {
            if (!tracks.has(code)) return;
            pageSign = code;
            followMatch();
        },
        matchProfile(code) {
            profileSign = tracks.has(code) ? code : null;
            followMatch();
        }
    };
}

function timeLabel(seconds) {
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, '0')}`;
}
