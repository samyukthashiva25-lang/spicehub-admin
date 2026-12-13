export type UserStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'INACTIVE';

export const USER_STATUSES: readonly UserStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'INACTIVE'];

/** User document as returned by GET /api/users/all (the password is never returned). */
export interface User {
  uid: string;
  shopname: string;
  ownername: string;
  phonenumber: string;
  emailid: string;
  gstnumber: string;
  image: string;
  creditlimit: number;
  status: UserStatus | string;
  role: string; // "VENDOR" | "ADMIN"
}

/** Fields an admin may change via PUT /api/users/update/{uid} (partial/merge update). */
export type UserUpdate = Partial<
  Pick<User, 'shopname' | 'ownername' | 'emailid' | 'gstnumber' | 'image' | 'creditlimit'>
> & { status?: UserStatus };

/** Body for POST /api/users/register. */
export interface RegisterUserRequest {
  shopname: string;
  ownername: string;
  phonenumber: string;
  emailid: string;
  gstnumber: string;
  password: string;
  image?: string;
  creditlimit?: number;
}

/** Response of POST /api/users/login: the user's fields plus a bearer token. */
export interface LoginResponse extends User {
  token: string;
}
