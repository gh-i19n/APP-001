/** ADR-020 frontend contract for the replacement Coordination bounded context. */

export type DeliveryStrategy =
  | "UNDECIDED"
  | "INTERNAL"
  | "EXTERNAL"
  | "HYBRID"
  | "CLIENT_DIRECT"
  | "SPONSORED"
  | "IN_KIND";

export type PackageBudgetTreatment =
  | "TO_BE_ESTIMATED"
  | "CONTROLLED_BUDGET"
  | "CLIENT_DIRECT"
  | "SPONSORED"
  | "IN_KIND"
  | "INTERNAL_RESOURCE";

export type DeliveryPackageStatus =
  | "DRAFT"
  | "PLANNED"
  | "READY"
  | "ACTIVE"
  | "DELIVERED"
  | "ACCEPTED"
  | "CLOSED"
  | "CANCELLED";

export type PackageHealth = "ON_TRACK" | "AT_RISK" | "BLOCKED";

export type PackageScheduleWindow = "PRE_EVENT" | "EVENT_DAY" | "POST_EVENT";

export type PackageDependencyStatus = "ACTIVE" | "SATISFIED" | "WAIVED";

export type PackageDependencyType = "FS" | "SS" | "FF" | "SF";

export type PackageAssignmentRole =
  | "ACCOUNTABLE"
  | "RESPONSIBLE"
  | "CONTRIBUTOR"
  | "REVIEWER"
  | "OBSERVER";

export type ServiceEngagementStatus =
  | "NEED_IDENTIFIED"
  | "BRIEF_READY"
  | "SOURCING"
  | "QUOTES_RECEIVED"
  | "RECOMMENDED"
  | "AWARD_PENDING"
  | "AWARDED"
  | "CONTRACTED"
  | "IN_DELIVERY"
  | "DELIVERED"
  | "ACCEPTED"
  | "CLOSED"
  | "CANCELLED";

export type CommercialLedgerEntryType =
  | "PACKAGE_ESTIMATE"
  | "SUPPLIER_QUOTE"
  | "COMMITMENT"
  | "INVOICE"
  | "PAYMENT"
  | "CREDIT"
  | "BUDGET_TRANSFER"
  | "BUDGET_CHANGE";

export interface CommercialGuardrail {
  readonly id: string;
  readonly version: number;
  readonly currency: string;
  readonly targetAmount: number | null;
  readonly ceilingAmount: number;
  readonly assumptions: string | null;
  readonly status: "DRAFT" | "CONFIRMED" | "SUPERSEDED";
  readonly confirmedAt: string | null;
}

export interface CommercialPosition {
  readonly authorised: number;
  readonly contingency: number;
  readonly allocated: number;
  readonly availableToAllocate: number;
  readonly estimated: number;
  readonly quoted: number;
  readonly committed: number;
  readonly invoiced: number;
  readonly paid: number;
  readonly credits: number;
  readonly outstanding: number;
  readonly forecast: number;
  readonly variance: number;
}

export interface PackageAssignment {
  readonly id: string;
  readonly teamMemberId: string;
  readonly role: PackageAssignmentRole;
  readonly assignedAt: string;
}

export interface PackageAllocation {
  readonly id: string;
  readonly version: number;
  readonly label: string;
  readonly fundingTreatment: PackageBudgetTreatment;
  readonly amount: number;
  readonly notes: string | null;
}

export interface ServiceEngagement {
  readonly id: string;
  readonly version: number;
  readonly name: string;
  readonly brief: string;
  readonly estimatedAmount: number | null;
  readonly lifecycleStatus: ServiceEngagementStatus;
  readonly providerId: string | null;
  readonly targetDeliveryDate: string | null;
}

export interface PackageDeliverable {
  readonly id: string;
  readonly version: number;
  readonly serviceEngagementId: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly acceptanceCriteria: string;
  readonly status: string;
  readonly ownerTeamMemberId: string | null;
  readonly dueDate: string | null;
  readonly acceptedAt: string | null;
}

export interface PackageTask {
  readonly id: string;
  readonly version: number;
  readonly title: string;
  readonly description: string | null;
  readonly status: string;
  readonly priority: string;
  readonly assignedTo: string | null;
  readonly dueDate: string | null;
}

export interface DeliveryPackage {
  readonly id: string;
  readonly version: number;
  readonly packageCode: string;
  readonly name: string;
  readonly outcome: string;
  readonly scope: string;
  readonly deliveryStrategy: DeliveryStrategy;
  readonly lifecycleStatus: DeliveryPackageStatus;
  readonly health: PackageHealth;
  readonly budgetTreatment: PackageBudgetTreatment;
  readonly reportingCategory: string | null;
  readonly sourceType: string;
  readonly sourceReference: string | null;
  readonly targetStartDate: string | null;
  readonly targetEndDate: string | null;
  readonly scheduleWindow: PackageScheduleWindow;
  readonly assignments: readonly PackageAssignment[];
  readonly allocations: readonly PackageAllocation[];
  readonly serviceEngagements: readonly ServiceEngagement[];
  readonly deliverables: readonly PackageDeliverable[];
  readonly tasks: readonly PackageTask[];
  readonly deletable: boolean;
}

export interface PackageDependency {
  readonly id: string;
  readonly version: number;
  readonly predecessorPackageId: string;
  readonly successorPackageId: string;
  readonly dependencyType: PackageDependencyType;
  readonly lagDays: number;
  readonly blocking: boolean;
  readonly criticality: string;
  readonly status: PackageDependencyStatus;
  readonly reason: string | null;
}

export interface CoordinationCommercialWorkspace {
  readonly eventId: string;
  readonly guardrail: CommercialGuardrail | null;
  readonly plan: {
    readonly id: string;
    readonly version: number;
    readonly status: string;
    readonly conceptBaselineVersion: number | null;
    readonly latestBaselineVersion: number;
  } | null;
  readonly budget: {
    readonly id: string;
    readonly version: number;
    readonly currency: string;
    readonly authorisedAmount: number;
    readonly contingencyAmount: number;
    readonly status: string;
    readonly latestBaselineVersion: number;
  } | null;
  readonly position: CommercialPosition | null;
  readonly ledgerEntries: readonly {
    readonly id: string;
    readonly deliveryPackageId: string;
    readonly serviceEngagementId: string | null;
    readonly supersedesEntryId: string | null;
    readonly entryType: string;
    readonly status: string;
    readonly amount: number;
    readonly currency: string;
    readonly reference: string | null;
    readonly description: string | null;
    readonly effectiveDate: string | null;
    readonly createdAt: string;
  }[];
  readonly packages: readonly DeliveryPackage[];
  readonly dependencies: readonly PackageDependency[];
}

export interface CreateDeliveryPackageInput {
  readonly name: string;
  readonly outcome: string;
  readonly scope: string;
  readonly deliveryStrategy: DeliveryStrategy;
  readonly budgetTreatment: PackageBudgetTreatment;
  readonly reportingCategory?: string;
  readonly sourceType?: string;
  readonly sourceReference?: string;
  readonly targetStartDate?: string;
  readonly targetEndDate?: string;
  readonly scheduleWindow?: PackageScheduleWindow;
  readonly accountableTeamMemberId?: string;
  readonly budgetPurposes?: readonly {
    readonly label: string;
    readonly amount: number;
  }[];
  readonly providerServices?: readonly {
    readonly name: string;
    readonly brief: string;
    readonly estimatedAmount: number;
  }[];
  readonly deliverables?: readonly {
    readonly name: string;
    readonly acceptanceCriteria: string;
  }[];
  readonly tasks?: readonly {
    readonly title: string;
  }[];
}

/** Practical child records supplied by a reviewed package template. */
export type DeliveryPackageTemplateContents = Pick<
  CreateDeliveryPackageInput,
  "budgetPurposes" | "providerServices" | "deliverables" | "tasks"
>;
