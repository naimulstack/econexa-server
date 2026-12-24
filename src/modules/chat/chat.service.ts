
import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";
import AppError from "../../errors/AppError.js";
import { Chat, type IChat } from "./chat.model.js";
import { SYSTEM_INSTRUCTION } from "./chat.prompts.js";
import { ECONEXA_FAQS } from "./chat.faq.js";

const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY,
});

// Convert FAQ data into readable knowledge text
const FAQ_KNOWLEDGE = ECONEXA_FAQS.map(
  (faq, index) => `
FAQ ${index + 1}
Question: ${faq.question}
Answer: ${faq.answer}
Keywords: ${faq.keywords.join(", ")}
`,
).join("\n");

// Combine system instruction and FAQ knowledge
const CHAT_SYSTEM_INSTRUCTION = `
${SYSTEM_INSTRUCTION}

# ECONEXA FAQ KNOWLEDGE BASE

Use the following FAQ knowledge to answer user questions.

${FAQ_KNOWLEDGE}

# FAQ RULES

- Understand questions even if users use different wording.
- Use the FAQ answers as the primary source for EcoNexa information.
- Reply in the same language as the user.
- Do not invent prices, policies, or service availability.
- If the answer is not available, politely suggest contacting EcoNexa support.
- Never claim a payment or pickup request is completed without verified backend data.
`;

export const createChat = async (message: string): Promise<IChat> => {
  let reply: string;

  try {
    const response = await ai.interactions.create({
      model: env.GEMINI_AI_MODEL,
      input: message,
      system_instruction: CHAT_SYSTEM_INSTRUCTION,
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
