import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './index.css';
import './record/record.css';
import App from './App.jsx';
import { DEMO } from './lib/api.ts';
import { sampleHand } from './lib/demo.ts';
import { boot, getState, handsOf, save } from './lib/store.ts';

boot().then(() => { if (DEMO && !handsOf(getState()).length) save('hand', sampleHand()).catch(() => {}); });
createRoot(document.getElementById('root')).render(<App />);
if (!DEMO && import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
