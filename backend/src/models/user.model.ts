import { Schema, model, HydratedDocument, Types } from "mongoose";

export type UserRole = "user" | "admin";
export type UserStatus = "pending" | "approved" | "rejected";

export interface User {
  email: string;
  displayName: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  approvedAt: Date | null;
  approvedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<User>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["user", "admin"], required: true, default: "user", index: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      required: true,
      default: "pending",
      index: true,
    },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

export type UserDoc = HydratedDocument<User>;

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  approvedAt: string | null;
  createdAt: string;
}

export function toPublicUser(doc: UserDoc | (User & { _id: Types.ObjectId })): PublicUser {
  return {
    id: doc._id.toString(),
    email: doc.email,
    displayName: doc.displayName,
    role: doc.role,
    status: doc.status,
    approvedAt: doc.approvedAt ? doc.approvedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
  };
}

export const UserModel = model<User>("User", userSchema);
