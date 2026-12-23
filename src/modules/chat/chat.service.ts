
import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";
import AppError from "../../errors/AppError.js";
import { Chat, type IChat } from "./chat.model.js";
import { SYSTEM_INSTRUCTION } from "./chat.prompts.js";

const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
});

export const createChat = async (message: string): Promise<IChat> => {
  let reply: string;

  try {
    const response = await ai.interactions.create({
      model: env.GEMINI_AI_MODEL,
      input: message,
      system_instruction: SYSTEM_INSTRUCTION,
    });

    reply = response.output_text?.trim() ?? "";
  } catch (error) {
    console.error("Gemini chat request failed:", error);

    throw new AppError(
      502,
      "The assistant is unavailable right now. Please try again.",
    );
  }

  if (!reply) {
    throw new AppError(
      502,
      "The assistant returned an empty reply. Please try again.",
    );
  }

  return Chat.create({
    message,
    reply,
  });
};
