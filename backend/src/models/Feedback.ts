import { Schema, model, Document, Types } from "mongoose";

export interface IFeedback extends Document {
  _id: Types.ObjectId;
  ticketId: Types.ObjectId;
  studentId: Types.ObjectId;
  rating: number;
  comment: string;
  createdAt: Date;
}

const feedbackSchema = new Schema<IFeedback>({
  ticketId: {
    type: Schema.Types.ObjectId,
    ref: "Ticket",
    required: true,
    unique: true, // only one feedback per ticket
  },
  studentId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  comment: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const Feedback = model<IFeedback>("Feedback", feedbackSchema);
