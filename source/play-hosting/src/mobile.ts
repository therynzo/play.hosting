import { useSyncExternalStore } from 'react';

// Also catches a phone that asks for the "desktop site": the page is wide, but the screen is not.
const narrow = window.matchMedia('(max-width: 1023px)');
const isPhone = () =>
    narrow.matches || ((window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0) && Math.min(window.screen.width, window.screen.height) < 600);

/** Stylesheets (the theme's and the extension's) follow this one attribute. */
const apply = () => document.documentElement.toggleAttribute('data-ph-mobile', isPhone());
apply();

export function useMobile() {
    return useSyncExternalStore((changed) => {
        const listen = () => { apply(); changed(); };
        window.addEventListener('resize', listen);
        return () => window.removeEventListener('resize', listen);
    }, isPhone);
}
