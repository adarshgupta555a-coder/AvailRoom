import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import { createRoomCategoryController } from "../src/controllers/roomCategoryController.js";
import {
  createAuthMiddleware,
  createJwtTokenService,
} from "../src/middlewares/authMiddleware.js";
import { createErrorHandler } from "../src/middlewares/errorHandler.js";
import { createRoomCategoryRepository } from "../src/repositories/roomCategoryRepository.js";
import { createRoomRepository } from "../src/repositories/roomRepository.js";
import { createRoomCategoryRouter } from "../src/routes/roomCategoryRoutes.js";
import { createRoomCategoryService } from "../src/services/roomCategoryService.js";
import { bulkCreateRoomsSchema } from "../src/validators/roomValidator.js";

const SECRET = "test-secret-minimum-sixteen-chars";

describe("Room Categories & Category-Wise Room Pricing", () => {
  it("creates, updates (syncing vacant rooms only), and blocks archiving active-room category", async () => {
    const categories: Array<{
      id: string;
      ownerId: string;
      name: string;
      description: string | null;
      defaultRent: { toFixed(d?: number): string };
      defaultMaxRes: number | null;
      isAc: boolean;
      attachedBathroom: boolean;
      isFurnished: boolean;
      recordState: "ACTIVE" | "ARCHIVED";
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    let seq = 1;
    const updateManyRooms = vi.fn(async () => ({ count: 3 }));
    const mockPrisma = {
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(mockPrisma),
      roomCategory: {
        findMany: vi.fn(async () =>
          categories.map((c) => ({ ...c, _count: { rooms: 2 } }))
        ),
        count: vi.fn(async () => categories.length),
        findFirst: vi.fn(
          async ({
            where,
          }: {
            where: {
              id?: string | { not?: string };
              ownerId?: string;
              name?: { equals: string };
            };
          }) =>
            categories.find((c) => {
              if (where.ownerId && c.ownerId !== where.ownerId) return false;
              if (typeof where.id === "string" && c.id !== where.id) {
                return false;
              }
              if (
                typeof where.id === "object" &&
                where.id.not &&
                c.id === where.id.not
              ) {
                return false;
              }
              if (
                where.name &&
                c.name.toLowerCase() !== where.name.equals.toLowerCase()
              ) {
                return false;
              }
              return true;
            }) ?? null
        ),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `00000000-0000-4000-8000-00000000000${seq++}`,
            ownerId: data.ownerId as string,
            name: data.name as string,
            description: (data.description as string | null) ?? null,
            defaultRent: {
              toFixed: (d = 2) => Number(data.defaultRent).toFixed(d),
            },
            defaultMaxRes: (data.defaultMaxRes as number | null) ?? null,
            isAc: Boolean(data.isAc),
            attachedBathroom: Boolean(data.attachedBathroom),
            isFurnished: Boolean(data.isFurnished),
            recordState: "ACTIVE" as const,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          categories.push(row);
          return row;
        }),
        update: vi.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string };
            data: Record<string, unknown>;
          }) => {
            const cat = categories.find((c) => c.id === where.id)!;
            if (data.defaultRent !== undefined) {
              cat.defaultRent = {
                toFixed: (d = 2) => Number(data.defaultRent).toFixed(d),
              };
            }
            if (data.recordState !== undefined) {
              cat.recordState = data.recordState as "ACTIVE" | "ARCHIVED";
            }
            return cat;
          }
        ),
      },
      room: {
        updateMany: updateManyRooms,
        count: vi.fn(async () => 2),
      },
    };

    const repo = createRoomCategoryRepository(mockPrisma as never);
    const service = createRoomCategoryService({
      roomCategoryRepo: repo,
      auditService: { record: vi.fn(), listLogs: vi.fn() },
    });
    const controller = createRoomCategoryController({
      roomCategoryService: service,
    });

    const tokenService = createJwtTokenService(SECRET);
    const authenticate = createAuthMiddleware(tokenService.verify);
    const app = express();
    app.use(express.json());
    app.use(
      "/api/v1/room-categories",
      createRoomCategoryRouter({
        roomCategoryController: controller,
        authenticate,
        requirePermission: () => (_req, _res, next) => next(),
      })
    );
    app.use(createErrorHandler(false, createLogger({ level: "silent" })));

    const ownerToken = tokenService.sign({ id: "owner-1", role: "OWNER" });

    // Create Tin-Shed category
    const createRes = await request(app)
      .post("/api/v1/room-categories")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Tin-Shed",
        defaultRent: "3500.00",
        defaultMaxRes: 2,
        isAc: false,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.category.name).toBe("Tin-Shed");
    const catId = createRes.body.data.category.id as string;

    // Duplicate name blocked
    const dupRes = await request(app)
      .post("/api/v1/room-categories")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "tin-shed", defaultRent: "3600.00" });
    expect(dupRes.status).toBe(409);

    // Update rent & sync vacant rooms only
    const patchRes = await request(app)
      .patch(`/api/v1/room-categories/${catId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ defaultRent: "4000.00", applyToVacantRooms: true });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.updatedVacantRoomsCount).toBe(3);
    expect(updateManyRooms).toHaveBeenCalledTimes(1);

    // Archive blocked while active rooms assigned
    const archiveRes = await request(app)
      .post(`/api/v1/room-categories/${catId}/archive`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(archiveRes.status).toBe(409);
  });

  it("auto-fills asked_rent, maxResidents & amenities from categoryId in bulk room creation", async () => {
    const tinCatId = "00000000-0000-4000-8000-000000000011";
    const ceilingCatId = "00000000-0000-4000-8000-000000000012";

    const parsedBulk = bulkCreateRoomsSchema.parse({
      rooms: [
        { number: "TS-1", categoryId: tinCatId },
        { number: "CL-1", categoryId: ceilingCatId },
        { number: "CL-2", categoryId: ceilingCatId, asked_rent: "6500.00" },
      ],
    });

    const createdPayloads: Array<Record<string, unknown>> = [];
    const mockTx = {
      property: {
        findFirst: vi.fn(async () => ({
          id: "prop-1",
          recordState: "ACTIVE",
        })),
      },
      subscription: {
        findFirst: vi.fn(async () => ({
          propertyLimitSnapshot: 5,
          roomLimitSnapshot: 50,
        })),
      },
      room: {
        count: vi.fn(async () => 0),
        findMany: vi.fn(async () => []),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          createdPayloads.push(data);
          return {
            id: `room-${createdPayloads.length}`,
            ...data,
            asked_rent: data.asked_rent
              ? { toFixed: () => String(data.asked_rent) }
              : null,
            recordState: "ACTIVE",
            createdAt: new Date(),
            updatedAt: new Date(),
          };
        }),
      },
      roomCategory: {
        findMany: vi.fn(async () => [
          {
            id: tinCatId,
            name: "Tin-Shed",
            defaultRent: { toFixed: () => "3500.00" },
            defaultMaxRes: 2,
            isAc: false,
            attachedBathroom: false,
            isFurnished: false,
            recordState: "ACTIVE",
          },
          {
            id: ceilingCatId,
            name: "Ceiling",
            defaultRent: { toFixed: () => "6000.00" },
            defaultMaxRes: 2,
            isAc: true,
            attachedBathroom: true,
            isFurnished: true,
            recordState: "ACTIVE",
          },
        ]),
      },
    };

    const roomRepo = createRoomRepository({
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(mockTx),
    } as never);

    const rooms = await roomRepo.createBulkWithQuotaCheck(
      "prop-1",
      "owner-1",
      parsedBulk.rooms
    );

    expect(rooms).toHaveLength(3);
    expect(createdPayloads[0]).toMatchObject({
      number: "TS-1",
      categoryId: tinCatId,
      asked_rent: "3500.00",
      maxResidents: 2,
      isAc: false,
    });
    expect(createdPayloads[1]).toMatchObject({
      number: "CL-1",
      categoryId: ceilingCatId,
      asked_rent: "6000.00",
      maxResidents: 2,
      isAc: true,
      attachedBathroom: true,
      isFurnished: true,
    });
    expect(createdPayloads[2]).toMatchObject({
      number: "CL-2",
      categoryId: ceilingCatId,
      asked_rent: "6500.00", // explicit override preserved
    });
  });
});
