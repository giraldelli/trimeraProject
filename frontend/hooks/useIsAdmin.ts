import { useUser } from '@clerk/react';

export const ADMIN_EMAIL = 'gabriel.giraldelli.gg@gmail.com';

export interface AdminStatus {
  isAdmin: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  userEmail: string | null;
}

/**
 * Verifica se o usuário autenticado no Clerk possui o e-mail de administrador autorizado.
 */
export function useIsAdmin(): AdminStatus {
  const { isLoaded, isSignedIn, user } = useUser();

  if (!isLoaded || !isSignedIn || !user) {
    return {
      isAdmin: false,
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      userEmail: null,
    };
  }

  const primaryEmail = user.primaryEmailAddress?.emailAddress?.toLowerCase() ?? null;
  const hasVerifiedAdminEmail = user.emailAddresses.some(
    (addr) =>
      addr.emailAddress.toLowerCase() === ADMIN_EMAIL &&
      addr.verification?.status === 'verified'
  );

  const isAdmin =
    primaryEmail === ADMIN_EMAIL || hasVerifiedAdminEmail;

  return {
    isAdmin,
    isLoaded,
    isSignedIn: true,
    userEmail: primaryEmail,
  };
}
