import { Schema, model, Document, Types } from "mongoose";

export interface IStaffNote extends Document {
  _id: Types.ObjectId;
  ticketId: Types.ObjectId;
  authorId: Types.ObjectId;
  note: string;
  createdAt: Date;
}

const staffNoteSchema = new Schema<IStaffNote>({
  ticketId: {
    type: Schema.Types.ObjectId,
    ref: "Ticket",
    required: true,
  },
  authorId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  note: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

staffNoteSchema.index({ ticketId: 1, createdAt: -1 });

export const StaffNote = model<IStaffNote>("StaffNote", staffNoteSchema);
