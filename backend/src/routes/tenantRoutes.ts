import { Router, type RequestHandler } from "express";
import multer from "multer";
import type { TenantController } from "../controllers/tenantController.js";
import { badRequest } from "../errors/appError.js";
import { requireRole } from "../middlewares/authMiddleware.js";

const jsonUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB JSON max
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype !== "application/json" &&
      file.mimetype !== "text/json" &&
      !file.originalname.toLowerCase().endsWith(".json")
    ) {
      cb(badRequest("Only .json files are supported for bulk tenant import"));
      return;
    }
    cb(null, true);
  },
});

const maybeParseJsonFileUpload: RequestHandler = (req, res, next) => {
  if (req.is("multipart/form-data")) {
    jsonUpload.single("file")(req, res, next);
    return;
  }
  next();
};

export interface TenantRouterDeps {
  tenantController: TenantController;
  authenticate: RequestHandler;
  requirePermission: (code: string) => RequestHandler;
}

/**
 * Express router factory for `/api/v1/tenants` endpoints.
 */
export const createTenantRouter = (deps: TenantRouterDeps): Router => {
  const router = Router();

  router.use(deps.authenticate, requireRole("OWNER", "SUPER_ADMIN"));

  router.get(
    "/",
    deps.requirePermission("tenancy.read"),
    deps.tenantController.listTenants
  );
  router.post(
    "/",
    deps.requirePermission("tenancy.create"),
    deps.tenantController.createTenant
  );
  router.get(
    "/bulk-import/sample",
    deps.requirePermission("tenancy.read"),
    deps.tenantController.downloadBulkImportSample
  );
  router.post(
    "/bulk-import",
    deps.requirePermission("tenancy.create"),
    maybeParseJsonFileUpload,
    deps.tenantController.bulkImportTenants
  );
  router.get(
    "/:id",
    deps.requirePermission("tenancy.read"),
    deps.tenantController.getTenant
  );
  router.patch(
    "/:id",
    deps.requirePermission("tenancy.update"),
    deps.tenantController.updateTenant
  );
  router.put(
    "/:id/login",
    deps.requirePermission("tenancy.update"),
    deps.tenantController.updateTenantLogin
  );
  router.post(
    "/:id/archive",
    deps.requirePermission("tenancy.update"),
    deps.tenantController.archiveTenant
  );

  return router;
};
