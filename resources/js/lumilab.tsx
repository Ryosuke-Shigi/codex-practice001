import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import Top from './Pages/LumiLab/Top';
import '../css/lumilab/top.css';

createInertiaApp({
    resolve(name) {
        if (name === 'LumiLab/Top') return Top;
        throw new Error(`Unknown page: ${name}`);
    },
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />);
    },
});
