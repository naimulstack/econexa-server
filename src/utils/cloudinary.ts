import {
  cloudinary,
  isCloudinaryConfigured,
} from "../config/cloudinary.js";
import AppError from "../errors/AppError.js";

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
}

export const uploadImageBufferToCloudinary = (
  buffer: Buffer,
  folder: string,
): Promise<CloudinaryUploadResult> => {
  if (!isCloudinaryConfigured) {
    throw new AppError(500, "Cloudinary is not configured on the server");
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
      },
      (error, result) => {
        if (error || !result) {
          console.error("Cloudinary upload failed:", error);
          reject(new AppError(502, "Failed to upload image to Cloudinary"));
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      },
    );

    uploadStream.end(buffer);
  });
};

export const deleteCloudinaryImage = async (publicId: string): Promise<void> => {
  if (!isCloudinaryConfigured) return;

  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
    });
  } catch (error) {
    // Deleting the old image is best-effort; it must not fail the request.
    console.error("Failed to delete Cloudinary image:", error);
  }
};

export const extractCloudinaryPublicId = (
  url: string,
  folder: string,
): string | null => {
  if (!url.includes("res.cloudinary.com")) return null;

  const marker = `/${folder}/`;
  const markerIndex = url.indexOf(marker);
  if (markerIndex === -1) return null;

  const pathAfterDomain = url.slice(markerIndex + 1).split("?")[0];
  return pathAfterDomain.replace(/\.[a-z0-9]+$/i, "");
};
