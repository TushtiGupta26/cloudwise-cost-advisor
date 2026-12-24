export interface SystemParams {
  targetUtilisation: number;
  minInstances: number;
  scaleUpDelayHours: number;
  daysPerMonth: number;
  hoursPerDay: number;
  hoursPerMonth: number;
  onPremAmortizationMonths: number;
  rollNoSuffix: string;
}

export interface IaasTier {
  id: string;
  name: string;
  specs: string;
  hourlyRate: number;
  capacityRps: number;
}

export interface RateCard {
  iaas: IaasTier[];
  reservedDiscount: number;
  paas: IaasTier;
  saas: {
    id: string;
    name: string;
    specs: string;
    monthlyPerUser: number;
  };
  onPremise: {
    id: string;
    name: string;
    specs: string;
    oneTimeCost: number;
    amortizationMonths: number;
    monthlyPowerAndUpkeep: number;
    capacityRps: number;
  };
  storagePerGbMonth: number;
  dataTransferOutPerGb: number;
}

export interface DecisionRule {
  id: string;
  model: string;
  condition: string;
  characteristic: string;
}

export interface WorkloadTemplate {
  id: string;
  name: string;
  description: string;
  users: number;
  storageGb: number;
  dataOutGb: number;
  osControlNeeded: boolean;
  dataOnCampus: boolean;
  sharedInstitution?: boolean;
  hourlyRps: number[];
}

export interface AppConfig {
  systemParams: SystemParams;
  rateCard: RateCard;
  inputLimits: {
    minUsers: number;
    maxUsers: number;
    minStorageGb: number;
    maxStorageGb: number;
    minDataOutGb: number;
    maxDataOutGb: number;
    minRps: number;
    maxRps: number;
    hoursCount: number;
    minSpikePercent: number;
    maxSpikePercent: number;
  };
  templates: WorkloadTemplate[];
  decisionRules: {
    serviceModel: DecisionRule[];
    deploymentModel: DecisionRule[];
  };
}

export interface WorkloadInput {
  name?: string;
  users: number;
  storageGb: number;
  dataOutGb: number;
  osControlNeeded: boolean;
  dataOnCampus: boolean;
  sharedInstitution: boolean;
  spikePercent?: number;
  hourlyRps: number[];
}

export interface CostOptionRow {
  id: string;
  category: string;
  name: string;
  specs: string;
  computeLabel: string;
  peakInstances: number | null;
  serversNeeded?: number;
  computeCost: number;
  storageCost: number;
  transferCost: number;
  totalCost: number;
  bundledStorageAndTransfer?: boolean;
  overProvisioningWastePct?: number;
  monthlySavedByScaling?: number;
  breachCount?: number;
  isBestIaasOnDemand?: boolean;
  isBestIaasReserved?: boolean;
}

export interface ElasticityHour {
  hour: number;
  label: string;
  rps: number;
  neededInstances: number;
  activeInstances: number;
  fixedPeakInstances: number;
  targetCapacityRps: number;
  rawCapacityRps: number;
  actualUtilisationPct: number;
  isSlaBreach: boolean;
  isHardOverload: boolean;
  deficitInstances: number;
  hourlyCostElastic: number;
  hourlyCostActive: number;
  hourlyCostFixed: number;
}

export interface BreachHour {
  hour: number;
  label: string;
  rps: number;
  neededInstances: number;
  activeInstances: number;
  deficitInstances: number;
  actualUtilisationPct: number;
  isHardOverload: boolean;
  reason: string;
}

export interface ElasticitySimulation {
  optionId: string;
  optionName: string;
  hourlyRate: number;
  capacityRps: number;
  effectiveCapacityRps: number;
  peakInstances: number;
  minInstancesUsed: number;
  dailyNeededInstanceHours: number;
  dailyActiveInstanceHours: number;
  dailyFixedInstanceHours: number;
  monthlyNeededInstanceHours: number;
  monthlyActiveInstanceHours: number;
  monthlyFixedInstanceHours: number;
  monthlyComputeElastic: number;
  monthlyComputeActive: number;
  monthlyComputeFixed: number;
  monthlySavedByScaling: number;
  overProvisioningWastePct: number;
  breachCount: number;
  breachHours: BreachHour[];
  hours: ElasticityHour[];
}

export interface MixedPlanCandidate {
  vmId: string;
  vmName: string;
  reservedInstances: number;
  maxOnDemandInstances: number;
  reservedHoursMonth: number;
  onDemandHoursMonth: number;
  reservedComputeCost: number;
  onDemandComputeCost: number;
  computeCost: number;
  storageCost: number;
  transferCost: number;
  totalCost: number;
  savingsVsPureOnDemand: number;
  savingsVsPureReserved: number;
}

export interface BreakEvenSummary {
  optionId: string;
  optionName: string;
  cloudMonthlyCost: number;
  onPremUpfrontCost: number;
  onPremRecurringMonthly: number;
  breakEvenMonth: number | null;
  breaksEvenWithin48: boolean;
  statusText: string;
}

export interface EstimateResult {
  ok: true;
  calculatedAt: string;
  systemParams: SystemParams;
  workload: WorkloadInput & { baseHourlyRps: number[] };
  recommendation: {
    serviceModel: 'IaaS' | 'PaaS' | 'SaaS';
    serviceRuleId: string;
    serviceCharacteristic: string;
    serviceReason: string;
    deploymentModel: 'Public' | 'Private' | 'Hybrid' | 'Community';
    deploymentRuleId: string;
    deploymentCharacteristic: string;
    deploymentReason: string;
    metrics: {
      peakRps: number;
      avgRps: number;
      burstRatio: number;
    };
  };
  costs: {
    storageCost: number;
    transferCost: number;
    primaryComparison: CostOptionRow[];
    allOnDemandIaas: CostOptionRow[];
    allReservedIaas: CostOptionRow[];
    bestOnDemandIaas: CostOptionRow;
    bestReservedIaas: CostOptionRow;
    paas: CostOptionRow;
    saas: CostOptionRow;
    onPremise: CostOptionRow;
    mixedPlan: CostOptionRow;
    cheapestOverall: CostOptionRow;
  };
  mixedPlanDetails: {
    best: MixedPlanCandidate;
    byVmSize: MixedPlanCandidate[];
  };
  elasticity: {
    defaultOptionId: string;
    simulations: Record<string, ElasticitySimulation>;
  };
  breakEven: {
    maxMonths: number;
    serversNeeded: number;
    upfrontCost: number;
    onPremMonthlyRecurring: number;
    summaries: BreakEvenSummary[];
    series: Array<Record<string, number>>;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at?: string;
}

export interface SavedScenario {
  id: string;
  user_id: string;
  name: string;
  notes: string;
  workload: WorkloadInput;
  estimate: EstimateResult;
  is_public: boolean;
  created_at: string;
  owner_name?: string;
}
