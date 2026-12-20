import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import AppError from "../errors/AppError.js";

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        file.mimetype as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
      )
    ) {
      cb(new AppError(400, "Only JPG, JPEG, PNG and WEBP images are allowed"));
      return;
    }

    cb(null, true);
  },
});

export const uploadSingleImage = (fieldName: string) => {
  const handler = upload.single(fieldName);

  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, (error: unknown) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof AppError) {
        next(error);
        return;
      }

      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          next(new AppError(413, "Image size must not exceed 5MB"));
          return;
        }

        next(new AppError(400, error.message));
        return;
      }

      next(new AppError(400, "Invalid file upload"));
    });
  };
};
