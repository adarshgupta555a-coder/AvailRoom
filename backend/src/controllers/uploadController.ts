import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RequestHandler } from "express";
import { badRequest, unauthorized } from "../errors/appError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export interface UploadControllerDeps {
  cloudinaryCloudName?: string | undefined;
  cloudinaryApiKey?: string | undefined;
  cloudinaryApiSecret?: string | undefined;
  publicBaseUrl?: string | undefined;
  uploadDir?: string | undefined;
}

export interface UploadController {
  uploadFile: RequestHandler;
}

const uploadToCloudinary = async (
  file: Express.Multer.File,
  config: {
    cloudName: string;
    apiKey: string;
    apiSecret: string;
    folder: string;
  }
): Promise<string> => {
  const timestamp = Math.floor(Date.now() / 1000);
  const signaturePayload = `folder=${config.folder}&timestamp=${timestamp}${config.apiSecret}`;
  const signature = createHash("sha1").update(signaturePayload).digest("hex");

  const form = new FormData();
  const blob = new Blob([new Uint8Array(file.buffer)], {
    type: file.mimetype,
  });
  form.append("file", blob, file.originalname || "upload");
  form.append("api_key", config.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", config.folder);
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/auto/upload`;
  const response = await fetch(endpoint, { method: "POST", body: form });
  if (!response.ok) {
    const errText = await response.text().catch(() => "Upload failed");
    throw badRequest(`Media upload failed: ${errText}`);
  }
  const data = (await response.json()) as { secure_url?: string; url?: string };
  if (!data.secure_url && !data.url) {
    throw badRequest("Media upload failed: URL missing in provider response");
  }
  return data.secure_url ?? data.url!;
};

/**
 * HTTP controller for multipart image/media uploads (`POST /api/v1/uploads`).
 */
export const createUploadController = (
  deps: UploadControllerDeps = {}
): UploadController => {
  const rootUploadDir =
    deps.uploadDir ?? path.resolve(process.cwd(), "uploads");

  return {
    uploadFile: asyncHandler(async (req, res) => {
      if (!req.user) {
        throw unauthorized();
      }
      const file = req.file;
      if (!file) {
        throw badRequest("File is required in multipart field 'file'");
      }

      const ext = MIME_EXTENSIONS[file.mimetype];
      if (!ext) {
        throw badRequest(
          "Unsupported file type. Allowed: JPEG, PNG, WEBP, PDF"
        );
      }

      const ownerSegment = req.user.ownerId ?? req.user.id;
      if (
        deps.cloudinaryCloudName &&
        deps.cloudinaryApiKey &&
        deps.cloudinaryApiSecret
      ) {
        const url = await uploadToCloudinary(file, {
          cloudName: deps.cloudinaryCloudName,
          apiKey: deps.cloudinaryApiKey,
          apiSecret: deps.cloudinaryApiSecret,
          folder: `availrent/${ownerSegment}`,
        });

        res.status(201).json({
          success: true,
          data: {
            url,
            filename: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            storage: "cloudinary",
          },
        });
        return;
      }

      const filename = `${randomUUID()}.${ext}`;
      const ownerDir = path.join(rootUploadDir, ownerSegment);
      await mkdir(ownerDir, { recursive: true });
      await writeFile(path.join(ownerDir, filename), file.buffer);

      const relativePath = `/uploads/${ownerSegment}/${filename}`;
      const baseUrl =
        deps.publicBaseUrl?.replace(/\/+$/, "") ||
        `${req.protocol}://${req.get("host") ?? "localhost"}`;

      res.status(201).json({
        success: true,
        data: {
          url: `${baseUrl}${relativePath}`,
          path: relativePath,
          filename,
          mimeType: file.mimetype,
          size: file.size,
          storage: "local",
        },
      });
    }),
  };
};
