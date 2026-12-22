import { GoogleGenAI } from "@google/genai";
import { Router } from "express";
import { env } from "../../config/env.js";
export const chatRouter = Router();

const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
});

chatRouter.get("/general", async (req, res) => {
  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_AI_MODEL,
      contents: "Hello! Introduce yourself.",
    });

    res.status(200).json({
      success: true,
      message: response.text,
    });
  } catch (error: any) {
    console.error("Gemini API Error:", error);

    res.status(error.status || 500).json({
      success: false,
      message: error.message,
    });
  }
});