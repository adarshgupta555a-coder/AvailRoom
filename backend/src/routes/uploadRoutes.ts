import { Router, type RequestHandler } from "express";
import multer from "multer";
import type { UploadController } from "../controllers/uploadController.js";
import { badRequest } from "../errors/appError.js";
import { requireRole } from "../middlewares/authMiddleware.js";

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(badRequest("Unsupported file type. Allowed: JPEG, PNG, WEBP, PDF"));
      return;
    }
    cb(null, true);
  },
});

export interface UploadRouterDeps {
  uploadController: UploadController;
  authenticate: RequestHandler;
}

/**
 * Express router factory for `/api/v1/uploads` endpoints.
 */
export const createUploadRouter = (deps: UploadRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.post(
    "/",
    uploadMiddleware.single("file"),
    deps.uploadController.uploadFile
  );

  return router;
};
