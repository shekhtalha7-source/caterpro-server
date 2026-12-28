import type { Request, Response, NextFunction } from "express";

import AppError from "../../errors/AppError.js";
import { AIService } from "./ai.service.js";

import type {
  AIChatInput,
  AIChatHistoryItem,
} from "./ai.interface.js";

const chat = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Only customers can use the customer AI assistant.
    if (!req.user || req.user.role !== "customer") {
      throw new AppError(
        403,
        "Only customers can use the AI catering assistant."
      );
    }

    const {
      message,
      eventType,
      guestCount,
      budget,
      foodPreferences,
      history,
    } = req.body ?? {};

    // Validate message.
    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.trim().length > 2000
    ) {
      throw new AppError(
        400,
        "Message is required and must be under 2000 characters."
      );
    }

    // Validate optional event type.
    if (
      eventType !== undefined &&
      (typeof eventType !== "string" || eventType.length > 100)
    ) {
      throw new AppError(400, "Invalid event type.");
    }

    // Validate guest count.
    if (
      guestCount !== undefined &&
      (!Number.isInteger(guestCount) ||
        guestCount < 1 ||
        guestCount > 5000)
    ) {
      throw new AppError(
        400,
        "Guest count must be between 1 and 5000."
      );
    }

    // Validate budget.
    if (
      budget !== undefined &&
      (typeof budget !== "number" ||
        !Number.isFinite(budget) ||
        budget < 0 ||
        budget > 100000000)
    ) {
      throw new AppError(400, "Invalid budget amount.");
    }

    // Validate food preferences.
    if (
      foodPreferences !== undefined &&
      (!Array.isArray(foodPreferences) ||
        foodPreferences.length > 10 ||
        !foodPreferences.every(
          (item: unknown) =>
            typeof item === "string" &&
            item.trim().length > 0 &&
            item.length <= 60
        ))
    ) {
      throw new AppError(400, "Invalid food preferences.");
    }

    // Limit conversation history to control token usage.
    if (
      history !== undefined &&
      (!Array.isArray(history) || history.length > 10)
    ) {
      throw new AppError(
        400,
        "Conversation history cannot contain more than 10 messages."
      );
    }

    const validHistory: AIChatHistoryItem[] = (history ?? []).map(
      (item: unknown) => {
        if (
          !item ||
          typeof item !== "object" ||
          !("role" in item) ||
          !("text" in item)
        ) {
          throw new AppError(400, "Invalid conversation history.");
        }

        const historyItem = item as Record<string, unknown>;

        if (
          (historyItem.role !== "user" &&
            historyItem.role !== "model") ||
          typeof historyItem.text !== "string" ||
          !historyItem.text.trim() ||
          historyItem.text.length > 2000
        ) {
          throw new AppError(400, "Invalid conversation history.");
        }

        return {
          role: historyItem.role,
          text: historyItem.text.trim(),
        };
      }
    );

    const input: AIChatInput = {
      message: message.trim(),
      ...(eventType !== undefined && {
        eventType: eventType.trim(),
      }),
      ...(guestCount !== undefined && { guestCount }),
      ...(budget !== undefined && { budget }),
      ...(foodPreferences !== undefined && {
        foodPreferences: foodPreferences.map(
          (item: string) => item.trim()
        ),
      }),
      history: validHistory,
    };

    const result = await AIService.chat(input);

    res.status(200).json({
      success: true,
      message: "AI response generated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const AIController = {
  chat,
};