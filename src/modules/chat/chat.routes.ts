import { GoogleGenAI } from "@google/genai";
import { Router } from "express";
import { env } from "../../config/env.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import * as chatController from "./chat.controller.js";
import { createChatSchema } from "./chat.validation.js";

export const chatRouter = Router();

const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
});

// Create a chat message and get an AI reply
chatRouter.post(
  "/",
  validateRequest(createChatSchema),
  chatController.createChat,
);

// General Chat
chatRouter.get("/general", async (req, res) => {
  const response = await ai.interactions.create({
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

  const stream = await ai.interactions.create({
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
