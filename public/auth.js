
window.addEventListener('load', async () => {
    const loading = document.getElementById('auth-loading');
    const signedOut = document.getElementById('signed-out');
    const signedIn = document.getElementById('signed-in');

    try {
        // Initialize Clerk
        await Clerk.load({
            ui: {
                ClerkUI: window.__internal_ClerkUICtor
            }
        });

        loading.hidden = true;

        // Check if the user is logged in
        if (Clerk.isSignedIn) {
            signedIn.hidden = false;

            const user = Clerk.user;

            document.getElementById('welcome-message')
                .textContent = `Welcome, ${user.firstName || 'User'}!`;

            // Displays profile and sign-out controls
            Clerk.mountUserButton(
                document.getElementById('user-button')
            );


            // Synchronize the authenticated user with MongoDB
            try {
                const token = await Clerk.session.getToken();

                const response = await fetch('/api/users/sync', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });

                if (!response.ok) {
                    throw new Error(`User sync failed: ${response.status}`);
                }

                const data = await response.json();

                console.log('MongoDB user:', data.user);

            } catch (error) {
                console.error('Failed to sync user:', error);
            }
        } else {
            signedOut.hidden = false;

            // Displays login and sign-up interface
            Clerk.mountSignIn(
                document.getElementById('sign-in')
            );
        }

    } catch (error) {
        console.error('Clerk initialization error:', error);
        loading.textContent = 'Authentication failed to load.';
    }
});
