<?php

namespace PlayHostingExtras;

use Pterodactyl\Extensions\ExtensionProvider;
use Pterodactyl\Services\Extensions\ExtensionSettingDefinition;
use Pterodactyl\Services\Extensions\ExtensionSettingsDefinition;

/**
 * Server pages use the panel's client API. The one route of its own is public sign-up.
 */
class PlayHostingExtrasProvider extends ExtensionProvider
{
    public function boot(): void
    {
        $this->registerSettings(new ExtensionSettingsDefinition($this->settings(), [
            ExtensionSettingDefinition::make('registration', 'registration', true, ['boolean'])
                ->label('Allow visitors to create accounts')
                ->field('toggle'),
        ]));
        $this->registerWebRoutes(__DIR__.'/../routes/web.php');
    }
}
