import { componentRegistry } from './component-registry'
import { SummaryCards } from '@/components/finance/SummaryCards'
import { TransactionsTable } from '@/components/finance/TransactionsTable'
import { AccountsList } from '@/components/finance/AccountsList'
import { SpendingPie } from '@/components/finance/SpendingPie'
import { SpendingBubble } from '@/components/finance/SpendingBubble'
import { MonthlyBarChart } from '@/components/finance/MonthlyBarChart'
import { FormTransaction } from '@/components/finance/FormTransaction'
import { FormAccount } from '@/components/finance/FormAccount'
import { RecategorizationReview } from '@/components/finance/RecategorizationReview'
import { OnboardingReview } from '@/components/finance/OnboardingReview'
import { BlueprintReview } from '@/components/finance/BlueprintReview'
import { ProfileReview } from '@/components/finance/ProfileReview'
import { IpsReview } from '@/components/finance/IpsReview'
import { AdvisorReport } from '@/components/finance/AdvisorReport'
import { ConfirmAction } from '@/components/finance/ConfirmAction'
import { DocumentsList } from '@/components/finance/DocumentsList'
import { AmazonOrdersList } from '@/components/finance/AmazonOrdersList'
import { BudgetStatus } from '@/components/finance/BudgetStatus'
import { Chart } from '@/components/finance/Chart'

/** Register all whitelisted finance UI components. */
export function registerComponents() {
  componentRegistry.register({
    key: 'SummaryCards',
    component: SummaryCards as React.ComponentType<unknown>,
    description: 'Summary cards showing balance, income, expenses, and net for the current month',
  })

  componentRegistry.register({
    key: 'TransactionsTable',
    component: TransactionsTable as React.ComponentType<unknown>,
    description: 'Paginated table of financial transactions with optional filters',
  })

  componentRegistry.register({
    key: 'AccountsList',
    component: AccountsList as React.ComponentType<unknown>,
    description: 'List of financial accounts with current balances',
  })

  componentRegistry.register({
    key: 'SpendingPie',
    component: SpendingPie as React.ComponentType<unknown>,
    description: 'Pie chart of spending distribution by category or account',
  })

  componentRegistry.register({
    key: 'SpendingBubble',
    component: SpendingBubble as React.ComponentType<unknown>,
    description: 'Bubble chart of spending by category — bubble size reflects transaction count',
  })

  componentRegistry.register({
    key: 'MonthlyBarChart',
    component: MonthlyBarChart as React.ComponentType<unknown>,
    description: 'Bar chart of monthly income, expenses, and net savings',
  })

  componentRegistry.register({
    key: 'FormTransaction',
    component: FormTransaction as React.ComponentType<unknown>,
    description: 'Form for creating a new financial transaction',
  })

  componentRegistry.register({
    key: 'FormAccount',
    component: FormAccount as React.ComponentType<unknown>,
    description: 'Form for creating a new financial account',
  })

  componentRegistry.register({
    key: 'RecategorizationReview',
    component: RecategorizationReview as React.ComponentType<unknown>,
    description: 'Interactive review for splitting a category into sub-categories with human-in-the-loop classification',
  })

  componentRegistry.register({
    key: 'OnboardingReview',
    component: OnboardingReview as React.ComponentType<unknown>,
    description: 'Human-in-the-loop review of onboarding preferences (focus categories, custom categories, budget) before confirming',
  })

  componentRegistry.register({
    key: 'BlueprintReview',
    component: BlueprintReview as React.ComponentType<unknown>,
    description: 'Review a proposed project blueprint (categories, groups, dimensions) and save it or create a project from it',
  })

  componentRegistry.register({
    key: 'ProfileReview',
    component: ProfileReview as React.ComponentType<unknown>,
    description: "Read-only view of the client profile (situation, goals, risk, investment policy) with the interview's completeness",
  })

  componentRegistry.register({
    key: 'IpsReview',
    component: IpsReview as React.ComponentType<unknown>,
    description: 'Review a proposed Investment Policy Statement and save it as a draft or save and approve it',
  })

  componentRegistry.register({
    key: 'AdvisorReport',
    component: AdvisorReport as React.ComponentType<unknown>,
    description: "The advisor's periodic review: net worth, saving rate, emergency fund, debts, failing checks, allocation and open decisions",
  })

  componentRegistry.register({
    key: 'DocumentsList',
    component: DocumentsList as React.ComponentType<unknown>,
    description: 'Documents the user uploaded for context (tax forms, payslips, policies...), filtered by kind, year, tag, text or ids',
  })

  componentRegistry.register({
    key: 'AmazonOrdersList',
    component: AmazonOrdersList as React.ComponentType<unknown>,
    description: 'Amazon orders read from the confirmation emails (products, categories, linked movement), filtered by status, year, text or ids',
  })

  componentRegistry.register({
    key: 'BudgetStatus',
    component: BudgetStatus as React.ComponentType<unknown>,
    description: "The blueprint's budgets against the month's spending (or the year's for yearly ones): spent, remaining, pace",
  })

  componentRegistry.register({
    key: 'Chart',
    component: Chart as React.ComponentType<unknown>,
    description: 'A chart of the blueprint (by key) or one the assistant proposes (a ChartSpec); the user can add it to the dashboard',
  })

  componentRegistry.register({
    key: 'ConfirmAction',
    component: ConfirmAction as React.ComponentType<unknown>,
    description: 'A destructive action the agent proposed (delete, undo import, bulk recategorisation): runs only when the user confirms it here',
  })
}
