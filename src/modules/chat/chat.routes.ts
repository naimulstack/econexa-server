import type { GoogleGenAI } from "@google/genai";
import { Router } from "express";
import { env } from "../../config/env.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import * as chatController from "./chat.controller.js";
import { createChatSchema } from "./chat.validation.js";

export const chatRouter = Router();

// Lazy-load the Gemini SDK so its cost is not paid on every cold start.
let ai: GoogleGenAI | null = null;
const getAi = async (): Promise<GoogleGenAI> => {
  if (!ai) {
    const { GoogleGenAI } = await import("@google/genai");
    ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return ai;
};

// Create a chat message and get an AI reply
chatRouter.post(
  "/",
  validateRequest(createChatSchema),
  chatController.createChat,
);

// General Chat
chatRouter.get("/general", async (req, res) => {
  const response = await (await getAi()).interactions.create({
    model: env.GEMINI_AI_MODEL,
    input: "Explain how to make a toy car",
  });

  res.status(200).json({
    success: true,
    message: response.output_text,
  });
});

// Streaming Chat
chatRouter.get("/stream", async (req, res) => {
  const message = ["Hi! My name is Stream. "];

  const stream = await (await getAi()).interactions.create({
    model: env.GEMINI_AI_MODEL,
    input: "Explain how to make a toy car",
    stream: true,
  });

  res.setHeader("Content-Type", "text/plain; charset=utf-8");

  console.log("Final Message:", message.join(""));

  for await (const event of stream) {
    console.log(event);
  }

  res.end();
});
