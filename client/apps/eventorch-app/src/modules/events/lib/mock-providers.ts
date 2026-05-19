import type {
  EventType,
  ProviderApiItem,
  ProviderCategory,
} from "../types/orchestration";
import { providerCategoryLabels } from "../types/orchestration";

const MOCK_ORGANIZATION_ID = "00000000-0000-4000-8000-000000000000";

const mockProviders: readonly ProviderApiItem[] = [
  {
    id: "mock-provider-venue-001",
    name: "Atlas Venue Operations",
    category: "VENUE",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,PRODUCT_LAUNCH,WORKSHOP",
    location: "Austin, TX",
    contactEmail: "ops@atlasvenue.example",
    contactPhone: "+1 512 555 0101",
    description:
      "Venue access, floor plans, load-in coordination, and site readiness support.",
    website: "https://atlasvenue.example",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-av-002",
    name: "SignalHouse AV",
    category: "AUDIO_VISUAL",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,TRAINING_BOOTCAMP,PRODUCT_LAUNCH",
    location: "Dallas, TX",
    contactEmail: "bookings@signalhouse.example",
    contactPhone: "+1 214 555 0102",
    description:
      "Audio, lighting, projection, recording, and livestream production.",
    website: "https://signalhouse.example",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-catering-003",
    name: "Harvest Table Catering",
    category: "CATERING",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,WEDDING,WORKSHOP",
    location: "Houston, TX",
    contactEmail: "events@harvesttable.example",
    contactPhone: "+1 713 555 0103",
    description:
      "Breakfast, plated meals, buffets, coffee service, and dietary planning.",
    website: "https://harvesttable.example",
    isActive: true,
    rating: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-security-004",
    name: "NorthStar Event Security",
    category: "SECURITY",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,FESTIVAL,PRODUCT_LAUNCH",
    location: "San Antonio, TX",
    contactEmail: "dispatch@northstarsecurity.example",
    contactPhone: "+1 210 555 0104",
    description:
      "Credential checks, access control, crowd flow, and overnight watch.",
    website: "https://northstarsecurity.example",
    isActive: true,
    rating: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-staffing-005",
    name: "FrontDesk Crew Co.",
    category: "STAFFING",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,TRAINING_BOOTCAMP,WORKSHOP",
    location: "Austin, TX",
    contactEmail: "team@frontdeskcrew.example",
    contactPhone: "+1 512 555 0105",
    description:
      "Registration desk, ushers, room monitors, badge support, and concierge staff.",
    website: "https://frontdeskcrew.example",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-transport-006",
    name: "MetroLoop Transport",
    category: "TRANSPORTATION",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,WEDDING,FESTIVAL",
    location: "Dallas, TX",
    contactEmail: "routes@metroloop.example",
    contactPhone: "+1 214 555 0106",
    description:
      "Shuttle routing, executive transfers, airport pickup, and dispatch tracking.",
    website: "https://metroloop.example",
    isActive: true,
    rating: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-decor-007",
    name: "Luma Event Design",
    category: "DECORATION",
    eventTypes: "CORPORATE_EVENT,PRODUCT_LAUNCH,WEDDING,FESTIVAL",
    location: "Austin, TX",
    contactEmail: "studio@lumaevents.example",
    contactPhone: "+1 512 555 0107",
    description:
      "Stage styling, floral, signage moments, furniture, and guest-area design.",
    website: "https://lumaevents.example",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-photo-008",
    name: "FrameLine Photo",
    category: "PHOTOGRAPHY",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,WEDDING,PRODUCT_LAUNCH",
    location: "Houston, TX",
    contactEmail: "hello@frameline.example",
    contactPhone: "+1 713 555 0108",
    description:
      "Event photography, executive portraits, social edits, and same-day selects.",
    website: "https://frameline.example",
    isActive: true,
    rating: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-print-009",
    name: "BadgeWorks Print Studio",
    category: "PRINTING",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,TRAINING_BOOTCAMP,WORKSHOP",
    location: "San Antonio, TX",
    contactEmail: "orders@badgeworks.example",
    contactPhone: "+1 210 555 0109",
    description:
      "Badges, wayfinding, table cards, lanyards, agendas, and last-mile print runs.",
    website: "https://badgeworks.example",
    isActive: true,
    rating: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-tech-010",
    name: "CheckPoint Event Tech",
    category: "TECHNOLOGY",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,PRODUCT_LAUNCH,INTERNAL_OPS",
    location: "Austin, TX",
    contactEmail: "support@checkpointeventtech.example",
    contactPhone: "+1 512 555 0110",
    description:
      "Check-in systems, QR scanning, attendee apps, onsite Wi-Fi, and support desk.",
    website: "https://checkpointeventtech.example",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
];

export function isMockProvider(providerId: string): boolean {
  return providerId.startsWith("mock-provider-");
}

export function getMockProviders({
  activeCategory,
  eventType,
  search,
}: {
  readonly activeCategory: ProviderCategory | null;
  readonly eventType: EventType;
  readonly search: string;
}): readonly ProviderApiItem[] {
  const normalizedSearch = search.trim().toLowerCase();

  return mockProviders.filter((provider) => {
    const matchesCategory = !activeCategory || provider.category === activeCategory;
    const matchesEventType = providerMatchesEventType(provider, eventType);
    const matchesSearch =
      !normalizedSearch ||
      provider.name.toLowerCase().includes(normalizedSearch) ||
      provider.location.toLowerCase().includes(normalizedSearch) ||
      providerCategoryLabels[provider.category]
        .toLowerCase()
        .includes(normalizedSearch);

    return matchesCategory && matchesEventType && matchesSearch;
  });
}

function providerMatchesEventType(
  provider: ProviderApiItem,
  eventType: EventType,
): boolean {
  if (!provider.eventTypes) return true;
  return provider.eventTypes
    .split(",")
    .map((item) => item.trim())
    .includes(eventType);
}
