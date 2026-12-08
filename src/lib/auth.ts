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
          include: {
            technicianOwners: { select: { ownerId: true } },
          },
        });
        if (!user) return null;

        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) return null;

        const techOwnerIds = Array.from(
          new Set([
            ...user.technicianOwners.map((t) => t.ownerId),
            ...(user.role === "TECHNICIAN" && user.ownerId ? [user.ownerId] : []),
          ]),
        );

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          ownerId: user.ownerId ?? null,
          technicianOwnerIds: techOwnerIds,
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
        token.technicianOwnerIds =
          (user as { technicianOwnerIds?: string[] }).technicianOwnerIds ?? [];
      } else if (typeof token.id === "string") {
        // Keep role, ownerId, and technicianOwnerIds fresh when Owners add/accept/unlink users.
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: {
            role: true,
            ownerId: true,
            name: true,
            technicianOwners: { select: { ownerId: true } },
          },
        });
        if (dbUser) {
          token.role = dbUser.role;
          token.ownerId = dbUser.ownerId ?? null;
          token.name = dbUser.name;
          token.technicianOwnerIds = Array.from(
            new Set([
              ...dbUser.technicianOwners.map((t) => t.ownerId),
              ...(dbUser.role === "TECHNICIAN" && dbUser.ownerId ? [dbUser.ownerId] : []),
            ]),
          );
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const sUser = session.user as {
          id?: unknown;
          role?: unknown;
          ownerId?: unknown;
          technicianOwnerIds?: unknown;
        };
        sUser.id = token.id;
        sUser.role = token.role;
        sUser.ownerId = token.ownerId ?? null;
        sUser.technicianOwnerIds = Array.isArray(token.technicianOwnerIds)
          ? token.technicianOwnerIds
          : [];
      }
      return session;
    },
  },
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
};
