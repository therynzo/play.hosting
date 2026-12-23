import Browser from './Browser';

export default function Marketplace() {
    return <Browser title='Datapacks' type='datapack' directory='/world/datapacks' loaders={['datapack']} />;
}
