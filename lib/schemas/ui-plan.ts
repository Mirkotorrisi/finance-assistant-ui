import { z } from 'zod'

/** Whitelisted component types – any other value will be rejected at runtime. */
export const whitelistedComponentTypes = [
  'SummaryCards',
  'TransactionsTable',
  'AccountsList',
  'SpendingPie',
  'SpendingBubble',
  'MonthlyBarChart',
  'FormTransaction',
  'FormAccount',
  'RecategorizationReview',
  'OnboardingReview',
  'BlueprintReview',
  'ProfileReview',
  'IpsReview',
  'AdvisorReport',
  'DocumentsList',
  'AmazonOrdersList',
  'BudgetStatus',
  'Chart',
  'ConfirmAction',
] as const

export const whitelistedComponentTypeSchema = z.enum(whitelistedComponentTypes)

export const serviceNameSchema = z.enum([
  'transactions',
  'accounts',
  'financialData',
  'financialSummary',
  'health',
  'preferences',
  'advisor',
  'agent',
  'documents',
  'amazonOrders',
  'charts',
])

export const componentActionSchema = z.object({
  service: serviceNameSchema,
  method: z.string().min(1),
  params: z.record(z.string(), z.unknown()),
})

export const uiPlanComponentSchema = z.object({
  type: whitelistedComponentTypeSchema,
  order: z.number().int().nonnegative(),
  title: z.string().optional(),
  action: componentActionSchema.optional(),
})

export const uiPlanSchema = z.object({
  text: z.string(),
  components: z.array(uiPlanComponentSchema),
})

export type UIPlanComponent = z.infer<typeof uiPlanComponentSchema>
export type UIPlan = z.infer<typeof uiPlanSchema>
