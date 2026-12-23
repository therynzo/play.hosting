<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use Pterodactyl\Actions\Users\CreateUser;
use Pterodactyl\Contracts\Users\CompletesLogins;
use Pterodactyl\Models\User;
use Pterodactyl\Services\Extensions\ExtensionRepository;

Route::post('/register', function (Request $request, CreateUser $users, ExtensionRepository $extensions, CompletesLogins $logins) {
    $open = $extensions->settings('play-hosting-extras')->get('registration', true);
    abort_unless(filter_var($open, FILTER_VALIDATE_BOOLEAN), 403, 'Sign-up is closed.');

    $data = $request->validate([
        'username' => ['required', 'string', 'max:191'],
        'email' => ['required', 'string', 'max:191'],
        'password' => ['required', 'confirmed', ...CreateUser::passwordRules()],
    ]);

    // Only these fields are passed on, so a visitor can never make an administrator.
    // CreateUser checks that the username and e-mail are valid and unused.
    $email = strtolower($data['email']);
    try {
        $users->create([
            'username' => $data['username'],
            'email' => $email,
            'password' => $data['password'],
            'name_first' => $data['username'],
            'name_last' => 'User',
            'root_admin' => false,
        ]);
    } catch (ValidationException $exception) {
        throw $exception;
    } catch (Throwable $exception) {
        // The account is saved before the welcome e-mail is sent. A broken mail or
        // queue setup must not tell the visitor that sign-up failed.
        if (! User::query()->where('email', $email)->where('username', $data['username'])->exists()) {
            throw $exception;
        }
        report($exception);
    }

    // Sign the new user in, the same way the login form does.
    $logins->complete(User::query()->where('email', $email)->firstOrFail());

    return response()->json(['created' => true], 201);
})->middleware(['guest', 'throttle:5,10']);
