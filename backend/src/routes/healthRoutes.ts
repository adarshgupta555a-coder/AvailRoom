import { Router } from "express";

/**
 * Express router factory for `/api/health`.
 */
export const createHealthRouter = (): Router => {
  const router = Router();

  router.get("/", (_req, res) => {
    res.status(200).json({
      success: true,
      message: "Backend is running successfully",
      timestamp: new Date().toISOString(),
    });
  });

  return router;
};
