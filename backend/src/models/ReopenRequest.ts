import { Schema, model, Document, Types } from "mongoose";

export type ReopenRequestStatus = "Pending" | "Approved" | "Rejected";

export interface IReopenRequest extends Document {
  _id: Types.ObjectId;
  ticketId: Types.ObjectId;
  requestedBy: Types.ObjectId;
  reason: string;
  requestStatus: ReopenRequestStatus;
  reviewedBy: Types.ObjectId | null;
  reviewComment: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
}

const reopenRequestSchema = new Schema<IReopenRequest>({
  ticketId: {
    type: Schema.Types.ObjectId,
    ref: "Ticket",
    required: true,
  },
  requestedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  reason: { type: String, required: true },
  requestStatus: {
    type: String,
    enum: ["Pending", "Approved", "Rejected"],
    default: "Pending",
  },
  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  reviewComment: { type: String, default: null },
  reviewedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
});

// Partial unique index: only one Pending request per ticket
reopenRequestSchema.index(
  { ticketId: 1 },
  {
    unique: true,
    partialFilterExpression: { requestStatus: "Pending" },
  }
);

export const ReopenRequest = model<IReopenRequest>(
  "ReopenRequest",
  reopenRequestSchema
);
