import { useUser } from '@clerk/react';

export const ADMIN_EMAIL = 'gabriel.giraldelli.gg@gmail.com';

export type UserRole = 'admin' | 'reader';

export interface AdminStatus {
  isAdmin: boolean;
  role: UserRole;
  isLoaded: boolean;
  isSignedIn: boolean;
  userEmail: string | null;
}

/**
 * Verifica se o usuário autenticado no Clerk possui o e-mail de administrador verificado.
 * Todos os demais usuários (autenticados ou visitantes) possuem apenas permissão de leitura ('reader').
 */
export function useIsAdmin(): AdminStatus {
  const { isLoaded, isSignedIn, user } = useUser();

  if (!isLoaded || !isSignedIn || !user) {
    return {
      isAdmin: false,
      role: 'reader',
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      userEmail: null,
    };
  }

  const primaryEmail = user.primaryEmailAddress?.emailAddress?.toLowerCase() ?? null;
  const isVerifiedAdmin = user.emailAddresses.some(
    (addr) =>
      addr.emailAddress.toLowerCase() === ADMIN_EMAIL &&
      addr.verification?.status === 'verified'
  );

  return {
    isAdmin: isVerifiedAdmin,
    role: isVerifiedAdmin ? 'admin' : 'reader',
    isLoaded,
    isSignedIn: true,
    userEmail: primaryEmail,
  };
}
