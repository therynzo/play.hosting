import Browser from './Browser';

/** Browse only: a modpack needs its own installer, not a single file download. */
export default function Modpacks() {
    return <Browser title='Modpacks' type='modpack' />;
}
