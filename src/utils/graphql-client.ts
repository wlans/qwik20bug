import { GraphQLClient } from 'graphql-request';
import { auth } from '~/firebase/firebase-config';

// Use environment variable for endpoint
const endpoint = 'http://localhost:4001/graphql';
export const getAuthenticatedClient = async (): Promise<GraphQLClient> => {
    const user = auth.currentUser;

    if (!user) {
        return new GraphQLClient(endpoint);
    }
    const token = await user.getIdToken();
    const headers = {
        Authorization: `Bearer ${token}`,
    };
    console.log('Current user in getAuthenticatedClient:', user);
    return new GraphQLClient(endpoint, { headers });
};
