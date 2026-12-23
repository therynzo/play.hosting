import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { http, httpErrorToHuman } from '@pterodactyl/sdk';
import { field, gold } from './server';

const FIELDS = [
    ['username', 'Username', 'text', 'username'],
    ['email', 'Email', 'email', 'email'],
    ['password', 'Password', 'password', 'new-password'],
    ['password_confirmation', 'Confirm Password', 'password', 'new-password'],
] as const;

/** A "Create an account" link under the login form, opening the sign-up card over the page. */
export default function Register() {
    const [open, setOpen] = useState(false);
    // The same logo and name the login page shows, including one uploaded in the theme settings.
    const logo = document.querySelector<HTMLImageElement>('.ph-auth img')?.src;
    const name = document.querySelector('.ph-auth img + span')?.textContent || 'play.hosting';
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setBusy(true);
        setError('');
        try {
            await http.post('/extensions/play-hosting-extras/register', Object.fromEntries(new FormData(event.currentTarget)));
            try { sessionStorage.setItem('ph-welcome', '1'); } catch { /* the message is optional */ }
            window.location.assign('/');
            return;
        } catch (e) {
            setError(httpErrorToHuman(e));
        }
        setBusy(false);
    };

    return (
        <>
            <p className='phe:mt-4 phe:text-center phe:text-sm phe:text-muted-foreground'>
                New user?{' '}
                <button type='button' className='phe:cursor-pointer phe:text-primary' onClick={() => setOpen(true)}>Create an account</button>
            </p>
            {/* Outside the login form: a form may not sit inside another. */}
            {open && createPortal(
                <div className='phe:fixed phe:inset-0 phe:z-[60] phe:flex phe:overflow-y-auto phe:bg-background phe:p-4'>
                    <div role='dialog' aria-modal='true' aria-label='Create an account' className='phe:m-auto phe:w-full phe:max-w-sm'>
                        <p className='phe:mb-6 phe:flex phe:items-center phe:justify-center phe:gap-2 phe:text-lg phe:font-bold'>
                            {logo && <img src={logo} alt='' className='phe:size-8' />}
                            {name}
                        </p>
                        <form onSubmit={submit} className='phe:flex phe:flex-col phe:gap-4 phe:rounded-xl phe:border phe:border-border phe:bg-card phe:p-6'>
                            <div>
                                <h2 className='phe:text-lg phe:font-semibold'>Create an account</h2>
                                <p className='phe:text-sm phe:text-muted-foreground'>Enter your account details below to create your account</p>
                            </div>
                            {FIELDS.map(([name, label, type, complete]) => (
                                <label key={name} className='phe:text-sm phe:font-medium'>
                                    {label}
                                    <input name={name} type={type} autoComplete={complete} required className={`${field} phe:mt-1 phe:w-full`} />
                                </label>
                            ))}
                            {error && <p role='alert' className='phe:text-sm phe:text-destructive'>{error}</p>}
                            <button type='submit' className={gold} disabled={busy}>{busy ? 'Creating…' : 'Create Account'}</button>
                            <p className='phe:text-sm phe:text-muted-foreground'>
                                Already have an account?{' '}
                                <button type='button' className='phe:cursor-pointer phe:text-primary' onClick={() => setOpen(false)}>Log in</button>
                            </p>
                        </form>
                    </div>
                </div>,
                document.body,
            )}
        </>
    );
}
