import {
  linkWithCredential,
  signInWithCredential,
  type Auth,
  type AuthCredential,
  type User,
  type UserCredential,
} from "firebase/auth";
import type { FirebaseError } from "firebase/app";

export type LinkOrSignInResult = {
  signedIn: UserCredential;
  // True when the provider was attached to the current guest, so the guest's progress carries over.
  wasFirstLink: boolean;
};

const isCredentialInUse = (err: unknown): boolean =>
  typeof err === "object" &&
  err !== null &&
  (err as { code?: unknown }).code === "auth/credential-already-in-use";

// Links the provider to the current guest; when it already belongs to another account, signs into that account.
// Apple rejects a credential once it has been used, so the retry takes the replacement Firebase puts in the error.
export const linkOrSignIn = async (
  auth: Auth,
  current: User | null,
  credential: AuthCredential,
  replacementFrom?: (err: FirebaseError) => AuthCredential | null,
): Promise<LinkOrSignInResult> => {
  if (!current) {
    return { signedIn: await signInWithCredential(auth, credential), wasFirstLink: false };
  }
  try {
    return { signedIn: await linkWithCredential(current, credential), wasFirstLink: true };
  } catch (err) {
    if (!isCredentialInUse(err)) throw err;
    const retry = replacementFrom?.(err as FirebaseError) ?? credential;
    return { signedIn: await signInWithCredential(auth, retry), wasFirstLink: false };
  }
};
