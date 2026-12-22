import type { RecordState } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export interface RoomCategoryRecord {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  defaultRent: string;
  defaultMaxRes: number | null;
  isAc: boolean;
  attachedBathroom: boolean;
  isFurnished: boolean;
  recordState: RecordState;
  roomCount?: number | undefined;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateRoomCategoryInput {
  name: string;
  description?: string | null | undefined;
  defaultRent: string;
  defaultMaxRes?: number | null | undefined;
  isAc: boolean;
  attachedBathroom: boolean;
  isFurnished: boolean;
}

export interface UpdateRoomCategoryInput {
  name?: string | undefined;
  description?: string | null | undefined;
  defaultRent?: string | undefined;
  defaultMaxRes?: number | null | undefined;
  isAc?: boolean | undefined;
  attachedBathroom?: boolean | undefined;
  isFurnished?: boolean | undefined;
  applyToVacantRooms?: boolean | undefined;
}

export interface IRoomCategoryRepository {
  listByOwner(filter: {
    ownerId: string;
    recordState?: RecordState | undefined;
    skip: number;
    take: number;
  }): Promise<{ items: RoomCategoryRecord[]; total: number }>;
  findByIdForOwner(
    categoryId: string,
    ownerId: string
  ): Promise<RoomCategoryRecord | null>;
  createForOwner(
    ownerId: string,
    input: CreateRoomCategoryInput
  ): Promise<RoomCategoryRecord>;
  updateForOwner(
    categoryId: string,
    ownerId: string,
    input: UpdateRoomCategoryInput,
    asOfDate: Date
  ): Promise<{
    before: RoomCategoryRecord;
    after: RoomCategoryRecord;
    updatedVacantRoomsCount: number;
  }>;
  archiveForOwner(
    categoryId: string,
    ownerId: string
  ): Promise<RoomCategoryRecord>;
}

export interface IRoomCategoryService {
  listCategories(
    ownerId: string,
    query: {
      recordState?: RecordState | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: RoomCategoryRecord[]; meta: PaginationMeta }>;
  getCategory(ownerId: string, categoryId: string): Promise<RoomCategoryRecord>;
  createCategory(
    ownerId: string,
    input: CreateRoomCategoryInput
  ): Promise<RoomCategoryRecord>;
  updateCategory(
    ownerId: string,
    categoryId: string,
    input: UpdateRoomCategoryInput
  ): Promise<{
    category: RoomCategoryRecord;
    updatedVacantRoomsCount: number;
  }>;
  archiveCategory(
    ownerId: string,
    categoryId: string
  ): Promise<RoomCategoryRecord>;
}
