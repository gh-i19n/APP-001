import { formatViewerDate } from "@eventorch/ui/lib/utils/date-time";
import type { VenueRequirements } from "./types";
import { VENUE_TYPE_LABELS } from "./types";

function formatDate(iso: string): string {
  return (
    formatViewerDate(iso, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }) ?? iso
  );
}

function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

function twoWeeksFromNow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return formatDate(d.toISOString());
}

export function generateRfpDocument(req: VenueRequirements): string {
  const venueTypeList = req.venueTypes
    .map((t) => VENUE_TYPE_LABELS[t])
    .join(", ");

  const capacityLine = `Minimum capacity for ${req.estimatedAttendance.toLocaleString()} delegates (plenary configuration).`;

  const breakoutLine = req.breakoutRoomsNeeded
    ? `Breakout rooms: ${req.breakoutRoomCount} rooms required in addition to the main plenary space.`
    : "No dedicated breakout rooms required.";

  const cateringLine = req.cateringRequired
    ? "Catering: In-house or approved catering supplier required. Please include menus and pricing for all-day delegate packages."
    : "Catering: Not required from venue (managed separately).";

  const accommodationLine = req.accommodationRequired
    ? "Accommodation: Block bedroom allocation required. Please provide bedroom rates and room block terms."
    : "Accommodation: Not required as part of this proposal.";

  const avLine = req.avEquipmentRequired
    ? "AV & Technical: In-house AV equipment required. Please list standard AV inclusions and uplift options."
    : "AV & Technical: Not required from venue (managed separately).";

  const accessibilitySection =
    req.accessibilityRequirements.trim().length > 0
      ? `\nACCESSIBILITY & SPECIAL REQUIREMENTS\n${req.accessibilityRequirements}`
      : "";

  const additionalSection =
    req.additionalNotes.trim().length > 0
      ? `\nADDITIONAL INFORMATION\n${req.additionalNotes}`
      : "";

  return `REQUEST FOR PROPOSAL — VENUE SERVICES
========================================

EVENT OVERVIEW
--------------
Event Type:            ${req.eventType}
Expected Attendance:   ${req.estimatedAttendance.toLocaleString()} delegates
Event Dates:           ${formatDate(req.startDate)} – ${formatDate(req.endDate)}
Preferred Location:    ${req.preferredLocation}

BUDGET
------
Venue Hire Budget:     ${formatCurrency(req.budgetMin)} – ${formatCurrency(req.budgetMax)}
(Inclusive of room hire only; catering and accommodation quoted separately unless indicated below)

VENUE REQUIREMENTS
------------------
Preferred Venue Types: ${venueTypeList}
${capacityLine}
${breakoutLine}
${cateringLine}
${accommodationLine}
${avLine}
${accessibilitySection}${additionalSection}

PROPOSAL SUBMISSION
-------------------
Please submit your proposal by ${twoWeeksFromNow()}.

Your proposal must include:
• Venue layout options and capacity configurations
• Day delegate rate (DDR) and 24-hour delegate rate (if applicable)
• Itemised pricing for all hire elements
• Confirmation of your availability for the dates above
• Terms and conditions, including cancellation/attrition policy
• Any current promotional rates or value-adds

Please send proposals to the planning lead using the contact information provided in the covering email.
`.trimStart();
}
