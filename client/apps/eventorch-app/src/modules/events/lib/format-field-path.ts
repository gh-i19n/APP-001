const knownLabels: Record<string, string> = {
  'eventIdentity.eventName': 'Event name',
  'eventIdentity.hostOrganisation': 'Host organisation',
  'eventIdentity.dates': 'Event dates',
  'eventIdentity.duration': 'Event duration',
  'eventIdentity.eventType': 'Event type',
  'eventIdentity.timezone': 'Timezone',
  'objectives.primaryObjective': 'Primary objective',
  'objectives.kpis': 'Success KPIs',
  'audience.expectedAttendance': 'Expected attendance',
  'audience.audienceProfile': 'Audience profile',
  'audience.audienceSegments': 'Audience segments',
  'venueAndSpaces.venueName': 'Venue name',
  'venueAndSpaces.venueAddress': 'Venue address',
  'venueAndSpaces.city': 'City',
  'venueAndSpaces.requiredSpaces': 'Required spaces',
  'venueAndSpaces.capacity': 'Venue capacity',
  'venueAndSpaces.isConfirmed': 'Venue confirmed',
  'programme.format': 'Programme format',
  'programme.sessions': 'Programme sessions',
  'programme.speakers': 'Confirmed speakers',
  'budget.total': 'Total budget',
  'budget.currency': 'Budget currency',
  'budget.categories': 'Budget categories',
  'communications.channels': 'Communication channels',
  'registration.platform': 'Registration platform',
  'registration.expectedRegistrations': 'Expected registrations',
  'accommodation.roomsRequired': 'Rooms required',
  'accommodation.preferredHotel': 'Preferred hotel',
  'transportAndLogistics.requiresAirportTransfers': 'Airport transfers',
  'transportAndLogistics.requiresShuttleService': 'Shuttle service',
  'sustainability.hasSustainabilityPolicy': 'Sustainability policy',
  'complianceAndGovernance.requiresRiskAssessment': 'Risk assessment',
  'catering.style': 'Catering style',
  'accessibilityAndInclusion.hasWheelchairAccess': 'Wheelchair access',
};

const sectionLabels: Record<string, string> = {
  eventIdentity: 'Event identity',
  objectives: 'Objectives',
  audience: 'Audience',
  venueAndSpaces: 'Venue & spaces',
  programme: 'Programme',
  budget: 'Budget',
  services: 'Services',
  communications: 'Communications',
  registration: 'Registration',
  catering: 'Catering',
  accommodation: 'Accommodation',
  transportAndLogistics: 'Transport & logistics',
  avProductionAndTechnology: 'AV & production',
  brandingAndSignage: 'Branding & signage',
  sustainability: 'Sustainability',
  complianceAndGovernance: 'Compliance & governance',
};

export function formatFieldPath(path: string): string {
  const known = knownLabels[path];
  if (known) return known;

  const dotIndex = path.indexOf('.');
  if (dotIndex > 0) {
    const section = path.slice(0, dotIndex);
    const rest = path.slice(dotIndex + 1);
    const sectionLabel = sectionLabels[section] ?? section;
    return `${sectionLabel} — ${humaniseKey(rest)}`;
  }

  return humaniseKey(path);
}

export function serviceFieldPathLabel(
  path: string,
  serviceName?: string | null,
): string {
  const match = path.match(/^services\[(.+?)\]\.(.+)$/);
  if (!match) return formatFieldPath(path);

  const [, serviceRef, field] = match;
  const prefix = serviceName
    ? `${serviceName}`
    : `${humaniseKey(serviceRef)}`;
  return `${prefix} — ${humaniseKey(field)}`;
}

function humaniseKey(key: string): string {
  const cleaned = key
    .replace(/\[\d+\]/g, '')
    .replace(/\[\]/g, '');
  const parts = cleaned.split('.').filter(Boolean);
  if (parts.length === 0) return key;
  return parts
    .map((part) =>
      part
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (c) => c.toUpperCase())
        .replace(/_/g, ' ')
        .trim(),
    )
    .join(' \u00b7 ');
}
