"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  User,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendEmailVerification,
} from "firebase/auth";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase";
import {
  isConversationUnread,
  subscribeToUserConversations,
} from "@/lib/chat";
import { subscribeToNotifications } from "@/lib/notifications";

export const ALLOWED_EMAIL_DOMAIN = "@agu.edu.tr";

export function isAllowedAguEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(ALLOWED_EMAIL_DOMAIN);
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  favorites: string[];
  hasUnreadMessages: boolean;
  hasUnreadNotifications: boolean;
  toggleFavorite: (listingId: string | number) => Promise<boolean>;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [hasUnreadMessages, setHasUnreadMessages] = useState<boolean>(false);
  const [hasUnreadNotifications, setHasUnreadNotifications] =
    useState<boolean>(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setFavorites([]);
        setHasUnreadMessages(false);
        setHasUnreadNotifications(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) {
      return;
    }

    const userDocRef = doc(db, "users", user.uid);
    const unsubscribe = onSnapshot(userDocRef, (snapshot) => {
      const data = snapshot.data();
      if (data && Array.isArray(data.favourites)) {
        setFavorites(
          data.favourites
            .filter(
              (id): id is string | number =>
                typeof id === "string" || typeof id === "number"
            )
            .map((id) => String(id))
        );
      } else {
        setFavorites([]);
      }
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) {
      return;
    }

    const unsubscribe = subscribeToNotifications(user.uid, (items) => {
      setHasUnreadNotifications(items.some((item) => !item.read));
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) {
      return;
    }

    const unsubscribe = subscribeToUserConversations(user.uid, (convs) => {
      setHasUnreadMessages(
        convs.some((conv) => isConversationUnread(conv, user.uid))
      );
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user) {
      return;
    }

    const unsubscribe = subscribeToNotifications(user.uid, (items) => {
      setHasUnreadNotifications(items.some((item) => !item.read));
    });

    return () => unsubscribe();
  }, [user]);

  async function toggleFavorite(listingId: string | number): Promise<boolean> {
    if (!user) {
      return false;
    }

    const normalizedId = String(listingId);
    const nextFavorites = favorites.includes(normalizedId)
      ? favorites.filter((id) => id !== normalizedId)
      : [...favorites, normalizedId];

    setFavorites(nextFavorites);

    if (db) {
      await setDoc(
        doc(db, "users", user.uid),
        { favourites: nextFavorites },
        { merge: true }
      );
    }

    return true;
  }

  async function signUp(email: string, password: string): Promise<void> {
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!isAllowedAguEmail(normalizedEmail)) {
      throw new Error(
        `Only ${ALLOWED_EMAIL_DOMAIN} email addresses are allowed to sign up.`
      );
    }

    const credential = await createUserWithEmailAndPassword(
      auth,
      normalizedEmail,
      password
    );
    await sendEmailVerification(credential.user);
  }

  async function signIn(email: string, password: string): Promise<void> {
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        "Firebase is not configured. Add your NEXT_PUBLIC_FIREBASE_* variables to .env.local."
      );
    }

    await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  }

  async function signOut(): Promise<void> {
    if (!isFirebaseConfigured || !auth) {
      return;
    }
    await firebaseSignOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured: isFirebaseConfigured,
        favorites,
        hasUnreadMessages,
        hasUnreadNotifications,
        toggleFavorite,
        signUp,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
