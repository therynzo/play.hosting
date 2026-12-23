import './styles.css';
import Register from './Register';
import { definePterodactylExtension } from '@pterodactyl/sdk';

export default definePterodactylExtension({
    setup({ screens, slots }) {
        slots.register('auth.login.form.after', Register);
        screens.register('home', () => import('./screens/Home'));
        screens.register('software', () => import('./screens/Software'));
        screens.register('modpacks', () => import('./screens/Modpacks'));
        screens.register('plugins', () => import('./screens/Plugins'));
        screens.register('marketplace', () => import('./screens/Marketplace'));
        screens.register('players', () => import('./screens/Players'));
    },
});
