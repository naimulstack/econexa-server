import { Schema, model, type Document } from "mongoose";

export interface IChat extends Document {
  message: string;
  reply: string;
  createdAt: Date;
  updatedAt: Date;
}

const chatSchema = new Schema<IChat>(
  {
    message: {
      type: String,
      required: [true, "Chat message is required"],
      trim: true,
      maxlength: [1000, "Chat message cannot exceed 1000 characters"],
    },
    reply: {
      type: String,
      required: [true, "Chat reply is required"],
      trim: true,
    },
  },
  { timestamps: true },
);

export const Chat = model<IChat>("Chat", chatSchema);
