export type Roles = "SUPER_ADMIN" | "OWNER" | "TENANT";

export interface PublicUser {
  id: string;
  name: string;
  email: string | null;
  mobile_no: string;
  role: Roles;
  createdAt: string;
}

export interface AuthSessionData {
  user: PublicUser;
  permissions: string[];
}

export interface LoginResponseData extends AuthSessionData {
  token: string;
}

export interface LoginCredentials {
  identifier: string;
  password: string;
}

export interface RegisterOwnerCredentials {
  name: string;
  mobile_no: string;
  email?: string;
  password: string;
}
