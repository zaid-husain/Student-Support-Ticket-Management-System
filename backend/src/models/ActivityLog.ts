import { Schema, model, Document, Types } from "mongoose";

export interface IActivityLog extends Document {
  _id: Types.ObjectId;
  ticketId: Types.ObjectId;
  performedBy: Types.ObjectId;
  action: string;
  oldValue: unknown;
  newValue: unknown;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>({
  ticketId: {
    type: Schema.Types.ObjectId,
    ref: "Ticket",
    required: true,
  },
  performedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  action: { type: String, required: true },
  oldValue: { type: Schema.Types.Mixed, default: null },
  newValue: { type: Schema.Types.Mixed, default: null },
  createdAt: { type: Date, default: Date.now },
});

activityLogSchema.index({ ticketId: 1, createdAt: -1 });

export const ActivityLog = model<IActivityLog>(
  "ActivityLog",
  activityLogSchema
);
