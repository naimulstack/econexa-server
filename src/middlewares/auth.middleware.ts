import type { NextFunction, Request, Response } from "express";
import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from "jose";
import { auth } from "../config/auth.js";
import { env } from "../config/env.js";
import AppError from "../errors/AppError.js";
import { UserProfile } from "../modules/users/userProfile.model.js";
import type { UserRole } from "../types/enums.js";

// Cache the JWKS document briefly so every authenticated request does not
// pay for an extra MongoDB roundtrip (verified once per minute instead).
const JWKS_CACHE_TTL_MS = 60_000;
let jwksCache: { data: JSONWebKeySet; fetchedAt: number } | null = null;

const getJwksData = async (): Promise<JSONWebKeySet> => {
  if (jwksCache && Date.now() - jwksCache.fetchedAt < JWKS_CACHE_TTL_MS) {
    return jwksCache.data;
  }

  const data = (await auth.api.getJwks()) as JSONWebKeySet;
  jwksCache = { data, fetchedAt: Date.now() };
  return data;
};

export const verifyJWT = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AppError(401, "Unauthorized: Missing or invalid bearer token");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, "Unauthorized: Empty bearer token");
    }

    const jwksData = await getJwksData();
    const jwks = createLocalJWKSet(jwksData);

    const { payload } = await jwtVerify(token, jwks, {
      issuer: env.BETTER_AUTH_URL,
      audience: env.BETTER_AUTH_URL,
    });

    const authUserId = payload.sub;
    if (!authUserId) {
      throw new AppError(401, "Unauthorized: Invalid token subject");
    }

    const profile = await UserProfile.findOne({ authUserId });
    if (!profile) {
      throw new AppError(401, "Unauthorized: User profile not found");
    }

    if (!profile.isActive) {
      throw new AppError(403, "Forbidden: Account is deactivated");
    }

    req.user = {
      authUserId,
      profileId: profile._id.toString(),
      role: profile.role,
      email: profile.email,
      name: profile.name,
    };

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError(401, "Unauthorized: Invalid or expired token"));
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "Unauthorized: Authentication required"));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          `Forbidden: Access restricted to ${allowedRoles.join(", ")}`,
        ),
      );
      return;
    }

    next();
  };
};
