export type TriagePriority = "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY";

import type { MonthlyReportMetrics } from "@/lib/reports";

export interface MonthlyAIReportResult {
  executiveSummary: string;
  keyFindings: string[];
  topIssueInsight: string;
  technicianHighlight: string;
  recommendations: string[];
  source: "gemini" | "fallback";
}

export interface AnalyzeComplaintInput {
  title: string;
  description: string;
  categories: { id: string; name: string }[];
  recentComplaints: {
    id: string;
    title: string;
    description: string;
    unitNumber: string;
  }[];
}

export interface AnalyzeComplaintResult {
  suggestedCategory: string;
  suggestedPriority: TriagePriority;
  issueSummary: string;
  assignedTeam: string;
  suggestedResponse: string;
  troubleshootingSteps: string[];
  isDuplicate: boolean;
  duplicateOfId: string | null;
}

const VALID_PRIORITIES: readonly TriagePriority[] = ["LOW", "MEDIUM", "HIGH", "EMERGENCY"];

interface CategoryRule {
  category: string;
  team: string;
  keywords: string[];
  steps: string[];
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: "Plumbing",
    team: "Plumbing",
    keywords: [
      "water", "leak", "pipe", "drain", "sink", "toilet", "flush", "faucet", "tap", "flood", "sewage", "geyser",
      "পানি", "লিক", "পাইপ", "কল", "টয়লেট", "বাথরুম", "ড্রেন", "বেসিন", "ফ্লাশ",
    ],
    steps: [
      "Shut off local water valve.",
      "Inspect joints, seals, and supply lines.",
      "Replace faulty fittings and test flow.",
    ],
  },
  {
    category: "Electrical",
    team: "Electrical",
    keywords: [
      "electric", "power", "spark", "short circuit", "circuit", "breaker", "fuse", "light", "bulb", "switch", "socket", "outlet", "wiring", "voltage", "generator",
      "বিদ্যুৎ", "কারেন্ট", "বাত্তি", "লাইট", "সুইচ", "সকেট", "শর্ট সার্কিট", "তার", "ফ্যান", "জেনারেটর",
    ],
    steps: [
      "Switch off the circuit breaker.",
      "Test voltage at switch or outlet.",
      "Replace damaged part and verify load.",
    ],
  },
  {
    category: "HVAC/AC",
    team: "HVAC/AC",
    keywords: [
      "ac", "air condition", "hvac", "cooling", "heating", "thermostat", "vent", "compressor", "refrigerant", "filter",
      "এসি", "ঠান্ডা", "গরম", "বাতাস", "কম্প্রেসার",
    ],
    steps: [
      "Clean air filter and drain line.",
      "Check thermostat and power supply.",
      "Verify compressor operation and cooling.",
    ],
  },
  {
    category: "Appliance",
    team: "Appliance",
    keywords: [
      "appliance", "fridge", "refrigerator", "oven", "stove", "burner", "microwave", "washing machine", "washer", "dryer", "geyser", "heater", "elevator", "lift", "stuck", "cabin", "lift door",
      "লিফট", "আটকে", "গিজার", "ফ্রিজ", "চুলা", "ওভেন",
    ],
    steps: [
      "Disconnect power before inspection.",
      "Check controls, sensors, or motor.",
      "Repair component and run test cycle.",
    ],
  },
  {
    category: "Carpentry",
    team: "Carpentry",
    keywords: [
      "door", "window", "lock", "hinge", "cabinet", "wood", "drawer", "handle", "glass", "latch",
      "দরজা", "জানালা", "তালা", "কাঠ", "কেবিনেট", "হ্যান্ডেল", "ছিটকিনি",
    ],
    steps: [
      "Check frame, hinges, and lock alignment.",
      "Tighten or replace worn hardware.",
      "Test smooth closing and locking.",
    ],
  },
  {
    category: "Cleaning/Pest",
    team: "Cleaning",
    keywords: [
      "clean", "garbage", "trash", "waste", "smell", "odor", "pest", "cockroach", "rat", "rodent", "mosquito", "termite", "ant", "stain", "corridor", "stair",
      "ময়লা", "পরিষ্কার", "আবর্জনা", "দুর্গন্ধ", "তেলাপোকা", "মশা", "ইঁদুর", "পোকা",
    ],
    steps: [
      "Clear waste from affected area.",
      "Sanitize and deodorize surfaces.",
      "Apply pest treatment if needed.",
    ],
  },
  {
    category: "Structural",
    team: "Structural",
    keywords: [
      "wall", "ceiling", "roof", "floor", "tile", "crack", "damp", "seepage", "plaster", "paint", "concrete", "balcony", "railing",
      "দেয়াল", "ছাদ", "মেঝে", "টাইলস", "ফাটল", "ড্যাম্প", "প্লাস্টার", "রং",
    ],
    steps: [
      "Inspect surface and moisture source.",
      "Remove loose plaster or damaged tile.",
      "Patch, seal, and refinish area.",
    ],
  },
];

const EMERGENCY_KEYWORDS = [
  "burst", "flood", "flooding", "gas leak", "gas smell", "fire", "smoke", "spark", "sparking", "short circuit",
  "electrocut", "stuck in elevator", "stuck in lift", "trapped", "collapse", "explosion", "live wire",
  "আগুন", "ধোঁয়া", "গ্যাস লিক", "গ্যাস", "শর্ট সার্কিট", "লিফটে আটকে", "পাইপ ফেটে", "বন্যা", "স্পার্ক",
];

const HIGH_KEYWORDS = [
  "no water", "no power", "power outage", "blackout", "overflow", "sewage", "broken lock", "main door",
  "ceiling leak", "heavy leak", "elevator not working", "lift not working", "ac not cooling", "urgent",
  "পানি নেই", "কারেন্ট নেই", "বিদ্যুৎ নেই", "জরুরি", "লিফট নষ্ট", "তালা ভাঙা", "ছাদ থেকে পানি",
];

const LOW_KEYWORDS = [
  "paint", "scratch", "minor", "squeak", "loose handle", "touch up", "cosmetic", "bulb",
  "রং", "সামান্য", "দাগ",
];

function tokenize(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  return new Set(cleaned);
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function matchAvailableCategory(suggested: string, available: { id: string; name: string }[]): string {
  if (available.length === 0) return suggested;
  const lower = suggested.toLowerCase();
  const exact = available.find((c) => c.name.toLowerCase() === lower);
  if (exact) return exact.name;
  const partial = available.find(
    (c) => c.name.toLowerCase().includes(lower) || lower.includes(c.name.toLowerCase()),
  );
  return partial ? partial.name : suggested;
}

function runFallbackAnalyzer(input: AnalyzeComplaintInput): AnalyzeComplaintResult {
  const combined = `${input.title} ${input.description}`.toLowerCase();

  let bestRule: CategoryRule | null = null;
  let bestScore = 0;
  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (combined.includes(kw.toLowerCase())) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  const baseCategory = bestRule ? bestRule.category : "General";
  const suggestedCategory = matchAvailableCategory(baseCategory, input.categories);
  const assignedTeam = bestRule ? bestRule.team : "General";
  const troubleshootingSteps = bestRule
    ? bestRule.steps
    : [
        "Inspect reported location on site.",
        "Repair or replace faulty part.",
        "Confirm working state with resident.",
      ];

  let suggestedPriority: TriagePriority = "MEDIUM";
  if (EMERGENCY_KEYWORDS.some((kw) => combined.includes(kw))) {
    suggestedPriority = "EMERGENCY";
  } else if (HIGH_KEYWORDS.some((kw) => combined.includes(kw))) {
    suggestedPriority = "HIGH";
  } else if (LOW_KEYWORDS.some((kw) => combined.includes(kw))) {
    suggestedPriority = "LOW";
  }

  let duplicateOfId: string | null = null;
  let bestSim = 0;
  const fullText = `${input.title} ${input.description}`;
  for (const recent of input.recentComplaints) {
    const sim = jaccardSimilarity(fullText, `${recent.title} ${recent.description}`);
    if (sim > bestSim) {
      bestSim = sim;
      duplicateOfId = recent.id;
    }
  }
  const isDuplicate = bestSim >= 0.35 && duplicateOfId !== null;
  if (!isDuplicate) duplicateOfId = null;

  const trimmedTitle = input.title.trim();
  const issueSummary = `${suggestedPriority} priority ${suggestedCategory.toLowerCase()} issue reported: "${trimmedTitle}". Routed to ${assignedTeam}.`;

  const suggestedResponse =
    suggestedPriority === "EMERGENCY"
      ? `We have received your emergency report regarding "${trimmedTitle}" and alerted our ${assignedTeam} for immediate dispatch. Please stay clear of any hazard.`
      : `Thank you for reporting "${trimmedTitle}". Your request has been categorized under ${suggestedCategory} (${suggestedPriority} priority) and routed to our ${assignedTeam}.`;

  return {
    suggestedCategory,
    suggestedPriority,
    issueSummary,
    assignedTeam,
    suggestedResponse,
    troubleshootingSteps,
    isDuplicate,
    duplicateOfId,
  };
}

export async function analyzeComplaint(input: AnalyzeComplaintInput): Promise<AnalyzeComplaintResult> {
  const fallback = runFallbackAnalyzer(input);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return fallback;
  }

  try {
    const categoryNames =
      input.categories.length > 0
        ? input.categories.map((c) => c.name).join(", ")
        : "Plumbing, Electrical, Carpentry, HVAC/AC, Appliance, Cleaning/Pest, Structural, General";

    const recentList =
      input.recentComplaints.length > 0
        ? input.recentComplaints
            .slice(0, 15)
            .map((r) => `- ID: "${r.id}" (Unit ${r.unitNumber}): ${r.title}: ${r.description.slice(0, 140)}`)
            .join("\n")
        : "None";

    const prompt = `You are an AI maintenance triage engine for a property management platform called Fixora.
The complaint may be written in English, Bangla (বাংলা), or Banglish. Respond with clean English JSON fields.

Available categories: [${categoryNames}]

Recent open complaints in the same building (last 7 days):
${recentList}

New complaint to analyze:
Title: ${input.title}
Description: ${input.description}

Return strictly valid JSON with this exact shape:
{
  "suggestedCategory": "Closest category name from Available categories",
  "suggestedPriority": "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY",
  "issueSummary": "Short 1-sentence summary",
  "assignedTeam": "Short 1-2 word trade name like Plumbing, Electrical, Carpentry, HVAC/AC",
  "suggestedResponse": "Short polite acknowledgement",
  "troubleshootingSteps": ["Short step under 8 words", "Short step under 8 words", "Short step under 8 words"],
  "isDuplicate": boolean,
  "duplicateOfId": "matching complaint ID from Recent open complaints if isDuplicate is true, otherwise null"
}

Rules:
- Keep troubleshootingSteps to at most 3 ultra-short steps (under 8 words each).
- Keep assignedTeam to a short trade name only (no long phrases like "Team").
- Use EMERGENCY for life/property hazards (water pipe burst, flooding, gas leak, fire/smoke, electrical sparks/short circuit, person stuck in elevator).
- Use HIGH for major service outages (no water, power outage, broken main lock, elevator out of service, severe leak).
- Flag isDuplicate=true only if the new complaint clearly describes the same physical incident as one of the recent open complaints.`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      },
    );

    clearTimeout(timeout);

    if (!response.ok) {
      return fallback;
    }

    const payload = await response.json();
    const rawText: unknown = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== "string" || !rawText.trim()) {
      return fallback;
    }

    const parsed = JSON.parse(rawText);

    const suggestedCategory =
      typeof parsed?.suggestedCategory === "string" && parsed.suggestedCategory.trim()
        ? matchAvailableCategory(parsed.suggestedCategory.trim(), input.categories)
        : fallback.suggestedCategory;

    const suggestedPriority: TriagePriority = VALID_PRIORITIES.includes(parsed?.suggestedPriority)
      ? parsed.suggestedPriority
      : fallback.suggestedPriority;

    const issueSummary =
      typeof parsed?.issueSummary === "string" && parsed.issueSummary.trim()
        ? parsed.issueSummary.trim()
        : fallback.issueSummary;

    const assignedTeam =
      typeof parsed?.assignedTeam === "string" && parsed.assignedTeam.trim()
        ? parsed.assignedTeam.trim()
        : fallback.assignedTeam;

    const suggestedResponse =
      typeof parsed?.suggestedResponse === "string" && parsed.suggestedResponse.trim()
        ? parsed.suggestedResponse.trim()
        : fallback.suggestedResponse;

    const troubleshootingSteps =
      Array.isArray(parsed?.troubleshootingSteps) && parsed.troubleshootingSteps.length > 0
        ? parsed.troubleshootingSteps.map((s: unknown) => String(s ?? "").trim()).filter(Boolean).slice(0, 3)
        : fallback.troubleshootingSteps;

    const validIds = new Set(input.recentComplaints.map((r) => r.id));
    const candidateDupId =
      typeof parsed?.duplicateOfId === "string" && validIds.has(parsed.duplicateOfId)
        ? parsed.duplicateOfId
        : null;
    const isDuplicate = Boolean(parsed?.isDuplicate) && candidateDupId !== null;

    return {
      suggestedCategory,
      suggestedPriority,
      issueSummary,
      assignedTeam,
      suggestedResponse,
      troubleshootingSteps: troubleshootingSteps.length > 0 ? troubleshootingSteps : fallback.troubleshootingSteps,
      isDuplicate,
      duplicateOfId: isDuplicate ? candidateDupId : null,
    };
  } catch {
    return fallback;
  }
}

function buildFallbackMonthlyReport(
  metrics: MonthlyReportMetrics,
  customFocus?: string,
): MonthlyAIReportResult {
  const { summary, byCategory, technicianPerformance, periodLabel, buildingName } = metrics;
  const topCat = byCategory[0];
  const topTech = technicianPerformance[0];

  if (summary.totalComplaints === 0) {
    return {
      executiveSummary: `No maintenance tickets were logged for ${buildingName} in ${periodLabel}.`,
      keyFindings: [
        `0 tickets opened across ${buildingName}.`,
        "No urgent or overdue maintenance backlog.",
        "Operations stayed completely clear all month.",
      ],
      topIssueInsight: "",
      technicianHighlight: "",
      recommendations: [
        "Run routine preventive checks on plumbing and power.",
        "Verify all resident unit assignments stay current.",
      ],
      source: "fallback",
    };
  }

  const avgText =
    summary.avgResolutionHours !== null
      ? ` in ${summary.avgResolutionHours}h average`
      : "";

  const executiveSummary = `${buildingName} logged ${summary.totalComplaints} tickets in ${periodLabel} with a ${summary.resolutionRate}% resolution rate${avgText}.${
    customFocus ? ` Focus: ${customFocus}.` : ""
  }`;

  const keyFindings: string[] = [
    `${summary.resolvedCount} resolved and ${summary.openCount} still open.`,
    topCat
      ? `${topCat.categoryName} led volume with ${topCat.count} tickets (${topCat.percentage}%).`
      : "Issues were spread evenly across categories.",
    summary.emergencyCount > 0
      ? `${summary.emergencyCount} emergency and ${metrics.byPriority.HIGH} high priority tickets logged.`
      : topTech
        ? `${topTech.name} completed ${topTech.completedCount} of ${topTech.totalAssigned} jobs.`
        : `0 emergency incidents and ${summary.duplicateCount} AI duplicates flagged.`,
  ];

  const recommendations: string[] = [
    topCat
      ? `Inspect ${topCat.categoryName.toLowerCase()} systems to cut repeat tickets.`
      : "Schedule monthly preventive checks on shared utilities.",
    summary.openCount > 0
      ? `Clear ${summary.openCount} open tickets starting with pending triage.`
      : "Prompt residents to confirm completed repairs.",
  ];

  return {
    executiveSummary,
    keyFindings: keyFindings.slice(0, 3),
    topIssueInsight: "",
    technicianHighlight: "",
    recommendations: recommendations.slice(0, 2),
    source: "fallback",
  };
}

export async function generateMonthlyAIReport(
  metrics: MonthlyReportMetrics,
  customFocus?: string,
): Promise<MonthlyAIReportResult> {
  const trimmedFocus = typeof customFocus === "string" && customFocus.trim() ? customFocus.trim() : undefined;
  const fallback = buildFallbackMonthlyReport(metrics, trimmedFocus);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return fallback;
  }

  try {
    const prompt = `You are a concise maintenance analyst for Fixora.
Summarize these monthly metrics in ultra-short English with ZERO em-dashes:

Period: ${metrics.periodLabel} (${metrics.month})
Scope: ${metrics.buildingName}
Summary: ${JSON.stringify(metrics.summary)}
By Category: ${JSON.stringify(metrics.byCategory)}
By Status: ${JSON.stringify(metrics.byStatus)}
By Priority: ${JSON.stringify(metrics.byPriority)}
Technicians: ${JSON.stringify(metrics.technicianPerformance)}
Custom Focus: ${trimmedFocus ?? "None"}

Return strictly valid JSON:
{
  "executiveSummary": "Max 1 short sentence citing exact numbers.",
  "keyFindings": ["Under 12 words", "Under 12 words", "Under 12 words"],
  "recommendations": ["Short action item", "Short action item"]
}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.25,
          },
        }),
      },
    );

    clearTimeout(timeout);

    if (!response.ok) {
      return fallback;
    }

    const payload = await response.json();
    const rawText: unknown = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== "string" || !rawText.trim()) {
      return fallback;
    }

    const parsed = JSON.parse(rawText);

    const executiveSummary =
      typeof parsed?.executiveSummary === "string" && parsed.executiveSummary.trim()
        ? parsed.executiveSummary.trim()
        : fallback.executiveSummary;

    const keyFindings =
      Array.isArray(parsed?.keyFindings) && parsed.keyFindings.length > 0
        ? parsed.keyFindings.map((s: unknown) => String(s ?? "").trim()).filter(Boolean).slice(0, 3)
        : fallback.keyFindings;

    const recommendations =
      Array.isArray(parsed?.recommendations) && parsed.recommendations.length > 0
        ? parsed.recommendations.map((s: unknown) => String(s ?? "").trim()).filter(Boolean).slice(0, 2)
        : fallback.recommendations;

    return {
      executiveSummary,
      keyFindings: keyFindings.length > 0 ? keyFindings : fallback.keyFindings,
      topIssueInsight: "",
      technicianHighlight: "",
      recommendations: recommendations.length > 0 ? recommendations : fallback.recommendations,
      source: "gemini",
    };
  } catch {
    return fallback;
  }
}
