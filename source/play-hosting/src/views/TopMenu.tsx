import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Menu } from 'lucide-react';

// No class names on purpose: a stylesheet or content blocker cannot pick this bar out and hide it.
const bar: CSSProperties = {
    position: 'fixed', top: 0, left: 0, right: 0, zIndex: 38, display: 'flex', alignItems: 'center', gap: 12,
    height: 'calc(60px + env(safe-area-inset-top, 0px))', padding: 'env(safe-area-inset-top, 0px) 12px 0',
    background: 'var(--sidebar, #0d0d0d)', borderBottom: '1px solid var(--sidebar-border, #232323)',
    color: 'var(--foreground, #e4e4e4)',
};
const button: CSSProperties = {
    display: 'flex', alignItems: 'center', justifyContent: 'center', width: 42, height: 42, flex: 'none',
    border: '1px solid var(--border, #2c2c2c)', borderRadius: 10, background: 'var(--card, #1c1c1c)', color: 'inherit',
};

export default function TopMenu({ logo, name, onOpen }: { logo: string; name: string; onOpen: () => void }) {
    return createPortal(
        <nav aria-label='Top menu' style={bar}>
            <button type='button' aria-label='Open menu' style={button} onClick={onOpen}>
                <Menu size={22} aria-hidden />
            </button>
            <img src={logo} alt='' style={{ height: 30, width: 'auto' }} />
            <strong style={{ fontSize: 19 }}>{name}</strong>
        </nav>,
        document.body,
    );
}
