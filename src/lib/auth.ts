import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        if (!user) return null;

        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          ownerId: user.ownerId ?? null,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role;
        token.ownerId = (user as { ownerId?: string | null }).ownerId ?? null;
      } else if (typeof token.id === "string") {
        // Keep role and ownerId fresh when an Owner accepts a join request or assigns a user.
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, ownerId: true, name: true },
        });
        if (dbUser) {
          token.role = dbUser.role;
          token.ownerId = dbUser.ownerId ?? null;
          token.name = dbUser.name;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const sUser = session.user as { id?: unknown; role?: unknown; ownerId?: unknown };
        sUser.id = token.id;
        sUser.role = token.role;
        sUser.ownerId = token.ownerId ?? null;
      }
      return session;
    },
  },
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
};
