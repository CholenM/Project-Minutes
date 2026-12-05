import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    authError?: string;
  }
}

interface ExtendedToken {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  authError?: string;
  [key: string]: unknown;
}

async function refreshGoogleAccessToken(token: ExtendedToken): Promise<ExtendedToken> {
  if (!token.refreshToken || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return { ...token, authError: "RefreshAccessTokenError" };
  }

  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        grant_type: "refresh_token",
        refresh_token: token.refreshToken,
      }),
    });

    const refreshed = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
      refresh_token?: string;
    };

    if (!response.ok || !refreshed.access_token) {
      throw new Error("Failed to refresh Google access token");
    }

    return {
      ...token,
      accessToken: refreshed.access_token,
      expiresAt: Math.floor(Date.now() / 1000) + (refreshed.expires_in ?? 3600),
      refreshToken: refreshed.refresh_token ?? token.refreshToken,
      authError: undefined,
    };
  } catch {
    return { ...token, authError: "RefreshAccessTokenError" };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET || "dev-only-insecure-secret-change-me",
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID || "not-configured",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "not-configured",
      authorization: {
        params: {
          scope:
            "openid email profile https://www.googleapis.com/auth/drive.file",
          access_type: "offline",
          prompt: "consent",
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      const ext = token as ExtendedToken;

      if (account) {
        return {
          ...ext,
          accessToken: account.access_token,
          refreshToken: account.refresh_token ?? ext.refreshToken,
          expiresAt: account.expires_at ?? Math.floor(Date.now() / 1000) + 3600,
          authError: undefined,
        };
      }

      if (ext.expiresAt && Date.now() / 1000 < ext.expiresAt - 60) {
        return ext;
      }

      if (ext.refreshToken) {
        return refreshGoogleAccessToken(ext);
      }

      return ext;
    },
    async session({ session, token }) {
      const ext = token as ExtendedToken;
      session.accessToken = ext.accessToken;
      session.authError = ext.authError;
      return session;
    },
  },
});
