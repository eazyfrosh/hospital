import { getApps, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  setPersistence,
  inMemoryPersistence,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
} from "firebase/auth";
export async function authenticate(
  mode: string,
  { email, password, name }: { email: string; password: string; name: string },
): Promise<{
  token?: string;
}> {
  const app =
    getApps()[0] ||
    initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    });
  const auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  if (mode === "Reset password") {
    await sendPasswordResetEmail(auth, email);
    return {};
  }
  try {
    if (mode === "Register") {
      const c = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(c.user, { displayName: name });
      await sendEmailVerification(c.user);
      return {};
    }
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    return { token: await user.getIdToken() };
  } finally {
    await signOut(auth);
  }
}
