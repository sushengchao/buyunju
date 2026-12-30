import { forecast } from './astro-events.js';

self.onmessage = ({data}) => {
    try { self.postMessage(forecast(data)); }
    catch { self.postMessage({error:true}); }
};
