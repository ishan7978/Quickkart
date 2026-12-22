import { NextFunction, Request, Response } from 'express';
import { askAssistant } from '../services/assistantService';

export async function handleAskAssistant(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reply = await askAssistant(req.body.question, req.body.comparison, req.body.history, req.body.trip);
    res.status(200).json({ success: true, data: reply });
  } catch (err) {
    next(err);
  }
}
