import { conflict, forbidden, unauthorized } from "../errors/appError.js";
import type { IAuditService } from "../interfaces/audit.js";
import type {
  AuthResult,
  IAuthService,
  IUserRepository,
  LoginInput,
  MeResult,
  PublicUser,
  RegisterOwnerInput,
} from "../interfaces/auth.js";
import type { IRbacService } from "../interfaces/rbac.js";
import type {
  AuthUser,
  PasswordHasher,
  TokenService,
} from "../interfaces/security.js";

export interface AuthServiceDeps {
  userRepo: IUserRepository;
  passwordHasher: PasswordHasher;
  tokenService: TokenService;
  rbacService: IRbacService;
  auditService: IAuditService;
}

const toPublicUser = (record: PublicUser): PublicUser => ({
  id: record.id,
  name: record.name,
  email: record.email,
  mobile_no: record.mobile_no,
  role: record.role,
  createdAt: record.createdAt,
});

/**
 * Business service for owner registration, login, session identity, and logout auditing.
 */
export const createAuthService = (deps: AuthServiceDeps): IAuthService => ({
  async registerOwner(input: RegisterOwnerInput): Promise<AuthResult> {
    const existing = await deps.userRepo.existsByEmailOrMobile(
      input.email,
      input.mobile_no
    );
    if (existing.mobileExists) {
      throw conflict("Mobile number is already registered");
    }
    if (existing.emailExists) {
      throw conflict("Email is already registered");
    }

    const passwordHash = await deps.passwordHasher.hash(input.password);
    const user = await deps.userRepo.createOwnerWithDefaultRole({
      name: input.name,
      mobile_no: input.mobile_no,
      email: input.email,
      passwordHash,
    });

    const permissions = await deps.rbacService.getPermissions(
      user.id,
      user.role
    );
    const token = deps.tokenService.sign({ id: user.id, role: user.role });

    await deps.auditService.record({
      actorId: user.id,
      action: "CREATE",
      entityType: "USER",
      entityId: user.id,
      newValues: {
        name: user.name,
        email: user.email,
        mobile_no: user.mobile_no,
        role: user.role,
      },
    });

    return {
      user,
      token,
      permissions: [...permissions],
    };
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const record = await deps.userRepo.findAuthByIdentifier(input.identifier);
    if (!record) {
      throw unauthorized("Invalid credentials");
    }

    const passwordMatches = await deps.passwordHasher.verify(
      record.password,
      input.password
    );
    if (!passwordMatches) {
      throw unauthorized("Invalid credentials");
    }

    const tokenPayload: AuthUser = {
      id: record.id,
      role: record.role,
    };

    if (record.role === "TENANT") {
      const tenant = record.primaryTenantProfile;
      if (!tenant || !tenant.portalEnabled || tenant.recordState !== "ACTIVE") {
        throw forbidden("Tenant portal access is disabled");
      }
      tokenPayload.ownerId = tenant.room_owner_user_id;
    }

    const permissions = await deps.rbacService.getPermissions(
      record.id,
      record.role
    );
    const token = deps.tokenService.sign(tokenPayload);

    await deps.auditService.record({
      actorId: record.id,
      action: "LOGIN",
      entityType: "USER",
      entityId: record.id,
    });

    return {
      user: toPublicUser(record),
      token,
      permissions: [...permissions],
    };
  },

  async getMe(userId: string): Promise<MeResult> {
    const user = await deps.userRepo.findById(userId);
    if (!user) {
      throw unauthorized("User account not found");
    }

    const permissions = await deps.rbacService.getPermissions(
      user.id,
      user.role
    );
    return {
      user,
      permissions: [...permissions],
    };
  },

  async logout(userId: string): Promise<void> {
    await deps.auditService.record({
      actorId: userId,
      action: "LOGOUT",
      entityType: "USER",
      entityId: userId,
    });
  },
});
