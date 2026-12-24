/**
 * Single Source of Truth for CloudWise (Problem 2 — Cloud Hackathon 2026).
 *
 * NOTE ON ROLL NUMBER VARIANT:
 * The attached PDF ("Problem 2: CloudWise") does NOT define a roll-number formula.
 * It explicitly says: "Every student builds with these same values. Keep them in
 * one config file so they are easy to find and change."
 *
 * During the viva, you can modify any value right here and redeploy in seconds.
 */

export const SYSTEM_PARAMS = {
  targetUtilisation: 0.7, // 70% per instance
  minInstances: 1, // Minimum 1 instance at every hour
  scaleUpDelayHours: 1, // A new instance serves traffic only from the next hour
  daysPerMonth: 30,
  hoursPerDay: 24,
  hoursPerMonth: 720, // 30 * 24
  onPremAmortizationMonths: 36,
  rollNoSuffix: '52',
};

/**
 * Fictional ABES Cloud rate card from Page 1 of the hackathon PDF.
 * All prices are in Indian Rupees (INR / ₹). Nothing is really billed.
 */
export const RATE_CARD = {
  iaas: [
    {
      id: 'iaas-small',
      name: 'IaaS VM Small',
      specs: '2 vCPU, 4 GB RAM',
      hourlyRate: 4,
      capacityRps: 100,
    },
    {
      id: 'iaas-medium',
      name: 'IaaS VM Medium',
      specs: '4 vCPU, 8 GB RAM',
      hourlyRate: 8,
      capacityRps: 200,
    },
    {
      id: 'iaas-large',
      name: 'IaaS VM Large',
      specs: '8 vCPU, 16 GB RAM',
      hourlyRate: 16,
      capacityRps: 400,
    },
  ],
  reservedDiscount: 0.4, // 40% off, charged for all 720 hours of the month
  paas: {
    id: 'paas',
    name: 'PaaS App Instance',
    specs: 'Managed runtime, scales 1 instance at a time',
    hourlyRate: 6,
    capacityRps: 150,
  },
  saas: {
    id: 'saas',
    name: 'SaaS Subscription',
    specs: 'Unlimited capacity, fully managed',
    monthlyPerUser: 150,
  },
  onPremise: {
    id: 'on-premise',
    name: 'On-Premise Server',
    specs: 'Equivalent to VM Large (8 vCPU, 16 GB RAM)',
    oneTimeCost: 240000, // ₹2,40,000 amortized over 36 months
    amortizationMonths: 36,
    monthlyPowerAndUpkeep: 3000, // ₹3,000/month per server
    capacityRps: 400,
  },
  storagePerGbMonth: 2, // ₹2 per GB-month
  dataTransferOutPerGb: 5, // ₹5 per GB
};

/**
 * Input validation bounds to protect against invalid/extreme hidden test cases.
 */
export const INPUT_LIMITS = {
  minUsers: 1,
  maxUsers: 1000000,
  minStorageGb: 0,
  maxStorageGb: 1000000,
  minDataOutGb: 0,
  maxDataOutGb: 1000000,
  minRps: 0,
  maxRps: 100000,
  hoursCount: 24,
  minSpikePercent: 0,
  maxSpikePercent: 300,
};

/**
 * Preset 24-hour traffic curves (requests per second, hour 00:00 to 23:00).
 */
export const WORKLOAD_TEMPLATES = [
  {
    id: 'college-erp',
    name: 'College ERP (ABES Portal)',
    description: 'Calm at night, heavy attendance & assignment spikes during 9 AM – 4 PM classes.',
    users: 800,
    storageGb: 150,
    dataOutGb: 200,
    osControlNeeded: false,
    dataOnCampus: true,
    sharedInstitution: false,
    hourlyRps: [
      12, 8, 6, 5, 6, 15, 35, 85, 190, 320, 290, 260,
      210, 275, 310, 280, 200, 130, 95, 80, 70, 55, 35, 20,
    ],
  },
  {
    id: 'food-delivery',
    name: 'Food Delivery Startup',
    description: 'Sharp lunch (12–2 PM) and dinner (7–10 PM) bursts with quiet mornings.',
    users: 450,
    storageGb: 80,
    dataOutGb: 350,
    osControlNeeded: false,
    dataOnCampus: false,
    sharedInstitution: false,
    hourlyRps: [
      25, 12, 8, 6, 8, 15, 25, 45, 70, 90, 140, 260,
      390, 340, 180, 95, 110, 160, 310, 460, 420, 290, 140, 60,
    ],
  },
  {
    id: 'edtech-live',
    name: 'EdTech Live Classes',
    description: 'Evening coaching peak (5–9 PM) with high outbound bandwidth.',
    users: 1200,
    storageGb: 500,
    dataOutGb: 900,
    osControlNeeded: true,
    dataOnCampus: false,
    sharedInstitution: false,
    hourlyRps: [
      18, 10, 8, 6, 8, 20, 45, 65, 85, 100, 110, 105,
      95, 110, 140, 210, 320, 480, 520, 490, 350, 190, 90, 40,
    ],
  },
  {
    id: 'internal-tool',
    name: 'Small Internal HR Tool',
    description: 'Low, steady daytime load for a 35-person team — great showcase for SaaS.',
    users: 35,
    storageGb: 40,
    dataOutGb: 30,
    osControlNeeded: false,
    dataOnCampus: false,
    sharedInstitution: false,
    hourlyRps: [
      2, 1, 1, 1, 1, 2, 4, 8, 18, 30, 35, 32,
      24, 30, 34, 32, 26, 16, 8, 5, 4, 3, 2, 2,
    ],
  },
  {
    id: 'consortium-lab',
    name: 'Inter-College Research Portal',
    description: 'Shared across multiple partner engineering colleges with moderate steady traffic.',
    users: 300,
    storageGb: 250,
    dataOutGb: 180,
    osControlNeeded: true,
    dataOnCampus: false,
    sharedInstitution: true,
    hourlyRps: [
      40, 35, 30, 30, 32, 38, 50, 75, 110, 140, 155, 150,
      135, 145, 155, 150, 125, 100, 85, 75, 65, 58, 50, 45,
    ],
  },
];

/**
 * Recommendation Engine Rules — exported here so the backend logic AND the
 * "How we decide" page always stay 100% in sync.
 */
export const DECISION_RULES = {
  serviceModel: [
    {
      id: 'S1',
      model: 'IaaS',
      condition: 'OS-level control is required (custom kernels, root access, system packages).',
      characteristic: 'On-demand self-service & full infrastructure control',
    },
    {
      id: 'S2',
      model: 'SaaS',
      condition:
        'No OS-level control, data does not need to stay on campus, and SaaS (₹150/user/mo) is the cheapest option among SaaS, PaaS, and on-demand IaaS.',
      characteristic: 'Measured per-user service with zero infrastructure management',
    },
    {
      id: 'S3',
      model: 'SaaS',
      condition:
        'No OS-level control, no on-campus mandate, small team (≤ 50 users), light peak traffic (≤ 100 req/s), and storage ≤ 100 GB.',
      characteristic: 'Turnkey subscription reduces operational burden for small teams',
    },
    {
      id: 'S4',
      model: 'PaaS',
      condition:
        'Default for all other custom apps without OS-level control requirements (balances cost, elasticity, and developer speed).',
      characteristic: 'Rapid elasticity & managed runtime (no VM patching)',
    },
  ],
  deploymentModel: [
    {
      id: 'D1',
      model: 'Hybrid',
      condition:
        'Data must stay on campus AND traffic is bursty (peak ÷ average req/s ≥ 2.5).',
      characteristic: 'Private data tier on campus + elastic public cloud for bursts',
    },
    {
      id: 'D2',
      model: 'Private',
      condition:
        'Data must stay on campus AND traffic is relatively steady (peak ÷ average req/s < 2.5).',
      characteristic: 'Dedicated on-campus infrastructure for residency & compliance',
    },
    {
      id: 'D3',
      model: 'Community',
      condition:
        'No on-campus lock-in, AND workload is shared across partner colleges/organisations (consortium).',
      characteristic: 'Shared governance and costs across similar institutions',
    },
    {
      id: 'D4',
      model: 'Public',
      condition:
        'No on-campus residency requirement and single-organisation workload.',
      characteristic: 'Broad network access, resource pooling, pay-as-you-go elasticity',
    },
  ],
};
