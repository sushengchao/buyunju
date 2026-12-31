import { zodiacArtUrl, zodiacProfiles } from './zodiac-data.js';

// Small self-contained SVGs keep the gradients local to each card.
const sparkle = '<path id="spark" d="M0 -10Q.9 -1 7 0Q.9 1 0 10Q-.9 1 -7 0Q-.9 -1 0 -10Z"/>';
const repeat = (count, render) => Array.from({ length: count }, (_, i) => render(i)).join('');
const colors = [
    ['#12668e', '#16284f', '#b4faff'], ['#663bb4', '#262263', '#ffe3aa'], ['#414fc1', '#1c2866', '#cfdaff']
];
const symbols = [
    '<path d="M118 133a36 36 0 1 0 33 54a39 39 0 1 1-33-54Z" fill="url(#shine)"/>' +
    '<use href="#spark" transform="translate(129 159) scale(1.65)"/><use href="#spark" transform="translate(146 145) scale(.6)"/>',
    '<g fill="url(#shine)">' + repeat(8, i => '<path transform="rotate(' + i*45 + ' 120 175)" d="M120 116L127 168L120 175L113 168Z"/>') +
    '<path d="M120 97Q124 168 189 175Q124 182 120 253Q116 182 51 175Q116 168 120 97Z"/></g><circle cx="120" cy="175" r="8" fill="#fff"/>',
    '<g transform="rotate(-32 120 175)"><circle cx="120" cy="175" r="32" fill="url(#shine)"/>' +
    '<path d="M88 173C88 181 152 181 152 173V179Q120 191 88 179Z" fill="#525099"/>' +
    '<path d="M90 166C14 182 222 182 150 166C235 190 4 190 90 166Z" fill="#f9f1ff"/></g>' +
    '<use href="#spark" transform="translate(153 135) scale(.8)"/>'
];
const image = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

function artwork(index, frameOnly) {
    const [light, dark, edge] = colors[index];
    const stars = repeat(104, i => '<circle cx="' + (18 + i*47 % 205) + '" cy="' + (18 + i*i*11 % 317) +
        '" r="' + (i%3 * .35 + .35) + '" opacity="' + (.32 + i%5 * .13) + '"/>');
    const ornament = '<g fill="none" stroke="url(#shine)" stroke-width="1.25">' +
        '<path d="M14 95V36Q36 36 36 14H91L120 28L149 14H204Q204 36 226 36V95"/>' +
        '<path d="M14 14L52 52M226 14L188 52M21 68V47Q47 47 47 21H74M219 68V47Q193 47 193 21H166"/>' +
        '<path d="M104 14L120 21L136 14M81 26Q120 67 159 26"/><circle cx="120" cy="34" r="3"/>' +
        '</g><use href="#spark" transform="translate(51 51)"/><use href="#spark" transform="translate(189 51)"/>';
    const center = '<g stroke="url(#shine)" fill="none">' +
        '<ellipse cx="120" cy="175" rx="74" ry="126" stroke-opacity=".6"/>' +
        '<path d="M120 49L220 175L120 301L20 175Z" opacity=".55"/>' +
        '<ellipse cx="120" cy="175" rx="96" ry="101" stroke-dasharray="2 5"/>' +
        '<circle cx="120" cy="175" r="79"/><circle cx="120" cy="175" r="82" opacity=".4"/>' +
        '<circle cx="120" cy="175" r="64" stroke-dasharray="1 5"/>' +
        repeat(72, i => '<path transform="rotate(' + i*5 + ' 120 175)" d="M120 98v' + (i%3 ? 5 : 10) + '"/>') +
        '<path d="M120 43V94M120 256V307M20 175H40M200 175H220"/></g>' +
        repeat(8, i => '<use href="#spark" transform="rotate(' + i*45 + ' 120 175) translate(120 95) scale(.88)"/>') +
        '<use href="#spark" transform="translate(120 68) scale(1.4)"/><use href="#spark" transform="translate(120 282) scale(1.4)"/>' +
        symbols[index];
    return image('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 350" fill="' + edge + '">' +
        '<defs>' + sparkle +
        '<radialGradient id="sky" r=".65"><stop stop-color="' + light + '"/><stop offset=".67" stop-color="' + dark +
        '"/><stop offset="1" stop-color="#0b1232"/></radialGradient>' +
        '<linearGradient id="shine" x2=".8" y2="1"><stop stop-color="' + edge + '"/><stop offset=".45" stop-color="#fff9dc"/>' +
        '<stop offset=".73" stop-color="' + edge + '"/><stop offset="1" stop-color="#ddaefc"/></linearGradient></defs>' +
        (frameOnly ? '' : '<rect x="1" y="1" width="238" height="348" rx="17" fill="url(#sky)"/>' + stars + center) +
        '<g fill="none" stroke="url(#shine)"><rect x="1" y="1" rx="17" width="238" height="348" stroke-width="2"/>' +
        '<rect x="7" y="7" width="226" height="336" rx="12"/><path d="M14 95V255M226 95V255" opacity=".72"/></g>' +
        ornament + '<g transform="rotate(180 120 175)">' + ornament + '</g></svg>');
}

const backs = new Map();
export function cardBack(index) {
    if (!backs.has(index)) backs.set(index, artwork(index, false));
    const back = new Image();
    back.alt = '';
    back.src = backs.get(index);
    return back;
}

const frames = new Map();
export function cardFace(card) {
    const frame = card.id < 12 ? 1 : 0;
    if (!frames.has(frame)) frames.set(frame, artwork(frame, true));
    const face = document.createElement('span');
    face.className = 'star-face ' + (frame ? 'dawn' : 'dusk');
    const art = new Image();
    art.alt = '';
    art.src = zodiacArtUrl(card.code);
    const number = document.createElement('small');
    number.textContent = 'Nº ' + String(card.id + 1).padStart(2, '0');
    const name = document.createElement('strong');
    name.textContent = card.name;
    face.style.setProperty('--frame', 'url("' + frames.get(frame) + '")');
    face.append(number, art, name);
    return face;
}

export function zodiacDial() {
    const dial = document.createElement('div');
    dial.className = 'zodiac-dial';
    dial.setAttribute('aria-hidden', 'true');
    let i = 0;
    for (const { glyph } of zodiacProfiles.values()) {
        const sign = document.createElement('span');
        sign.style.setProperty('--angle', (i++ * 30) + 'deg');
        sign.textContent = glyph + '\uFE0E';
        dial.append(sign);
    }
    return dial;
}
