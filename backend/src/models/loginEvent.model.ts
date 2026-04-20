import { Schema, model, Types } from "mongoose";

export type LoginFailureReason =
  | "ok"
  | "bad_password"
  | "unknown_email"
  | "not_approved"
  | "rejected";

export interface LoginEvent {
  userId: Types.ObjectId | null;
  email: string;
  success: boolean;
  reason: LoginFailureReason;
  ip: string;
  userAgent: string;
  createdAt: Date;
}

const loginEventSchema = new Schema<LoginEvent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    success: { type: Boolean, required: true, index: true },
    reason: {
      type: String,
      enum: ["ok", "bad_password", "unknown_email", "not_approved", "rejected"],
      required: true,
    },
    ip: { type: String, required: true, default: "unknown" },
    userAgent: { type: String, default: "", maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

const SIX_MONTHS_SECONDS = 180 * 24 * 60 * 60;
loginEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: SIX_MONTHS_SECONDS });
loginEventSchema.index({ createdAt: -1 });

export const LoginEventModel = model<LoginEvent>("LoginEvent", loginEventSchema);
