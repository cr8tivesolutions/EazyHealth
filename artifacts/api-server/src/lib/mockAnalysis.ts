type ReportType = "blood_test" | "urinalysis" | "x_ray" | "ecg" | "malaria_test" | "typhoid_test" | "other";

interface AnalysisResult {
  summary: string;
  riskLevel: "low" | "moderate" | "high";
  findings: string[];
  recommendations: string[];
  disclaimer: string;
}

const DISCLAIMER =
  "EazyHealth is not a diagnostic tool. We provide guidance, not emergency care. Always consult a qualified health professional for medical advice and treatment.";

const MOCK_ANALYSES: Record<ReportType, AnalysisResult[]> = {
  blood_test: [
    {
      summary: "Your blood test results appear generally within normal range. A few values may warrant follow-up with your doctor.",
      riskLevel: "low",
      findings: [
        "Haemoglobin levels appear adequate",
        "White blood cell count is within normal limits",
        "Platelet count looks normal",
        "Blood glucose appears within acceptable range",
      ],
      recommendations: [
        "Share these results with your doctor for proper interpretation",
        "Stay hydrated and maintain a balanced diet",
        "Schedule a follow-up if you have any symptoms",
        "Avoid self-medicating based on this summary",
      ],
      disclaimer: DISCLAIMER,
    },
    {
      summary: "Some values in your blood test are outside the expected range and may need medical attention.",
      riskLevel: "moderate",
      findings: [
        "Haemoglobin may be slightly low — possible anaemia",
        "White blood cell count slightly elevated — possible infection",
        "Platelet count within normal range",
        "ESR (Erythrocyte Sedimentation Rate) slightly raised",
      ],
      recommendations: [
        "See your doctor promptly to review these results",
        "Increase iron-rich foods: beans, ugwu, red meat",
        "Rest well and monitor for fever or fatigue",
        "Do not take any medication without prescription",
      ],
      disclaimer: DISCLAIMER,
    },
  ],
  malaria_test: [
    {
      summary: "Malaria parasite was detected in your test. This requires prompt medical treatment.",
      riskLevel: "high",
      findings: [
        "Malaria parasite (Plasmodium) detected",
        "Parasite density: moderate",
        "Temperature may be elevated — indicates active infection",
        "Packed Cell Volume (PCV) may require monitoring",
      ],
      recommendations: [
        "See a doctor or chemist immediately for anti-malaria treatment",
        "Complete the full course of prescribed medication",
        "Stay hydrated — drink ORS or water regularly",
        "Rest in a cool environment and use mosquito nets going forward",
        "Do not share or use leftover malaria drugs",
      ],
      disclaimer: DISCLAIMER,
    },
  ],
  typhoid_test: [
    {
      summary: "Typhoid antibodies detected at elevated levels. Please see a doctor for treatment.",
      riskLevel: "high",
      findings: [
        "Widal test shows H and O antigens at significant titres",
        "Salmonella typhi antibodies elevated",
        "Suggestive of active or recent typhoid infection",
      ],
      recommendations: [
        "Visit a healthcare provider immediately for antibiotic prescription",
        "Drink only clean, boiled, or bottled water",
        "Wash hands frequently, especially before eating",
        "Avoid street food during treatment",
        "Complete the full antibiotic course — do not stop early",
      ],
      disclaimer: DISCLAIMER,
    },
  ],
  urinalysis: [
    {
      summary: "Your urine test results show some minor abnormalities that should be discussed with a doctor.",
      riskLevel: "moderate",
      findings: [
        "Protein trace detected — may indicate mild kidney irritation",
        "Leucocytes slightly elevated — possible urinary tract infection",
        "pH within normal range",
        "No blood detected in urine",
      ],
      recommendations: [
        "Drink plenty of clean water daily (at least 8 glasses)",
        "See a doctor to rule out urinary tract infection",
        "Avoid holding urine for long periods",
        "Monitor for burning sensation when urinating",
      ],
      disclaimer: DISCLAIMER,
    },
  ],
  x_ray: [
    {
      summary: "Your X-ray has been uploaded. A qualified radiologist or doctor should interpret the images.",
      riskLevel: "low",
      findings: [
        "Image received and reviewed for basic indicators",
        "No obvious fractures detected from general review",
        "Lung fields appear clear on initial inspection",
        "Further professional review is strongly recommended",
      ],
      recommendations: [
        "Show this X-ray to a qualified doctor or radiologist",
        "Describe any pain or symptoms you are experiencing",
        "Do not discard this X-ray — keep it for future reference",
        "Follow your doctor's advice on further imaging if needed",
      ],
      disclaimer: DISCLAIMER,
    },
  ],
  ecg: [
    {
      summary: "Your ECG has been uploaded. Heart rhythm interpretation requires a qualified cardiologist or doctor.",
      riskLevel: "moderate",
      findings: [
        "ECG trace received",
        "Preliminary review indicates regular rhythm",
        "No obvious ST-segment elevation detected",
        "Detailed interpretation requires medical expertise",
      ],
      recommendations: [
        "Present this ECG to a cardiologist or your doctor immediately",
        "If you have chest pain, shortness of breath, or palpitations — go to the hospital now",
        "Avoid strenuous activity until cleared by a doctor",
        "Mention all medications you are currently taking to your doctor",
      ],
      disclaimer: DISCLAIMER,
    },
  ],
  other: [
    {
      summary: "Your medical report has been received. Please consult a qualified health professional for accurate interpretation.",
      riskLevel: "low",
      findings: [
        "Report uploaded successfully",
        "Document reviewed for general indicators",
        "Specific analysis requires professional interpretation",
      ],
      recommendations: [
        "Take this report to your doctor or specialist",
        "Describe any symptoms you are currently experiencing",
        "Keep a copy of this report for your health records",
        "Follow up regularly with your healthcare provider",
      ],
      disclaimer: DISCLAIMER,
    },
  ],
};

export function generateMockAnalysis(reportType: ReportType): AnalysisResult {
  const analyses = MOCK_ANALYSES[reportType] || MOCK_ANALYSES["other"];
  const result = analyses[Math.floor(Math.random() * analyses.length)];
  return result!;
}
