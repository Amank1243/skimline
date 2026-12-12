// Handles Clerk login, then tells script.js who the user is.
// When done it fires a 'skimline:auth' event with:
//   { signedIn: true/false, user: MongoDB user or null }
// and sets window.getAuthToken() for API calls that need a login.

window.getAuthToken = async () => null;

const announceAuth = (signedIn, user) => {
    window.dispatchEvent(new CustomEvent('skimline:auth', {
        detail: { signedIn, user }
    }));
};

window.addEventListener('load', async () => {
    const signInButton = document.getElementById('sign-in-button');
    const userButton = document.getElementById('user-button');

    try {
        // Initialize Clerk
        await Clerk.load({
            ui: {
                ClerkUI: window.__internal_ClerkUICtor
            },
            // After sign-out finishes, Clerk loads this page again (signed out)
            afterSignOutUrl: '/'
        });

        // Reload the page after signing in, so everything refreshes.
        // (Sign-out is NOT handled here: reloading in the middle of signing out
        // cancels it, so Clerk's afterSignOutUrl above handles that instead.)
        if (!Clerk.isSignedIn) {
            Clerk.addListener(({ user }) => {
                if (user) {
                    window.location.reload();
                }
            });
        }

        if (!Clerk.isSignedIn) {
            signInButton.hidden = false;
            signInButton.addEventListener('click', () => Clerk.openSignIn());

            announceAuth(false, null);
            return;
        }

        // Displays profile and sign-out controls
        userButton.hidden = false;
        Clerk.mountUserButton(userButton);

        window.getAuthToken = () => Clerk.session.getToken();

        // Synchronize the authenticated user with MongoDB
        const response = await fetch('/api/users/sync', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${await window.getAuthToken()}`
            }
        });

        if (!response.ok) {
            throw new Error(`User sync failed: ${response.status}`);
        }

        const data = await response.json();

        announceAuth(true, data.user);

    } catch (error) {
        console.error('Authentication error:', error);

        // The rest of the site still works for viewing, just not for posting
        announceAuth(false, null);
    }
});
