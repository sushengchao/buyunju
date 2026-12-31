// Original line illustrations in a 100 × 100 square. No external artwork is loaded.
const emblems = [
    'M8 85L29 58L42 69L65 43L92 85ZM29 58L26 29L48 15L70 29L64 43M47 15V38M26 29H70L48 43Z M40 42L29 59M42 69L65 43 M68 15L87 7L81 27L77 17Z',
    'M18 85L79 20M24 90L86 25L79 20M59 12L62 24L74 27L62 30L59 42L56 30L44 27L56 24ZM25 60C-5 37 13 16 31 33S62 63 74 52S98 60 82 68S55 61 40 48',
    'M15 86V33H29V86M71 86V33H85V86M10 33H34M66 33H90M9 86H91M38 86V66Q50 46 62 66V86M59 13A19 19 0 1 0 69 40Q46 40 59 13Z',
    'M18 54Q9 39 8 23L35 39L50 9L65 39L92 23Q91 39 82 54ZM18 62H82M50 61V94M50 83Q28 87 23 70Q43 68 50 83M50 88Q52 68 77 70Q68 90 50 88',
    'M14 84H86M24 84V39H37V84M63 84V39H76V84M16 39H84V24L50 7L16 24ZM30 27H70M45 84V59H55V84M8 91H92',
    'M48 11V50M31 26H65M40 39H56M23 81L73 31M18 76L32 90M23 69L37 83M78 81L28 31M83 76L69 90M77 69L63 83 M18 14A10 10 0 1 0 18.1 14M79 14A10 10 0 1 0 79.1 14',
    'M50 85C-31 24 30-2 50 32C70-2 131 24 50 85ZM50 72C10 43 30 22 50 47C70 22 90 43 50 72ZM50 5V18',
    'M50 10L76 38L66 71H34L24 38ZM50 10V70M24 38L5 21L12 47L28 54M76 38L95 21L88 47L72 54M11 33L25 46M89 33L75 46M33 72A10 10 0 1 0 33.1 72M67 72A10 10 0 1 0 67.1 72',
    'M50 47Q20 10 17 41C13 76 48 49 52 44C100-12 92 88 50 47ZM50 47C22 23 21 56 39 48M50 47C78 71 79 38 61 46M50 9V19M50 74V88M43 81H57',
    'M21 86H79L70 78V36L50 16L30 36V78ZM23 36H77M29 77H71M43 20A9 9 0 1 1 57 20M50 44L54 55L63 59L54 63L50 73L46 63L37 59L46 55Z',
    'M50 9A41 41 0 1 0 50.1 9M50 17A33 33 0 1 0 50.1 17M50 40A10 10 0 1 0 50.1 40M50 17V40M50 60V83M17 50H40M60 50H83M27 27L43 43M57 57L73 73M73 27L57 43M43 57L27 73',
    'M50 9V84M30 86H70M8 30H92M20 30L5 62H35L20 30M80 30L65 62H95L80 30M5 62Q20 92 35 62M65 62Q80 92 95 62M43 20L50 10L57 20L50 30Z',
    'M15 12H85M50 12V30L35 46L58 53L50 30M50 51V69M31 59L50 69L69 59M50 69A9 9 0 1 0 50.1 69M50 62A16 16 0 1 0 50.1 62',
    'M48 91Q24 71 20 40Q38 38 50 55Q61 37 80 40Q74 73 48 91ZM50 54Q36 32 50 8Q66 32 50 54M48 91Q45 67 68 51M48 91Q48 71 32 52M20 40L8 24M80 40L92 24',
    'M9 15H44L34 39H19ZM26 39V61M15 61H37M56 47H91L81 71H66ZM73 71V92M62 92H84M42 19Q71 13 73 41M77 32L73 41L64 36M56 74Q29 86 26 67',
    'M50 87L19 63L12 14L37 35H63L88 14L81 63ZM26 49L40 55M74 49L60 55M45 73L50 78L55 73M50 13L57 23L50 32L43 23Z',
    'M20 87L36 27H64L80 87ZM36 27L28 14H44V23H56V14H72L64 27M41 87V72Q50 59 59 72V87M78 3L48 39L61 40L38 62M29 46L12 38M72 58L90 48',
    'M50 4L59 33L83 17L67 41L96 50L67 59L83 83L59 67L50 96L41 67L17 83L33 59L4 50L33 41L17 17L41 33ZM50 22L58 50L50 78L42 50ZM22 50H78',
    'M61 10A40 40 0 1 0 90 59A35 35 0 0 1 61 10ZM68 28L71 38L81 41L71 44L68 54L65 44L55 41L65 38Z',
    'M50 25A25 25 0 1 0 50.1 25M50 31A19 19 0 1 0 50.1 31M50 18V4M50 82V96M18 50H4M82 50H96M27 27L17 17M73 73L83 83M73 27L83 17M27 73L17 83',
    'M25 59Q51 46 62 15L87 43Q52 45 37 70ZM25 59L14 69L26 81L37 70M64 38L45 70L70 89L75 45M53 57L68 69M64 54L56 70M41 5L47 17M83 7L76 17',
    'M50 8A32 42 0 1 0 50.1 8M50 8A15 42 0 1 0 50.1 8M19 50H82M23 29Q50 40 77 29M23 71Q50 60 77 71M5 79Q50 57 95 21'
];
const suits = [
    'M45 91L50 9L55 91ZM50 40Q21 37 19 15Q48 17 50 40M50 59Q77 54 81 30Q56 32 50 59',
    'M15 19H85Q81 58 50 62Q19 58 15 19ZM50 62V86M27 87H73M19 29H81M50 35L57 43L50 51L43 43Z',
    'M50 3L61 29L55 68H45L39 29ZM50 3V65M22 74L30 66H70L78 74M46 69V91H54V69M40 94H60',
    'M50 9A41 41 0 1 0 50.1 9M50 17L70 77L18 39H82L30 77Z'
];
const tones = [['#a494fc','#50398c'],['#ffac7a','#963e61'],['#8fe6ff','#226686'],['#bfceff','#445996'],['#8df3d2','#286668']];
const generated = new Map();
const repeat = (n, render) => Array.from({length:n}, (_, i) => render(i)).join('');

export function illustration(card) {
    if (generated.has(card.id)) return generated.get(card.id);
    const [light, dark] = tones[card.group];
    const gold = '#ffdfa9';
    const motif = card.group ? suits[card.group-1] : emblems[card.id];
    const rank = !card.group ? ['0','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI'][card.rank]
        : card.rank > 10 ? ['PAGE','KNIGHT','QUEEN','KING'][card.rank-11] : String(card.rank);
    const points = card.group && card.rank <= 10 ? card.rank : 8;
    const stars = repeat(78, i => '<circle cx="' + (18+(i*37+card.id*23)%204) + '" cy="' + (26+(i*i*17+card.id*5)%258) +
        '" r="' + (.42 + (i%4)*.24) + '"/>');
    const trim = '<path d="M16 69V36Q36 36 36 16H90L120 27L150 16H204Q204 36 224 36V69M16 16L45 45M224 16L195 45M16 92V134M224 92V134"/>' +
        '<path d="M120 47V73M112 60H128M31 49V66M23 57H39M209 49V66M201 57H217"/>';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 360">' +
        '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#101734"/><stop offset=".47" stop-color="' + dark +
        '"/><stop offset=".78" stop-color="' + light + '"/><stop offset="1" stop-color="#15143b"/></linearGradient>' +
        '<radialGradient id="halo"><stop stop-color="' + dark + '"/><stop offset=".73" stop-color="#141737"/><stop offset="1" stop-color="' + light + '" stop-opacity="0"/></radialGradient></defs>' +
        '<rect width="240" height="360" rx="16" fill="url(#sky)"/><g fill="white" opacity=".77">' + stars + '</g>' +
        '<circle cx="120" cy="159" r="109" fill="url(#halo)"/>' +
        '<g stroke="' + light + '" stroke-width="1.3" fill="none"><circle cx="120" cy="159" r="82"/><circle cx="120" cy="159" r="87" stroke-dasharray="1 5"/>' +
        '<ellipse cx="120" cy="159" rx="111" ry="62" transform="rotate(-32 120 159)" opacity=".5"/>' +
        repeat(60, i => '<path d="M120 79v' + (i%5 ? 3 : 8) + '" transform="rotate(' + i*6 + ' 120 159)"/>') + '</g>' +
        '<g fill="' + gold + '">' + repeat(points,i=>'<path d="M120 83L123 91L120 99L117 91Z" transform="rotate(' + i*360/points + ' 120 159)"/>') + '</g>' +
        '<g fill="none" stroke="' + gold + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(65 104) scale(1.1)"><path d="' + motif + '"/></g>' +
        '<path fill="' + dark + '" d="M0 266L35 232L69 253L101 240L151 268L203 222L240 253V360H0Z"/>' +
        '<path fill="#151938" d="M0 297V241L66 270L92 258L159 287L181 264L240 246V360H0Z"/>' +
        '<path fill="#0b122d" d="M0 268L64 286L132 271L174 279L240 263V360H0Z"/>' +
        '<g fill="none" stroke="' + gold + '"><rect x="2" y="2" width="236" height="356" rx="15" stroke-width="2"/>' +
        '<rect x="9" y="9" width="222" height="342" rx="10"/>' + trim + '<g transform="rotate(180 120 180)">' + trim + '</g>' +
        '<path d="M50 312H190M62 318H178" opacity=".55"/></g><g fill="' + gold + '" text-anchor="middle">' +
        '<text x="120" y="46" font-family="Georgia,serif" font-size="18" letter-spacing="2">' + rank + '</text>' +
        '<text x="120" y="302" font-family="Microsoft YaHei,sans-serif" font-size="21" letter-spacing="3">' + card.name + '</text></g></svg>';
    const source = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    generated.set(card.id,source);
    return source;
}
