import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { ApiError } from "../utils/apiResponse.js";

const UPLOAD_TIMEOUT_MS = 15000;

if (env.CLOUDINARY_ENABLED) {
  if (env.CLOUDINARY_MODE === "keys" && env.CLOUDINARY_CONFIG) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CONFIG.cloud_name,
      api_key: env.CLOUDINARY_CONFIG.api_key,
      api_secret: env.CLOUDINARY_CONFIG.api_secret,
      secure: true,
    });
  } else if (env.CLOUDINARY_MODE === "url") {
    // Let Cloudinary SDK read process.env.CLOUDINARY_URL directly without overwriting with undefined keys
    cloudinary.config(true);
    cloudinary.config({ secure: true });
  }
}

export const uploadAvatarBuffer = (fileBuffer) => {
  if (!env.CLOUDINARY_ENABLED) {
    throw new ApiError(
      503,
      "Avatar upload is disabled because Cloudinary is not configured.",
      "CLOUDINARY_DISABLED"
    );
  }

  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
    throw new ApiError(400, "Uploaded image file is empty.", "EMPTY_FILE");
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      console.error("[Cloudinary] Upload timed out after 15000ms.");
      reject(
        new ApiError(
          504,
          "Image upload timed out. Please try again with a smaller image.",
          "CLOUDINARY_TIMEOUT"
        )
      );
    }, UPLOAD_TIMEOUT_MS);

    const finishError = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      const errDetails = {
        name: err?.name || "CloudinaryError",
        http_code: err?.http_code || null,
        message: err?.error?.message || err?.message || "Unknown Cloudinary upload error",
      };
      console.error("[Cloudinary] Avatar upload failed:", JSON.stringify(errDetails));

      const clientMessage =
        errDetails.http_code === 403
          ? "Image upload failed: Cloudinary rejected the request due to missing upload (create) permissions on the configured API key."
          : "Failed to upload profile image to Cloudinary. Please try again.";

      reject(new ApiError(502, clientMessage, "CLOUDINARY_ERROR"));
    };

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "bloodconnect/avatars",
        resource_type: "image",
        timeout: UPLOAD_TIMEOUT_MS,
        transformation: [
          { width: 400, height: 400, crop: "fill", gravity: "face" },
          { quality: "auto", fetch_format: "auto" },
        ],
      },
      (error, result) => {
        if (error) {
          return finishError(error);
        }
        if (!result?.secure_url || !result?.public_id) {
          return finishError(new Error("Cloudinary returned an incomplete upload response."));
        }
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    uploadStream.on("error", finishError);
    uploadStream.end(fileBuffer);
  });
};

export const deleteAvatar = async (publicId) => {
  if (!env.CLOUDINARY_ENABLED || !publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image", timeout: 10000 });
  } catch (err) {
    console.error(
      "[Cloudinary] Failed to delete old avatar:",
      JSON.stringify({
        name: err?.name || "CloudinaryError",
        http_code: err?.http_code || null,
        message: err?.message || "Delete error",
      })
    );
  }
};
