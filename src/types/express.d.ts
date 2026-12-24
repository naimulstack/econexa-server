import type { UserRole } from "../types/enums.js";

export interface AuthenticatedUser {
  authUserId: string;
  profileId: string;
  role: UserRole;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};