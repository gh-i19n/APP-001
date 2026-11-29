import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  ConvertOpenItemToRiskInput,
  OpenItemConversionResult,
  RiskItem,
} from "@eventorch/api/contracts/corporate-planning";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";
import { unwrapApiData as unwrap } from "@eventorch/api/responses";

export class RiskManagementPlanningService {
  constructor(private readonly http: HttpAdapter) {}

  async convertOpenItemToRisk(
    planId: string,
    input: ConvertOpenItemToRiskInput,
  ): Promise<OpenItemConversionResult> {
    const response = await this.http.post<
      ApiResponse<OpenItemConversionResult>
    >(
      `/api/v1/planning/plans/${planId}/open-items/${input.sourceType}/${input.sourceId}/convert-to-risk`,
      {
        riskDescription: input.riskDescription ?? null,
        likelihood: input.likelihood,
        impact: input.impact,
        mitigation: input.mitigation ?? null,
        linkedServiceIds: input.linkedServiceIds ?? null,
      },
    );
    return unwrap(response?.data, "Unable to convert open item to risk.");
  }

  async getOpenItemRiskConversions(
    planId: string,
  ): Promise<OpenItemConversionResult[]> {
    const response = await this.http.get<
      ApiResponse<OpenItemConversionResult[]>
    >(`/api/v1/planning/plans/${planId}/open-items/risk-conversions`);
    return unwrap(response?.data, "Unable to load converted open items.");
  }

  async getRiskItems(planId: string): Promise<RiskItem[]> {
    const response = await this.http.get<ApiResponse<RiskItem[]>>(
      `/api/v1/planning/plans/${planId}/risks`,
    );
    return unwrap(response?.data, "Unable to get risk items.");
  }
}
