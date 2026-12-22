import type { RecordState } from "../generated/prisma/enums.js";
import type { PaginationMeta } from "../utils/pagination.js";

export type RoomOccupancyStatus = "OCCUPIED" | "VACANT";

export interface ActiveOccupancySummary {
  occupancyId: string;
  tenancyId: string;
  startsOn: Date;
  endsOn: Date | null;
}

export interface RoomCategorySummary {
  id: string;
  name: string;
  defaultRent: string;
}

export interface RoomRecord {
  id: string;
  owner_id: string;
  property_id: string;
  categoryId?: string | null | undefined;
  category?: RoomCategorySummary | null | undefined;
  number: string;
  floor: string | null;
  maxResidents: number | null;
  asked_rent: string | null;
  image_of_room: string | null;
  isAc: boolean;
  attachedBathroom: boolean;
  isFurnished: boolean;
  recordState: RecordState;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoomWithAvailability extends RoomRecord {
  isOccupied: boolean;
  occupancyStatus: RoomOccupancyStatus;
  activeOccupancy: ActiveOccupancySummary | null;
}

export interface CreateRoomInput {
  number: string;
  categoryId?: string | null | undefined;
  floor?: string | null | undefined;
  maxResidents?: number | null | undefined;
  asked_rent?: string | null | undefined;
  image_of_room?: string | null | undefined;
  isAc?: boolean | undefined;
  attachedBathroom?: boolean | undefined;
  isFurnished?: boolean | undefined;
}

export interface UpdateRoomInput {
  number?: string | undefined;
  categoryId?: string | null | undefined;
  floor?: string | null | undefined;
  maxResidents?: number | null | undefined;
  asked_rent?: string | null | undefined;
  image_of_room?: string | null | undefined;
  isAc?: boolean | undefined;
  attachedBathroom?: boolean | undefined;
  isFurnished?: boolean | undefined;
}

export interface IRoomRepository {
  listByOwner?(filter: {
    ownerId: string;
    propertyId?: string | undefined;
    categoryId?: string | undefined;
    recordState?: RecordState | undefined;
    occupancyStatus?: RoomOccupancyStatus | undefined;
    skip: number;
    take: number;
    asOfDate: Date;
  }): Promise<{ items: RoomWithAvailability[]; total: number }>;
  listByPropertyForOwner(filter: {
    propertyId: string;
    ownerId: string;
    categoryId?: string | undefined;
    recordState?: RecordState | undefined;
    occupancyStatus?: RoomOccupancyStatus | undefined;
    skip: number;
    take: number;
    asOfDate: Date;
  }): Promise<{ items: RoomWithAvailability[]; total: number } | null>;
  findByIdForOwner(
    roomId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<RoomWithAvailability | null>;
  createWithQuotaCheck(
    propertyId: string,
    ownerId: string,
    input: CreateRoomInput
  ): Promise<RoomRecord>;
  createBulkWithQuotaCheck(
    propertyId: string,
    ownerId: string,
    inputs: readonly CreateRoomInput[]
  ): Promise<RoomRecord[]>;
  updateForOwner(
    roomId: string,
    ownerId: string,
    input: UpdateRoomInput
  ): Promise<RoomRecord>;
  archiveForOwner(
    roomId: string,
    ownerId: string,
    asOfDate: Date
  ): Promise<RoomRecord>;
}

export interface IRoomService {
  listAllRooms?(
    ownerId: string,
    query: {
      propertyId?: string | undefined;
      categoryId?: string | undefined;
      recordState?: RecordState | undefined;
      occupancyStatus?: RoomOccupancyStatus | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: RoomWithAvailability[]; meta: PaginationMeta }>;
  listRooms(
    ownerId: string,
    propertyId: string,
    query: {
      categoryId?: string | undefined;
      recordState?: RecordState | undefined;
      occupancyStatus?: RoomOccupancyStatus | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    }
  ): Promise<{ items: RoomWithAvailability[]; meta: PaginationMeta }>;
  getRoom(ownerId: string, roomId: string): Promise<RoomWithAvailability>;
  createRoom(
    ownerId: string,
    propertyId: string,
    input: CreateRoomInput
  ): Promise<RoomRecord>;
  createBulkRooms(
    ownerId: string,
    propertyId: string,
    inputs: readonly CreateRoomInput[]
  ): Promise<RoomRecord[]>;
  updateRoom(
    ownerId: string,
    roomId: string,
    input: UpdateRoomInput
  ): Promise<RoomRecord>;
  archiveRoom(ownerId: string, roomId: string): Promise<RoomRecord>;
}
