import Browser from './Browser';

export default function Plugins() {
    return <Browser title='Plugins' type='plugin' directory='/plugins' loaders={['paper', 'purpur', 'spigot', 'bukkit']} />;
}
