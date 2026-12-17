import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import type { ContributorRecord, UserRole } from '../types/game';
import { auth, googleProvider, OWNER_EMAIL } from '../lib/firebase';
import { claimContributorJoin, subscribeContributorByEmail } from '../lib/contributorsService';
import {
  DEFAULT_OWNER_DISPLAY_NAME,
  normalizeEmail,
  resolveUserRole,
  sanitizePublicDisplayName,
} from '../utils/contributorHelpers';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  checkingRole: boolean;
  role: UserRole;
  isOwner: boolean;
  isContributor: boolean;
  canContribute: boolean;
  contributorProfile: ContributorRecord | null;
  authorDisplayName: string;
  authError: string | null;
  authNotice: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthMessages: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [contributorProfile, setContributorProfile] = useState<ContributorRecord | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubContributor: (() => void) | null = null;
    let joinedClaimedForUid = '';

    const cleanupContributorSub = () => {
      if (unsubContributor) {
        unsubContributor();
        unsubContributor = null;
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      cleanupContributorSub();
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setContributorProfile(null);
        setCheckingRole(false);
        setAuthNotice(null);
        joinedClaimedForUid = '';
        return;
      }

      const email = normalizeEmail(firebaseUser.email);
      if (!firebaseUser.emailVerified) {
        setContributorProfile(null);
        setCheckingRole(false);
        setAuthNotice(
          'Your Google account email must be verified before adding or editing reviews.'
        );
        return;
      }

      if (email === OWNER_EMAIL) {
        setContributorProfile(null);
        setCheckingRole(false);
        setAuthNotice(null);
        return;
      }

      // Live-subscribe to Firestore /contributors/{email} so invites/restores/revocations sync immediately
      setCheckingRole(true);
      unsubContributor = subscribeContributorByEmail(
        email,
        (record) => {
          if (!active) return;
          setContributorProfile(record);
          setCheckingRole(false);

          if (record && record.status === 'active') {
            setAuthNotice(null);
            // Force-refresh ID token once active contributor profile resolves so Firestore Rules
            // always receive a fresh verified token claim on immediate writes.
            void firebaseUser.getIdToken(true).catch(() => {});
            if (!record.uid && joinedClaimedForUid !== firebaseUser.uid) {
              joinedClaimedForUid = firebaseUser.uid;
              void claimContributorJoin(email, firebaseUser.uid);
            }
          } else if (record && record.status === 'revoked') {
            setAuthNotice(
              'Your contributor access is currently paused by the archive owner. You can still browse all reviews in read-only mode.'
            );
          } else {
            setAuthNotice(
              'Signed in as a read-only visitor. Ask the archive owner to add your Google email as an invited contributor to post reviews.'
            );
          }
        },
        () => {
          if (!active) return;
          setContributorProfile(null);
          setCheckingRole(false);
          setAuthNotice(
            'Signed in as a read-only visitor. Unable to verify contributor permissions right now.'
          );
        }
      );
    });

    return () => {
      active = false;
      cleanupContributorSub();
      unsubscribe();
    };
  }, []);

  const role: UserRole = useMemo(
    () =>
      resolveUserRole({
        email: user?.email,
        emailVerified: Boolean(user?.emailVerified),
        ownerEmail: OWNER_EMAIL,
        contributorStatus: contributorProfile?.status ?? null,
      }),
    [user?.email, user?.emailVerified, contributorProfile?.status]
  );

  const isOwner = role === 'owner';
  const isContributor = role === 'contributor';
  const canContribute = isOwner || isContributor;

  const authorDisplayName = useMemo(() => {
    if (isOwner) {
      return sanitizePublicDisplayName(user?.displayName, DEFAULT_OWNER_DISPLAY_NAME);
    }
    if (isContributor) {
      return sanitizePublicDisplayName(
        contributorProfile?.displayName || user?.displayName,
        'Contributor'
      );
    }
    return '';
  }, [isOwner, isContributor, user?.displayName, contributorProfile?.displayName]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (!result.user.emailVerified) {
        setAuthError('Your Google account email must be verified before editing is allowed.');
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Sign-in popup was blocked by your browser. Please allow popups and try again.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        const currentHost =
          typeof window !== 'undefined' && window.location?.hostname
            ? window.location.hostname
            : 'this domain';
        setAuthError(
          `Domain "${currentHost}" is not yet authorised in Firebase Authentication (project: aesthetic-rookery-66t0w). Open Firebase Console → Authentication → Settings → Authorised domains and add "${currentHost}".`
        );
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Google sign-in failed. Please try again.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    setAuthNotice(null);
    setCheckingRole(false);
    setContributorProfile(null);
    setUser(null);
    await signOut(auth);
  }, []);

  const clearAuthMessages = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      checkingRole,
      role,
      isOwner,
      isContributor,
      canContribute,
      contributorProfile,
      authorDisplayName,
      authError,
      authNotice,
      signingIn,
      signInWithGoogle,
      signOutUser,
      clearAuthMessages,
    }),
    [
      user,
      authReady,
      checkingRole,
      role,
      isOwner,
      isContributor,
      canContribute,
      contributorProfile,
      authorDisplayName,
      authError,
      authNotice,
      signingIn,
      signInWithGoogle,
      signOutUser,
      clearAuthMessages,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
