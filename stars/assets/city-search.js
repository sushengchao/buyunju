import { cities } from './cities.js';
import { locations } from './city-index.js';

// Build the index only on the first local search. Source order is descending population.
const presets = new Map(cities.map(([name, lat, lng]) => [lat + ',' + lng, name]));
const index = locations.map(([aliases, country, latitude, longitude, timezone]) => {
    const names = aliases.split('|');
    const preset = presets.get(latitude + ',' + longitude);
    if (preset && !names.includes(preset)) names.push(preset);
    const keys = names.map(name => name.toLowerCase());
    return { names, keys, text: keys.join('|'), country, latitude, longitude, timezone };
});

export function searchCities(query) {
    const text = query.trim().toLowerCase();
    const exact = [], partial = [];
    let count = 0;
    if (text.length < 2 || text.includes('|')) return { count, rows: [] };
    for (const city of index) {
        if (!city.text.includes(text)) continue;
        count++;
        const match = city.keys.indexOf(text);
        const target = match < 0 ? partial : exact;
        if (target.length >= 15) continue;
        const name = city.names[match < 0 ? city.keys.findIndex(key => key.includes(text)) : match];
        const { country, latitude, longitude, timezone } = city;
        target.push({ name, country, latitude, longitude, timezone });
    }
    return { count, rows: exact.concat(partial).slice(0, 15) };
}
