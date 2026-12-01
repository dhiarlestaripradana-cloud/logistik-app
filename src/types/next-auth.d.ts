import { DefaultSession } from "next-auth";

export type AppRole = "SUPER_ADMIN" | "ADMIN" | "OPERASIONAL" | "DRIVER" | "SALES";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
      nama: string;
    } & DefaultSession["user"];
  }
  interface User {
    role?: AppRole;
    nama?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: AppRole;
    nama?: string;
  }
}
