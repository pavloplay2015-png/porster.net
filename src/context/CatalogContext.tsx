import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase.ts';
import {
  CommunityCategory,
  CommunityPost,
  GameGenre,
  GameRecord,
  GameReview,
  GameVisibility,
  UserPublicProfile,
} from '../types/porster.ts';
import { useAuth } from './AuthContext.tsx';

export interface PublishGameInput {
  id?: string;
  title: string;
  shortDescription?: string;
  description?: string;
  genre: GameGenre;
  tags: string[];
  developerName: string;
  coverUrl: string;
  logoUrl?: string;
  trailerUrl?: string;
  iconCode: string;
  bundleId: string;
  entryUrl: string;
  archiveKey?: string;
  fileCount: number;
  totalBytes: number;
  version: string;
  priceCents: number;
  visibility: GameVisibility;
}

interface CatalogContextValue {
  games: GameRecord[];
  allVisibleGamesIncludingPrivate: GameRecord[];
  developers: UserPublicProfile[];
  communityPosts: CommunityPost[];
  loadingGames: boolean;
  publishGame: (input: PublishGameInput) => Promise<GameRecord>;
  updatePublishedGame: (gameId: string, updates: Partial<PublishGameInput>) => Promise<void>;
  deletePublishedGame: (gameId: string) => Promise<void>;
  incrementGamePlayCount: (game: GameRecord) => Promise<void>;
  subscribeGameReviews: (gameId: string, cb: (reviews: GameReview[]) => void) => () => void;
  submitReview: (game: GameRecord, rating: number, comment: string) => Promise<void>;
  createCommunityPost: (input: {
    category: CommunityCategory;
    title: string;
    body: string;
    gameId?: string;
  }) => Promise<void>;
  likeCommunityPost: (post: CommunityPost) => Promise<void>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

function makeSlug(title: string, idSuffix: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72);
  return `${base || 'html5-game'}-${idSuffix}`;
}

function mapDocToGame(data: Record<string, any>): GameRecord {
  return {
    id: data.id,
    title: data.title,
    slug: data.slug,
    shortDescription: data.shortDescription || '',
    description: data.description || '',
    genre: data.genre,
    tags: Array.isArray(data.tags) ? data.tags : [],
    developerUid: data.developerUid,
    developerName: data.developerName,
    coverUrl: data.coverUrl,
    logoUrl: data.logoUrl,
    trailerUrl: data.trailerUrl,
    iconCode: data.iconCode,
    bundleId: data.bundleId,
    entryUrl: data.entryUrl,
    archiveKey: data.archiveKey,
    fileCount: Number(data.fileCount || 1),
    totalBytes: Number(data.totalBytes || 1024),
    version: data.version || '1.0.0',
    priceCents: Number(data.priceCents || 0),
    visibility: data.visibility === 'private' ? 'private' : 'public',
    scanStatus: data.scanStatus || 'accepted',
    ratingAvg: Number(data.ratingAvg || 0),
    ratingCount: Number(data.ratingCount || 0),
    playCount: Number(data.playCount || 0),
    featured: Boolean(data.featured),
    trending: Boolean(data.trending),
    createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
    updatedAtMs: data.updatedAt?.toMillis?.() || Date.now(),
  };
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady, publicProfile, createWelcomeNotification } = useAuth();
  const [builtInGames, setBuiltInGames] = useState<GameRecord[]>([]);
  const [publicGames, setPublicGames] = useState<GameRecord[]>([]);
  const [myPrivateGames, setMyPrivateGames] = useState<GameRecord[]>([]);
  const [firestoreUsers, setFirestoreUsers] = useState<UserPublicProfile[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [loadingGames, setLoadingGames] = useState(true);

  useEffect(() => {
    fetch('/api/catalog/built-in')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.games)) {
          const now = Date.now();
          setBuiltInGames(
            data.games.map((g: GameRecord, idx: number) => ({
              ...g,
              visibility: 'public',
              scanStatus: 'accepted',
              createdAtMs: now - (idx + 1) * 86400000,
              updatedAtMs: now - idx * 3600000,
              isBuiltIn: true,
            }))
          );
        }
      })
      .catch((err) => console.error('Failed to fetch built-in catalog:', err));
  }, []);

  // Public games query (always allowed by Firestore Pillar 8 rule)
  useEffect(() => {
    const publicGamesQuery = query(collection(db, 'games'), where('visibility', '==', 'public'));
    const unsubPublicGames = onSnapshot(
      publicGamesQuery,
      (snap) => {
        setPublicGames(snap.docs.map((d) => mapDocToGame(d.data())));
        setLoadingGames(false);
      },
      (err) => {
        setLoadingGames(false);
        handleFirestoreError(err, OperationType.LIST, 'games');
      }
    );

    const usersRef = collection(db, 'users_public');
    const unsubUsers = onSnapshot(
      usersRef,
      (snap) => {
        const profiles: UserPublicProfile[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: data.uid,
            displayName: data.displayName,
            handle: data.handle,
            bio: data.bio || '',
            isDeveloper: Boolean(data.isDeveloper),
            studioName: data.studioName || '',
            followersCount: Number(data.followersCount || 0),
            publishedCount: Number(data.publishedCount || 0),
          };
        });
        setFirestoreUsers(profiles);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users_public')
    );

    const postsQuery = query(collection(db, 'community_posts'), orderBy('createdAt', 'desc'));
    const unsubPosts = onSnapshot(
      postsQuery,
      (snap) => {
        const posts: CommunityPost[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: data.id,
            authorUid: data.authorUid,
            authorName: data.authorName,
            category: data.category,
            title: data.title,
            body: data.body,
            gameId: data.gameId,
            likesCount: Number(data.likesCount || 0),
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        setCommunityPosts(posts);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'community_posts')
    );

    return () => {
      unsubPublicGames();
      unsubUsers();
      unsubPosts();
    };
  }, []);

  // Developer's own games (including private ones) when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setMyPrivateGames([]);
      return;
    }
    const myGamesQuery = query(collection(db, 'games'), where('developerUid', '==', user.uid));
    const unsub = onSnapshot(
      myGamesQuery,
      (snap) => {
        setMyPrivateGames(snap.docs.map((d) => mapDocToGame(d.data())));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'games')
    );
    return () => unsub();
  }, [authReady, user]);

  // Public storefront games (only visibility === 'public')
  const games = useMemo(() => {
    const byId = new Map<string, GameRecord>();
    for (const g of builtInGames) byId.set(g.id, g);
    for (const g of publicGames) byId.set(g.id, g);
    return Array.from(byId.values())
      .filter((g) => g.visibility === 'public')
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [builtInGames, publicGames]);

  // All games accessible to the signed-in user (public + own private games)
  const allVisibleGamesIncludingPrivate = useMemo(() => {
    const byId = new Map<string, GameRecord>();
    for (const g of games) byId.set(g.id, g);
    for (const g of myPrivateGames) byId.set(g.id, g);
    return Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [games, myPrivateGames]);

  const developers = useMemo(() => {
    const devMap = new Map<string, UserPublicProfile>();
    for (const g of games) {
      const existing = devMap.get(g.developerUid);
      if (existing) {
        existing.publishedCount += 1;
      } else {
        devMap.set(g.developerUid, {
          uid: g.developerUid,
          displayName: g.developerName,
          handle: g.developerName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          bio: 'Independent HTML5 game studio publishing on Porster.',
          isDeveloper: true,
          studioName: g.developerName,
          followersCount: g.isBuiltIn ? 420 : 12,
          publishedCount: 1,
        });
      }
    }
    for (const u of firestoreUsers) {
      if (u.isDeveloper || u.publishedCount > 0) {
        const current = devMap.get(u.uid);
        devMap.set(u.uid, {
          ...u,
          publishedCount: Math.max(u.publishedCount, current?.publishedCount || 0),
        });
      }
    }
    return Array.from(devMap.values()).sort((a, b) => b.publishedCount - a.publishedCount);
  }, [games, firestoreUsers]);

  const publishGame = async (input: PublishGameInput): Promise<GameRecord> => {
    if (!user) throw new Error('Sign in required to publish games.');
    const suffix = Math.random().toString(36).slice(2, 7);
    const id = input.id || `g-${Date.now()}-${suffix}`;
    const slug = makeSlug(input.title, suffix);
    const cleanTags = input.tags
      .map((t) => t.trim().toLowerCase().slice(0, 32))
      .filter(Boolean)
      .slice(0, 8);

    const payload = {
      id,
      title: input.title.trim().slice(0, 80),
      slug,
      shortDescription: (input.shortDescription || '').trim().slice(0, 220),
      description: (input.description || '').trim().slice(0, 4000),
      genre: input.genre,
      tags: cleanTags,
      developerUid: user.uid,
      developerName: input.developerName.trim().slice(0, 80),
      coverUrl: input.coverUrl.trim().slice(0, 500),
      ...(input.logoUrl ? { logoUrl: input.logoUrl.trim().slice(0, 500) } : {}),
      ...(input.trailerUrl ? { trailerUrl: input.trailerUrl.trim().slice(0, 500) } : {}),
      iconCode: input.iconCode.trim().toUpperCase().slice(0, 16) || 'GM',
      bundleId: input.bundleId,
      entryUrl: input.entryUrl,
      ...(input.archiveKey ? { archiveKey: input.archiveKey } : {}),
      fileCount: Math.max(1, input.fileCount),
      totalBytes: Math.max(1, input.totalBytes),
      version: input.version.trim().slice(0, 24) || '1.0.0',
      priceCents: Math.max(0, Math.round(input.priceCents)),
      visibility: input.visibility,
      scanStatus: 'accepted' as const,
      ratingAvg: 0,
      ratingCount: 0,
      playCount: 0,
      featured: false,
      trending: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'games', id), payload);
      if (publicProfile) {
        await updateDoc(doc(db, 'users_public', user.uid), {
          isDeveloper: true,
          studioName: input.developerName.trim().slice(0, 80),
          publishedCount: publicProfile.publishedCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
      await createWelcomeNotification(
        input.visibility === 'public' ? 'Game Published Online' : 'Private Game Saved',
        input.visibility === 'public'
          ? `"${payload.title}" passed security checks and is now live for everyone on Porster.`
          : `"${payload.title}" was published privately for your account.`,
        `/game/${slug}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `games/${id}`);
    }

    return {
      ...payload,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  };

  const updatePublishedGame = async (gameId: string, updates: Partial<PublishGameInput>) => {
    if (!user) throw new Error('Sign in required.');
    const ref = doc(db, 'games', gameId);
    const cleanPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) cleanPayload.title = updates.title.trim().slice(0, 80);
    if (updates.shortDescription !== undefined) cleanPayload.shortDescription = updates.shortDescription.trim().slice(0, 220);
    if (updates.description !== undefined) cleanPayload.description = updates.description.trim().slice(0, 4000);
    if (updates.genre !== undefined) cleanPayload.genre = updates.genre;
    if (updates.tags !== undefined) {
      cleanPayload.tags = updates.tags.map((t) => t.trim().toLowerCase().slice(0, 32)).filter(Boolean).slice(0, 8);
    }
    if (updates.coverUrl !== undefined) cleanPayload.coverUrl = updates.coverUrl.trim().slice(0, 500);
    if (updates.logoUrl !== undefined) cleanPayload.logoUrl = updates.logoUrl.trim().slice(0, 500);
    if (updates.trailerUrl !== undefined) cleanPayload.trailerUrl = updates.trailerUrl.trim().slice(0, 500);
    if (updates.iconCode !== undefined) cleanPayload.iconCode = updates.iconCode.trim().toUpperCase().slice(0, 16);
    if (updates.bundleId !== undefined) cleanPayload.bundleId = updates.bundleId;
    if (updates.entryUrl !== undefined) cleanPayload.entryUrl = updates.entryUrl;
    if (updates.archiveKey !== undefined) cleanPayload.archiveKey = updates.archiveKey;
    if (updates.fileCount !== undefined) cleanPayload.fileCount = Math.max(1, updates.fileCount);
    if (updates.totalBytes !== undefined) cleanPayload.totalBytes = Math.max(1, updates.totalBytes);
    if (updates.version !== undefined) cleanPayload.version = updates.version.trim().slice(0, 24);
    if (updates.priceCents !== undefined) cleanPayload.priceCents = Math.max(0, Math.round(updates.priceCents));
    if (updates.visibility !== undefined) cleanPayload.visibility = updates.visibility;

    try {
      await updateDoc(ref, cleanPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `games/${gameId}`);
    }
  };

  const deletePublishedGame = async (gameId: string) => {
    if (!user) throw new Error('Sign in required.');
    try {
      await deleteDoc(doc(db, 'games', gameId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `games/${gameId}`);
    }
  };

  const incrementGamePlayCount = async (game: GameRecord) => {
    if (!user) return;
    const isInFirestore = allVisibleGamesIncludingPrivate.some((g) => g.id === game.id && !g.isBuiltIn);
    if (!isInFirestore) return;
    try {
      await updateDoc(doc(db, 'games', game.id), {
        playCount: game.playCount + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.warn('Could not update play count:', error);
    }
  };

  const subscribeGameReviews = (gameId: string, cb: (reviews: GameReview[]) => void) => {
    const q = query(collection(db, 'games', gameId, 'reviews'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        const list: GameReview[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: data.id,
            gameId: data.gameId,
            authorUid: data.authorUid,
            authorName: data.authorName,
            rating: Number(data.rating || 5),
            comment: data.comment,
            createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
          };
        });
        cb(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `games/${gameId}/reviews`)
    );
  };

  const submitReview = async (game: GameRecord, rating: number, comment: string) => {
    if (!user) throw new Error('Sign in required.');
    const reviewId = `rev-${user.uid}`;
    const safeRating = Math.min(5, Math.max(1, Math.round(rating)));
    const authorName = (publicProfile?.displayName || user.displayName || 'Player').slice(0, 64);

    try {
      await setDoc(doc(db, 'games', game.id, 'reviews', reviewId), {
        id: reviewId,
        gameId: game.id,
        authorUid: user.uid,
        authorName,
        rating: safeRating,
        comment: comment.trim().slice(0, 1200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const isInFirestore = allVisibleGamesIncludingPrivate.some((g) => g.id === game.id && !g.isBuiltIn);
      if (isInFirestore) {
        const nextCount = game.ratingCount + 1;
        const nextAvg = Number(((game.ratingAvg * game.ratingCount + safeRating) / nextCount).toFixed(2));
        await updateDoc(doc(db, 'games', game.id), {
          ratingAvg: nextAvg,
          ratingCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `games/${game.id}/reviews/${reviewId}`);
    }
  };

  const createCommunityPost = async (input: {
    category: CommunityCategory;
    title: string;
    body: string;
    gameId?: string;
  }) => {
    if (!user) throw new Error('Sign in required.');
    const id = `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const authorName = (publicProfile?.displayName || user.displayName || 'Player').slice(0, 64);
    try {
      await setDoc(doc(db, 'community_posts', id), {
        id,
        authorUid: user.uid,
        authorName,
        category: input.category,
        title: input.title.trim().slice(0, 120),
        body: input.body.trim().slice(0, 2500),
        ...(input.gameId ? { gameId: input.gameId } : {}),
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `community_posts/${id}`);
    }
  };

  const likeCommunityPost = async (post: CommunityPost) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'community_posts', post.id), {
        likesCount: post.likesCount + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `community_posts/${post.id}`);
    }
  };

  return (
    <CatalogContext.Provider
      value={{
        games,
        allVisibleGamesIncludingPrivate,
        developers,
        communityPosts,
        loadingGames,
        publishGame,
        updatePublishedGame,
        deletePublishedGame,
        incrementGamePlayCount,
        subscribeGameReviews,
        submitReview,
        createCommunityPost,
        likeCommunityPost,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
