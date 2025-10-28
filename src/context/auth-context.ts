import {
    createContextId,
    useContext,
    useContextProvider,
    useStore,
    useVisibleTask$,
} from '@builder.io/qwik';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../firebase/firebase-config';
import { getAuthenticatedClient } from '../utils/graphql-client';

export interface AuthStore {
    user: {
        uid: string;
        displayName: string | null;
        email: string | null;
        // Other serializable properties
    } | null;
    isAuthenticated: boolean;
}

// Create the Auth Context
export const AuthContext = createContextId<AuthStore>('auth');

// Logout user function
export const logoutUser = async () => {
    try {
        await signOut(auth); // Sign out the user from Firebase
        console.log('User logged out');
    } catch (error) {
        console.error('Error logging out:', error);
    }
};

// Auth provider function
export const useAuthProvider = () => {
    const store = useStore<AuthStore>({
        user: null,
        isAuthenticated: false,
    });

    useContextProvider(AuthContext, store);

    useVisibleTask$(() => {
        console.log('Setting up auth state listener');
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            console.log('Auth state changed:', firebaseUser);
            if (firebaseUser) {
                store.user = {
                    uid: firebaseUser.uid,
                    displayName: firebaseUser.displayName,
                    email: firebaseUser.email,
                };
                store.isAuthenticated = true;


                try {
                    // Only call getAuthenticatedClient when logging in
                    const client = await getAuthenticatedClient();
                    const query = `query { currentUser { id email phone } }`;
                    const data = await client.request(query);
                    if (!data?.currentUser) {
                        const mutation = `mutation CreateUser($input: UserEmailInput!) { createUser(input: $input) { id email } }`;
                        const newUser = { email: firebaseUser.email };
                        if (newUser.email && newUser.email.trim() !== '') {
                            await client.request(mutation, { input: newUser });
                            console.log('User created');
                        } else {
                            console.warn('No valid email to create user.');
                        }
                    }
                } catch (err) {
                    console.error('User fetch/create error:', err);
                }
            } else {
                store.user = null;
                store.isAuthenticated = false;
            }
        });
        return () => unsubscribe();
    });
};

// Hook to access the Auth Context
export const useAuthContext = () => useContext(AuthContext);
