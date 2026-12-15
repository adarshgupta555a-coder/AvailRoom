import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { createSwaggerSpec } from "../config/swagger.js";

export interface DocsRouterDeps {
  port?: number | undefined;
  serverUrl?: string | undefined;
}

/**
 * Express router factory serving Swagger UI (`/api/docs`) and OpenAPI JSON (`/api/docs/openapi.json`).
 */
export const createDocsRouter = (deps: DocsRouterDeps = {}): Router => {
  const router = Router();
  const spec = createSwaggerSpec({
    port: deps.port,
    serverUrl: deps.serverUrl,
  });

  router.get("/openapi.json", (_req, res) => {
    res.status(200).json(spec);
  });

  router.use("/", swaggerUi.serve);
  router.get(
    "/",
    swaggerUi.setup(spec, {
      explorer: true,
      customSiteTitle: "Avail Rent API Docs",
    })
  );

  return router;
};
