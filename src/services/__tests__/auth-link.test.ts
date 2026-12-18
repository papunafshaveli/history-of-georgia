import { linkOrSignIn } from "@/src/services/auth-link";

const mockedLink = jest.fn();
const mockedSignIn = jest.fn();

jest.mock("firebase/auth", () => ({
  linkWithCredential: (...args: unknown[]) => mockedLink(...args),
  signInWithCredential: (...args: unknown[]) => mockedSignIn(...args),
}));

const auth = { name: "auth" } as never;
const anonymous = { uid: "anon" } as never;
const original = { id: "original" } as never;
const replacement = { id: "replacement" } as never;
const alreadyInUse = Object.assign(new Error("in use"), {
  code: "auth/credential-already-in-use",
});

beforeEach(() => {
  mockedLink.mockReset();
  mockedSignIn.mockReset();
});

describe("linkOrSignIn", () => {
  it("links the provider to the current guest", async () => {
    mockedLink.mockResolvedValue({ user: { uid: "anon" } });
    const result = await linkOrSignIn(auth, anonymous, original);
    expect(result.wasFirstLink).toBe(true);
    expect(mockedSignIn).not.toHaveBeenCalled();
  });

  it("signs straight in when there is no current user", async () => {
    mockedSignIn.mockResolvedValue({ user: { uid: "old" } });
    const result = await linkOrSignIn(auth, null, original);
    expect(result.wasFirstLink).toBe(false);
    expect(mockedSignIn).toHaveBeenCalledWith(auth, original);
  });

  // Apple rejects a credential once it has been used, so a returning player must sign in with
  // the replacement Firebase puts in the error.
  it("signs into the existing account with the replacement credential", async () => {
    mockedLink.mockRejectedValue(alreadyInUse);
    mockedSignIn.mockResolvedValue({ user: { uid: "old" } });
    const result = await linkOrSignIn(auth, anonymous, original, () => replacement);
    expect(result.wasFirstLink).toBe(false);
    expect(mockedSignIn).toHaveBeenCalledWith(auth, replacement);
  });

  it("falls back to the original credential when the error carries none", async () => {
    mockedLink.mockRejectedValue(alreadyInUse);
    mockedSignIn.mockResolvedValue({ user: { uid: "old" } });
    await linkOrSignIn(auth, anonymous, original, () => null);
    expect(mockedSignIn).toHaveBeenCalledWith(auth, original);
  });

  it("rethrows any other link error without signing in", async () => {
    const other = Object.assign(new Error("network"), { code: "auth/network-request-failed" });
    mockedLink.mockRejectedValue(other);
    await expect(linkOrSignIn(auth, anonymous, original, () => replacement)).rejects.toBe(other);
    expect(mockedSignIn).not.toHaveBeenCalled();
  });
});
