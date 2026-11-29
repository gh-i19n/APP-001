import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";
import type { ProcurementWorkspace } from "@eventorch/api/contracts/procurement";
import { unwrapApiData as unwrap } from "@eventorch/api/responses";

export class ProcurementPlanningService {
  constructor(private readonly http: HttpAdapter) {}

  /** Loads RFPs, vendor shortlists, and proposal decisions for the event. */
  async getProcurementWorkspace(
    eventId: string,
  ): Promise<ProcurementWorkspace> {
    const response = await this.http.get<ApiResponse<ProcurementWorkspace>>(
      `/api/v1/events/${eventId}/coordination/procurement`,
    );
    return unwrap(response?.data, "Unable to load vendor procurement.");
  }

  /** Prepares an RFP draft beneath one package service need. */
  async createProcurementRfp(
    eventId: string,
    packageId: string,
    engagementId: string,
    input: {
      readonly title: string;
      readonly scope: string;
      readonly evaluationCriteria: string;
      readonly responseDeadline?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/packages/${packageId}/service-needs/${engagementId}/rfps`,
      input,
    );
    return unwrap(response?.data, "Unable to prepare the RFP.");
  }

  /** Revises an RFP while it remains a private draft. */
  async updateProcurementRfp(
    eventId: string,
    rfpId: string,
    input: {
      readonly title: string;
      readonly scope: string;
      readonly evaluationCriteria: string;
      readonly responseDeadline?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}`,
      input,
    );
    return unwrap(response?.data, "Unable to update the RFP.");
  }

  /** Adds a provider-directory vendor to an RFP shortlist. */
  async shortlistRfpVendor(
    eventId: string,
    rfpId: string,
    providerId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates`,
      { providerId },
    );
    return unwrap(response?.data, "Unable to shortlist the vendor.");
  }

  /** Removes a supplier from the shortlist before an invitation is sent. */
  async removeShortlistedRfpVendor(
    eventId: string,
    rfpId: string,
    candidateId: string,
  ): Promise<void> {
    await this.http.delete(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates/${candidateId}`,
    );
  }

  /** Gives an unanswered RFP a new future response deadline. */
  async extendProcurementRfpDeadline(
    eventId: string,
    rfpId: string,
    responseDeadline: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/response-deadline`,
      { responseDeadline },
    );
    return unwrap(response?.data, "Unable to extend the RFP deadline.");
  }

  /** Opens a prepared RFP for per-supplier invitations. */
  async issueProcurementRfp(
    eventId: string,
    rfpId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/issue`,
      {},
    );
    return unwrap(response?.data, "Unable to issue the RFP.");
  }

  async inviteRfpCandidate(
    eventId: string,
    rfpId: string,
    candidateId: string,
    recipientEmail: string,
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates/${candidateId}/invite`,
      { recipientEmail },
    );
    unwrap(response?.data, "Unable to send quote request.");
  }

  async revokeRfpCandidateInvitation(
    eventId: string,
    rfpId: string,
    candidateId: string,
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates/${candidateId}/revoke-invitation`,
      {},
    );
    unwrap(response?.data, "Unable to revoke supplier access.");
  }

  /** Records a proposal received from one invited vendor. */
  async recordRfpProposal(
    eventId: string,
    rfpId: string,
    candidateId: string,
    input: {
      readonly amount: number;
      readonly currency: string;
      readonly deliverySummary: string;
      readonly terms?: string;
      readonly validUntil?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates/${candidateId}/proposal`,
      input,
    );
    return unwrap(response?.data, "Unable to record the vendor proposal.");
  }

  /** Marks one proposal as the planner's preferred recommendation. */
  async recommendRfpProposal(
    eventId: string,
    rfpId: string,
    proposalId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/proposals/${proposalId}/recommend`,
      {},
    );
    return unwrap(response?.data, "Unable to recommend the proposal.");
  }

  /** Returns an internal award recommendation without changing supplier quotes. */
  async returnRfpRecommendation(
    eventId: string,
    rfpId: string,
    reason: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/return-recommendation`,
      { reason },
    );
    return unwrap(
      response?.data,
      "Unable to return the supplier recommendation.",
    );
  }

  /** Awards the approved proposal and binds its vendor to the service need. */
  async awardRfpProposal(
    eventId: string,
    rfpId: string,
    proposalId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/proposals/${proposalId}/award`,
      {},
    );
    return unwrap(response?.data, "Unable to award the proposal.");
  }

  async submitDirectBooking(
    eventId: string,
    packageId: string,
    engagementId: string,
    providerName: string,
    amount: number,
    offer: File,
  ): Promise<{ readonly id: string }> {
    const form = new FormData();
    form.append("providerName", providerName);
    form.append("amount", String(amount));
    form.append("offer", offer);
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/direct-booking/submit`,
      form,
    );
    return unwrap(response?.data, "Unable to submit the direct booking.");
  }

  async decideDirectBooking(
    eventId: string,
    packageId: string,
    engagementId: string,
    approved: boolean,
    reason: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/direct-booking/decision`,
      { approved, reason },
    );
    return unwrap(response?.data, "Unable to review the direct booking.");
  }

  async confirmDirectBooking(
    eventId: string,
    packageId: string,
    engagementId: string,
    reference: string,
    agreement: File,
  ): Promise<{ readonly id: string }> {
    const form = new FormData();
    form.append("reference", reference);
    form.append("agreement", agreement);
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/direct-booking/confirm`,
      form,
    );
    return unwrap(response?.data, "Unable to confirm the direct booking.");
  }
}
