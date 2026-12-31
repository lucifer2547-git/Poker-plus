import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './index.css';
import './record/record.css';
import App from './App.jsx';
import { DEMO } from './lib/api.ts';
import { demoHands } from './lib/demo.ts';
import { boot, getState, handsOf, ls, save } from './lib/store.ts';

boot().then(async () => { if (!DEMO || (handsOf(getState()).length && ls.get('pp_demo', 0) === 2)) return; ls.set('pp_demo', 2); for (const h of demoHands()) await save('hand', h).catch(() => {}); });
createRoot(document.getElementById('root')).render(<App />);
if (!DEMO && import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
