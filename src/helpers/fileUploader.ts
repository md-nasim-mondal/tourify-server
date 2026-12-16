import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import envVars from "../config/env";
import ApiError from "../app/errors/ApiError";
import httpStatus from "http-status";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(
        new ApiError(
          httpStatus.BAD_REQUEST,
          "Only JPEG, PNG, and WebP images are allowed"
        ) as unknown as Error
      );
      return;
    }
    cb(null, true);
  },
});

const configureCloudinary = () => {
  cloudinary.config({
    cloud_name: envVars.cloudinary.CLOUDINARY_CLOUD_NAME,
    api_key: envVars.cloudinary.CLOUDINARY_API_KEY,
    api_secret: envVars.cloudinary.CLOUDINARY_API_SECRET,
  });
};

async function uploadBufferToCloudinary(
  content: Buffer,
  filename: string,
  resourceType: "raw" | "image" = "raw",
  format?: string
) {
  configureCloudinary();
  const safeName = filename.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
  return await new Promise<any>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: resourceType,
        public_id: `${safeName}-${Date.now()}`,
        ...(format ? { format } : {}),
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(content);
  });
}

async function uploadToCloudinary(file: Express.Multer.File) {
  return uploadBufferToCloudinary(
    file.buffer,
    file.originalname || "upload",
    "image"
  );
}

export const fileUploader = {
  upload,
  uploadToCloudinary,
  uploadBufferToCloudinary,
};
