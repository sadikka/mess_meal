export type PlatformRole = 'SUPER_ADMIN' | 'USER';
export type MessRole = 'MESS_MANAGER' | 'MEAL_MANAGER' | 'MESS_MEMBER';
export type MemberStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE' | 'REJECTED';
export type MessStatus = 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';
export type PaymentMethod = 'CASH' | 'BKASH' | 'NAGAD' | 'ROCKET' | 'BANK';
export type ApprovalStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type StatementStatus = 'OPEN' | 'CLOSED' | 'ADJUSTED';
export type SharedExpenseMode = 'EQUAL' | 'BY_MEALS';

export interface AuthUser {
  id: string;
  fullName: string;
  fullNameBn?: string | null;
  email: string;
  phone: string;
  platformRole: PlatformRole;
  avatarUrl?: string | null;
  memberships: {
    id: string;
    messId: string;
    messName: string;
    messNameBn?: string | null;
    messCode: string;
    area?: string | null;
    address?: string | null;
    role: MessRole;
    status: MemberStatus;
  }[];
}

export interface MemberAccountingSummary {
  memberId: string;
  userId: string;
  fullName: string;
  fullNameBn?: string | null;
  role: MessRole;
  totalMeals: string;
  mealCost: string;
  sharedExpenseShare: string;
  totalDeposits: string;
  otherCredits: string;
  otherCharges: string;
  closingBalance: string;
}

export interface MessMonthlySummary {
  messId: string;
  billingMonth: string;
  status: StatementStatus;
  totalFoodExpense: string;
  totalSharedExpense: string;
  totalMeals: string;
  mealRate: string;
  totalDeposits: string;
  members: MemberAccountingSummary[];
}
