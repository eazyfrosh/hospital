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
  getMultiFactorResolver,
  TotpMultiFactorGenerator,
  MultiFactorError,
  multiFactor,
  signOut,
  User,
} from "firebase/auth";
export async function authenticate(
  mode: string,
  { email, password, name }: { email: string; password: string; name: string },
): Promise<{
  enrollment?: string;
  token?: string;
  factor?: (code: string) => Promise<string>;
}> {
  const app =
    getApps()[0] ||
    initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    });
  const auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  if (mode === "Reset password") {
    await sendPasswordResetEmail(auth, email);
    return {};
  }
  if (mode === "Register") {
    const c = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(c.user, { displayName: name });
    await sendEmailVerification(c.user);
    await signOut(auth);
    return {};
  }
  async function finish(user: User) {
    const token = await user.getIdToken();
    await signOut(auth);
    return token;
  }
  try {
    if (mode === "Set up authenticator") {
      const u = (await signInWithEmailAndPassword(auth, email, password)).user;
      if (!u.emailVerified) {
        await signOut(auth);
        throw Error("Verify email before enrollment");
      }
      const m = multiFactor(u),
        secret = await TotpMultiFactorGenerator.generateSecret(
          await m.getSession(),
        );
      return {
        enrollment: secret.secretKey,
        factor: async (code: string) => {
          await m.enroll(
            TotpMultiFactorGenerator.assertionForEnrollment(secret, code),
            "Authenticator",
          );
          await signOut(auth);
          return "";
        },
      };
    }
    return {
      token: await finish(
        (await signInWithEmailAndPassword(auth, email, password)).user,
      ),
    };
  } catch (e) {
    if ((e as MultiFactorError).code !== "auth/multi-factor-auth-required")
      throw e;
    const resolver = getMultiFactorResolver(auth, e as MultiFactorError);
    const hint = resolver.hints.find((h) => h.factorId === "totp");
    if (!hint) throw e;
    return {
      factor: async (code) =>
        finish(
          (
            await resolver.resolveSignIn(
              TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code),
            )
          ).user,
        ),
    };
  }
}
