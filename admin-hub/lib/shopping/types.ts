import { z } from 'zod';

export const SHOPPING_RUN_STATUSES = ['running', 'paused_for_user', 'completed', 'failed', 'cancelled'] as const;
export type ShoppingRunStatus = (typeof SHOPPING_RUN_STATUSES)[number];
export const ShoppingRunStatusSchema = z.enum(SHOPPING_RUN_STATUSES);

export type ShoppingConversationStatus = 'idle' | 'running' | 'paused' | 'failed';
export type ShoppingBrowserState = 'asleep' | 'idle' | 'agent' | 'waiting' | 'user';

export const ShoppingCartItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().int().min(1),
});
export type ShoppingCartItem = z.infer<typeof ShoppingCartItemSchema>;

export const ShoppingProfileSchema = z.object({
  id: z.string(),
  browserbaseContextId: z.string().nullable(),
  browserbaseSessionId: z.string().nullable(),
  liveViewUrl: z.string().nullable(),
  currentUrl: z.string().nullable(),
  monthlyRunLimit: z.number().int().min(1),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type ShoppingProfile = z.infer<typeof ShoppingProfileSchema>;

export const ShoppingConversationSchema = z.object({
  id: z.string(),
  profileId: z.string(),
  title: z.string(),
  lastMessageAt: z.number(),
  createdAt: z.number(),
});
export type ShoppingConversation = z.infer<typeof ShoppingConversationSchema>;

export const ShoppingRunSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  profileId: z.string(),
  status: ShoppingRunStatusSchema,
  countsTowardQuota: z.boolean(),
  pauseRequested: z.boolean(),
  helpRequest: z.string().nullable(),
  stepCount: z.number().int().min(0),
  tokensIn: z.number().int().min(0),
  tokensOut: z.number().int().min(0),
  browserSeconds: z.number().int().min(0),
  error: z.string().nullable(),
  startedAt: z.number(),
  segmentStartedAt: z.number(),
  endedAt: z.number().nullable(),
  addToCartProductId: z.string().nullable(),
});
export type ShoppingRun = z.infer<typeof ShoppingRunSchema>;

export const ShoppingRunStepSchema = z.object({
  id: z.string(),
  runId: z.string(),
  kind: z.string(),
  label: z.string(),
  createdAt: z.number(),
});
export type ShoppingRunStep = z.infer<typeof ShoppingRunStepSchema>;

export const ShoppingProductSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  runId: z.string(),
  retailer: z.string(),
  retailerProductId: z.string(),
  title: z.string(),
  price: z.number(),
  currency: z.string(),
  imageUrl: z.string(),
  url: z.string(),
  rating: z.number().nullable(),
  reviewCount: z.number().int().nullable(),
  specs: z.record(z.string(), z.string()).nullable(),
  createdAt: z.number(),
});
export type ShoppingProduct = z.infer<typeof ShoppingProductSchema>;

export const ShoppingMessageSchema = z.object({
  id: z.string(),
  conversationId: z.string(),
  role: z.enum(['user', 'assistant']),
  text: z.string().nullable(),
  runId: z.string().nullable(),
  productIds: z.array(z.string()).nullable(),
  bestPickId: z.string().nullable(),
  comparisonIds: z.array(z.string()).nullable(),
  cart: z.array(ShoppingCartItemSchema).nullable(),
  createdAt: z.number(),
});
export type ShoppingMessage = z.infer<typeof ShoppingMessageSchema>;

export type ShoppingRunWithSteps = ShoppingRun & {
  steps: ShoppingRunStep[];
};

export type ShoppingMessageWithRun = ShoppingMessage & {
  run?: ShoppingRunWithSteps;
};

export type ShoppingConversationListItem = {
  id: string;
  title: string;
  lastMessageAt: number;
  status: ShoppingConversationStatus;
};

export type ShoppingChatViewData = {
  id: string;
  title: string;
  status: ShoppingConversationStatus;
  browser: ShoppingBrowserState;
  liveViewUrl: string | null;
  currentUrl: string | null;
  latestRunId: string | null;
  messages: ShoppingMessageWithRun[];
  products: ShoppingProduct[];
};

export type ShoppingProfileUsage = {
  used: number;
  limit: number;
  resetsAt: number;
  browserOpen: boolean;
  liveViewUrl: string | null;
  currentUrl: string | null;
  hasContext: boolean;
  totalTokensIn: number;
  totalTokensOut: number;
  totalBrowserSeconds: number;
};
