import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import dbConnect from "@/lib/db/connection";
import User from "@/models/User";
import { logAuthEvent, logError, logSecurityEvent } from "@/lib/utils/logger";
import { getUserAuthState, invalidateUserAuthState } from "@/lib/auth/userAuthState";
import { consumeVerified } from "@/lib/auth/mfa/challenge";
import { readChallengeCookieFromHeader } from "@/lib/auth/mfa/cookies";

/**
 * Admin sessions are short (1 day, absolute) and only ever issued after a
 * verified second factor. See docs/AUTH_2FA.md.
 */
export const SESSION_MAX_AGE_SEC = 24 * 60 * 60;

const useSecureCookies = (process.env.NEXTAUTH_URL ?? "").startsWith("https://");

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      // No password here on purpose: the password and the second factor are
      // checked by /api/auth/mfa/*. This provider only redeems a *verified*
      // challenge (HttpOnly cookie) for a session, exactly once.
      credentials: {},
      async authorize(_credentials, req) {
        const headers = (req?.headers ?? {}) as Record<string, string | undefined>;
        const cookieHeader = headers.cookie;
        const userAgent = headers["user-agent"] ?? null;

        try {
          let challenge = await consumeVerified(
            readChallengeCookieFromHeader(cookieHeader, "login"),
            ["login"],
            userAgent
          );
          if (!challenge) {
            challenge = await consumeVerified(
              readChallengeCookieFromHeader(cookieHeader, "reissue"),
              ["reissue"],
              userAgent
            );
          }
          if (!challenge) {
            logSecurityEvent("session_issue_rejected", "medium", { reason: "no_verified_challenge" });
            return null;
          }

          await dbConnect();
          const user = await User.findById(challenge.userId);
          if (!user || !user.isActive || user.role !== "admin" || !user.twoFactor?.enabled) {
            logSecurityEvent("session_issue_rejected", "high", {
              reason: "user_state",
              userId: String(challenge.userId),
            });
            return null;
          }

          if (challenge.purpose === "login") await user.updateLastLogin();
          invalidateUserAuthState(String(user._id));

          logAuthEvent("login_success", user._id.toString(), user.email, {
            via: challenge.purpose,
            method: user.twoFactor.method,
          });

          return {
            id: user._id.toString(),
            email: user.email,
            name: user.name,
            role: user.role,
            isActive: user.isActive,
            sessionVersion: user.sessionVersion ?? 0,
            mfa: true,
          };
        } catch (error) {
          logError(error, { operation: "authorize" });
          return null;
        }
      },
    }),
  ],

  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SEC,
    updateAge: 60 * 60,
  },

  jwt: {
    maxAge: SESSION_MAX_AGE_SEC,
  },

  // HttpOnly, SameSite=Lax, Path=/ are NextAuth defaults; Secure + the
  // `__Secure-` prefix are tied to an https NEXTAUTH_URL explicitly.
  useSecureCookies,

  callbacks: {
    async jwt({ token, user }) {
      // Initial sign in: `user` comes straight from authorize() (fresh DB read).
      if (user) {
        token.role = user.role;
        token.isActive = user.isActive;
        token.sv = user.sessionVersion ?? 0;
        token.mfa = user.mfa === true;
        token.authTime = Math.floor(Date.now() / 1000);
        return token;
      }

      // Absolute lifetime: rolling refreshes can't extend a session past
      // SESSION_MAX_AGE_SEC from the moment the second factor was verified.
      const authTime = typeof token.authTime === "number" ? token.authTime : 0;
      if (!token.mfa || Date.now() / 1000 - authTime > SESSION_MAX_AGE_SEC) {
        logSecurityEvent("session_revoked", "low", {
          userId: token.sub,
          reason: token.mfa ? "absolute_timeout" : "no_mfa",
        });
        throw new Error("Session revoked: expired");
      }

      // Every later session check: re-read role/isActive from the database so
      // deactivation, demotion or a password change takes effect within
      // AUTH_STATE_TTL_MS instead of when the 30-day token expires. Claims in
      // the token are never trusted on their own. (Client-driven
      // `trigger === "update"` changes are deliberately ignored.)
      let state;
      try {
        state = token.sub ? await getUserAuthState(token.sub) : null;
      } catch (error) {
        // DB unreachable: fail closed for this request (no admin access) but
        // keep the cookie so the admin isn't logged out by a transient outage.
        logError(error, { context: "jwt_auth_state_refresh", userId: token.sub });
        return { ...token, isActive: false };
      }

      const issuedAtMs = typeof token.iat === "number" ? token.iat * 1000 : 0;
      const revokedReason = !state
        ? "user_not_found"
        : !state.isActive
          ? "account_inactive"
          : state.passwordChangedAt && new Date(state.passwordChangedAt).getTime() > issuedAtMs
            ? "password_changed"
            : (state.sessionVersion ?? 0) !== token.sv
              ? "security_change"
              : null;

      if (revokedReason) {
        logSecurityEvent("session_revoked", "medium", { userId: token.sub, reason: revokedReason });
        // Throwing makes NextAuth treat the session as invalid and clear the
        // session cookie, i.e. the user is signed out.
        throw new Error(`Session revoked: ${revokedReason}`);
      }

      token.role = state!.role;
      token.isActive = state!.isActive;
      if (state!.name) token.name = state!.name;
      if (state!.email) token.email = state!.email;
      return token;
    },

    async session({ session, token }) {
      if (token) {
        session.user.id = token.sub!;
        session.user.role = token.role as string;
        session.user.isActive = token.isActive as boolean;
        session.user.mfa = token.mfa === true;
      }
      return session;
    },

    async redirect({ url, baseUrl }) {
      // Allows relative callback URLs
      if (url.startsWith("/")) return `${baseUrl}${url}`;

      // Allows callback URLs on the same origin
      if (new URL(url).origin === baseUrl) return url;

      return baseUrl;
    },
  },

  pages: {
    signIn: "/admin/login",
    error: "/admin/error",
  },

  events: {
    async signIn({ user, account, profile, isNewUser }) {
      logAuthEvent("login_success", user.id, user.email || undefined, {
        provider: account?.provider,
        isNewUser,
        role: (user as any).role,
      });
    },

    async signOut({ token }) {
      logAuthEvent("logout", token?.sub, token?.email as string);
    },

    async createUser({ user }) {
      logAuthEvent("login_success", user.id, user.email || undefined, {
        newUser: true,
        provider: "credentials",
      });
    },
  },

  debug: process.env.NODE_ENV === "development",

  secret: process.env.NEXTAUTH_SECRET,
};

// Type augmentation for NextAuth
declare module "next-auth" {
  interface User {
    role: string;
    isActive: boolean;
    sessionVersion?: number;
    mfa?: boolean;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: string;
      isActive: boolean;
      mfa: boolean;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: string;
    isActive: boolean;
    /** User.sessionVersion at issue time; mismatch ⇒ revoked. */
    sv?: number;
    /** Second factor verified when this session was issued. */
    mfa?: boolean;
    /** Unix seconds when the session was first issued (absolute timeout). */
    authTime?: number;
  }
}
