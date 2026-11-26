import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import i18n, { applyLanguageDirection } from '../i18n/index.ts';
import {
  OperationType,
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
} from '../lib/firebase.ts';
import {
  LibraryEntry,
  PorsterNotification,
  PorsterTheme,
  UserPrivateInfo,
  UserPublicProfile,
} from '../types/porster.ts';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  publicProfile: UserPublicProfile | null;
  privateInfo: UserPrivateInfo | null;
  library: LibraryEntry[];
  notifications: PorsterNotification[];
  theme: PorsterTheme;
  publishLockedUntilMs: number;
  setThemePreference: (nextTheme: PorsterTheme) => Promise<void>;
  setLanguagePreference: (langCode: string) => Promise<void>;
  setPublishLockedUntil: (untilMs: number) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  updateProfileSettings: (input: {
    displayName: string;
    handle: string;
    bio: string;
    isDeveloper: boolean;
    studioName: string;
  }) => Promise<void>;
  saveToLibrary: (gameId: string) => Promise<void>;
  toggleFavorite: (gameId: string) => Promise<void>;
  recordPlaySession: (gameId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  createWelcomeNotification: (title: string, message: string, link?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeHandle(raw: string, uid: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  if (cleaned.length >= 2) return cleaned;
  return `player-${uid.slice(0, 6)}`;
}

function getInitialTheme(): PorsterTheme {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem('porster_theme');
    if (saved === 'black' || saved === 'white' || saved === 'beige' || saved === 'blue') {
      return saved;
    }
  }
  return 'black';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [publicProfile, setPublicProfile] = useState<UserPublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [notifications, setNotifications] = useState<PorsterNotification[]>([]);
  const [theme, setTheme] = useState<PorsterTheme>(getInitialTheme);
  const [publishLockedUntilMs, setPublishLockedUntilMs] = useState<number>(0);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('porster_theme', theme);
  }, [theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setPublicProfile(null);
        setPrivateInfo(null);
        setLibrary([]);
        setNotifications([]);
        setPublishLockedUntilMs(0);
        setAuthReady(true);
        return;
      }

      try {
        const pubRef = doc(db, 'users_public', nextUser.uid);
        const privRef = doc(db, 'users_private', nextUser.uid);
        const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);

        const displayName = (nextUser.displayName || nextUser.email?.split('@')[0] || 'Player').slice(0, 64);
        const handle = sanitizeHandle(nextUser.email?.split('@')[0] || displayName, nextUser.uid);

        if (!pubSnap.exists() && nextUser.emailVerified) {
          await setDoc(pubRef, {
            uid: nextUser.uid,
            displayName,
            handle,
            bio: 'HTML5 player and creator on Porster.',
            isDeveloper: false,
            studioName: '',
            followersCount: 0,
            publishedCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (!privSnap.exists()) {
          await setDoc(privRef, {
            uid: nextUser.uid,
            email: nextUser.email || 'unknown@porster.app',
            emailVerified: nextUser.emailVerified,
            preferredLanguage: i18n.language || 'en_us',
            theme,
            publishLockedUntilMs: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        // Sync backend lock status
        const token = await nextUser.getIdToken();
        const lockResp = await fetch('/api/games/lock-status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (lockResp.ok) {
          const lockJson = await lockResp.json();
          if (lockJson.lockedUntilMs > Date.now()) {
            setPublishLockedUntilMs(lockJson.lockedUntilMs);
          }
        }
      } catch (error) {
        console.error('Failed to sync user profile:', error);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    const pubRef = doc(db, 'users_public', user.uid);
    const unsubPub = onSnapshot(
      pubRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setPublicProfile({
            uid: d.uid,
            displayName: d.displayName,
            handle: d.handle,
            bio: d.bio || '',
            isDeveloper: Boolean(d.isDeveloper),
            studioName: d.studioName || '',
            followersCount: Number(d.followersCount || 0),
            publishedCount: Number(d.publishedCount || 0),
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users_public/${user.uid}`)
    );

    const privRef = doc(db, 'users_private', user.uid);
    const unsubPriv = onSnapshot(
      privRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const dbLock = Number(d.publishLockedUntilMs || 0);
          setPrivateInfo({
            uid: d.uid,
            email: d.email,
            emailVerified: Boolean(d.emailVerified),
            preferredLanguage: d.preferredLanguage || 'en_us',
            theme: d.theme,
            publishLockedUntilMs: dbLock,
          });
          setPublishLockedUntilMs((prev) => Math.max(prev, dbLock));
          if (d.theme && ['black', 'white', 'beige', 'blue'].includes(d.theme)) {
            setTheme(d.theme);
          }
          if (d.preferredLanguage && i18n.language !== d.preferredLanguage) {
            void i18n.changeLanguage(d.preferredLanguage);
            applyLanguageDirection(d.preferredLanguage);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users_private/${user.uid}`)
    );

    const libQuery = query(collection(db, 'libraries'), where('uid', '==', user.uid));
    const unsubLib = onSnapshot(
      libQuery,
      (snap) => {
        const items: LibraryEntry[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: data.id,
            uid: data.uid,
            gameId: data.gameId,
            favorite: Boolean(data.favorite),
            playCount: Number(data.playCount || 0),
            lastPlayedAtMs: data.lastPlayedAt?.toMillis?.() || Date.now(),
          };
        });
        items.sort((a, b) => b.lastPlayedAtMs - a.lastPlayedAtMs);
        setLibrary(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'libraries')
    );

    const notifQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubNotif = onSnapshot(
      notifQuery,
      (snap) => {
        const items: PorsterNotification[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: data.id,
            userId: data.userId,
            title: data.title,
            message: data.message,
            link: data.link,
            read: Boolean(data.read),
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setNotifications(items);
      },
      (err) => {
        console.warn('Notifications listener note:', err.message);
      }
    );

    return () => {
      unsubPub();
      unsubPriv();
      unsubLib();
      unsubNotif();
    };
  }, [authReady, user]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleAuthProvider);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const getIdToken = async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  const updateProfileSettings = async (input: {
    displayName: string;
    handle: string;
    bio: string;
    isDeveloper: boolean;
    studioName: string;
  }) => {
    if (!user) throw new Error('Sign in required.');
    const ref = doc(db, 'users_public', user.uid);
    const cleanHandle = sanitizeHandle(input.handle, user.uid);
    try {
      await updateDoc(ref, {
        displayName: input.displayName.trim().slice(0, 64),
        handle: cleanHandle,
        bio: input.bio.trim().slice(0, 400),
        isDeveloper: input.isDeveloper,
        studioName: input.studioName.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users_public/${user.uid}`);
    }
  };

  const setThemePreference = async (nextTheme: PorsterTheme) => {
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem('porster_theme', nextTheme);
    if (!user) return;
    const ref = doc(db, 'users_private', user.uid);
    try {
      await updateDoc(ref, {
        theme: nextTheme,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users_private/${user.uid}`);
    }
  };

  const setLanguagePreference = async (langCode: string) => {
    await i18n.changeLanguage(langCode);
    applyLanguageDirection(langCode);
    window.localStorage.setItem('porster_lang', langCode);
    if (!user) return;
    const ref = doc(db, 'users_private', user.uid);
    try {
      await updateDoc(ref, {
        preferredLanguage: langCode.slice(0, 16),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users_private/${user.uid}`);
    }
  };

  const setPublishLockedUntil = async (untilMs: number) => {
    setPublishLockedUntilMs(untilMs);
    if (!user) return;
    const ref = doc(db, 'users_private', user.uid);
    try {
      await updateDoc(ref, {
        publishLockedUntilMs: untilMs,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.warn('Could not persist publish lock timestamp:', error);
    }
  };

  const saveToLibrary = async (gameId: string) => {
    if (!user) return;
    const entryId = `${user.uid}_${gameId}`;
    const ref = doc(db, 'libraries', entryId);
    try {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          id: entryId,
          uid: user.uid,
          gameId,
          favorite: false,
          playCount: 0,
          lastPlayedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `libraries/${entryId}`);
    }
  };

  const toggleFavorite = async (gameId: string) => {
    if (!user) return;
    const entryId = `${user.uid}_${gameId}`;
    const ref = doc(db, 'libraries', entryId);
    try {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          id: entryId,
          uid: user.uid,
          gameId,
          favorite: true,
          playCount: 0,
          lastPlayedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          favorite: !Boolean(existing.data().favorite),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `libraries/${entryId}`);
    }
  };

  const recordPlaySession = async (gameId: string) => {
    if (!user) return;
    const entryId = `${user.uid}_${gameId}`;
    const ref = doc(db, 'libraries', entryId);
    try {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          id: entryId,
          uid: user.uid,
          gameId,
          favorite: false,
          playCount: 1,
          lastPlayedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          playCount: Number(existing.data().playCount || 0) + 1,
          lastPlayedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `libraries/${entryId}`);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    if (!user) return;
    const ref = doc(db, 'notifications', notificationId);
    try {
      await updateDoc(ref, { read: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  };

  const createWelcomeNotification = async (title: string, message: string, link?: string) => {
    if (!user) return;
    const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const ref = doc(db, 'notifications', id);
    try {
      await setDoc(ref, {
        id,
        userId: user.uid,
        title: title.slice(0, 120),
        message: message.slice(0, 300),
        ...(link ? { link: link.slice(0, 200) } : {}),
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        publicProfile,
        privateInfo,
        library,
        notifications,
        theme,
        publishLockedUntilMs,
        setThemePreference,
        setLanguagePreference,
        setPublishLockedUntil,
        signInWithGoogle,
        signOut,
        getIdToken,
        updateProfileSettings,
        saveToLibrary,
        toggleFavorite,
        recordPlaySession,
        markNotificationRead,
        createWelcomeNotification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
