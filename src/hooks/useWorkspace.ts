import { useUserProfile } from './useUserProfile';

/**
 * Hook to get the active workspace ID.
 * Abstracts the logic of finding the correct workspace ID from the user profile.
 */
export function useWorkspace() {
    const { profile, loading } = useUserProfile();

    return {
        workspaceId: profile?.activeWorkspaceId || profile?.defaultWorkspaceId || null,
        isLoading: loading || !profile,
        profile
    };
}
