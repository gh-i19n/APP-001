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
    name: "Lagoon View Events Centre (VI)",
    category: "VENUE",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,PRODUCT_LAUNCH,WORKSHOP",
    location: "Victoria Island, Lagos",
    contactEmail: "bookings@lagoonview-events.ng",
    contactPhone: "+234 802 555 0101",
    description:
      "Indoor/outdoor event hall, VIP lounge, catering kitchen, parking for 200 cars, and backup generator.",
    website: "https://lagoonview-events.ng",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-av-002",
    name: "De-DJ Sound & Light Solutions",
    category: "AUDIO_VISUAL",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,TRAINING_BOOTCAMP,PRODUCT_LAUNCH",
    location: "Ikeja, Lagos",
    contactEmail: "info@dedjsound.ng",
    contactPhone: "+234 803 555 0102",
    description:
      "Full-range PA systems, wireless microphones, stage lighting, LED walls, and livestream production.",
    website: "https://dedjsound.ng",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-catering-003",
    name: "Mama Jollof Kitchen & Small Chops",
    category: "CATERING",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,WEDDING,WORKSHOP",
    location: "Surulere, Lagos",
    contactEmail: "orders@mamajollof.ng",
    contactPhone: "+234 806 555 0103",
    description:
      "Jollof rice, fried rice, moi moi, pepper soup, samosas, spring rolls, puff puff, grilled meats, and custom wedding cakes.",
    website: "https://mamajollof.ng",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-security-004",
    name: "Mopol Event Security Services",
    category: "SECURITY",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,FESTIVAL,PRODUCT_LAUNCH",
    location: "Wuse, Abuja",
    contactEmail: "dispatch@mopol-event.ng",
    contactPhone: "+234 805 555 0104",
    description:
      "Access control, bag checks, VIP protection detail, crowd barriers, metal detectors, and overnight patrol.",
    website: "https://mopol-event.ng",
    isActive: true,
    rating: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-staffing-005",
    name: "Ekwueme Event Crew",
    category: "STAFFING",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,TRAINING_BOOTCAMP,WORKSHOP",
    location: "Garki, Abuja",
    contactEmail: "crew@ekwueme-event.ng",
    contactPhone: "+234 809 555 0105",
    description:
      "Registration desk staff, ushers, room monitors, aunty ushers for wedding receptions, and concierge support.",
    website: "https://ekwueme-event.ng",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-transport-006",
    name: "Danfo Guest Shuttle Services",
    category: "TRANSPORTATION",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,WEDDING,FESTIVAL",
    location: "Lekki, Lagos",
    contactEmail: "dispatch@danfo-shuttle.ng",
    contactPhone: "+234 802 555 0106",
    description:
      "Airport pickup, group shuttles, executive SUV transfers, bride-and-groom car convoy, and app-based Hiace booking.",
    website: "https://danfo-shuttle.ng",
    isActive: true,
    rating: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-decor-007",
    name: "Chidinma's Asoebi & Floral Studio",
    category: "DECORATION",
    eventTypes: "CORPORATE_EVENT,PRODUCT_LAUNCH,WEDDING,FESTIVAL",
    location: "Bodija, Ibadan",
    contactEmail: "studio@chidinma-asoebi.ng",
    contactPhone: "+234 803 555 0107",
    description:
      "Asoebi drape styling, floral arches, centrepieces, chair covers, stage backdrops, and colour-theme coordination.",
    website: "https://chidinma-asoebi.ng",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-photo-008",
    name: "Uncle Tosin Photo & Video",
    category: "PHOTOGRAPHY",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,WEDDING,PRODUCT_LAUNCH",
    location: "Enugu",
    contactEmail: "hello@uncletosin.ng",
    contactPhone: "+234 806 555 0108",
    description:
      "Traditional wedding coverage, conference photography, drone aerial shots, same-day edit reels, and photobooth.",
    website: "https://uncletosin.ng",
    isActive: true,
    rating: 5,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-print-009",
    name: "Alaba International Printing Press",
    category: "PRINTING",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,TRAINING_BOOTCAMP,WORKSHOP",
    location: "Alaba International, Lagos",
    contactEmail: "orders@alaba-print.ng",
    contactPhone: "+234 807 555 0109",
    description:
      "Invitation cards, souvenir programmes, banners, name tags, lanyards, flex banners, and branded gift bags.",
    website: "https://alaba-print.ng",
    isActive: true,
    rating: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    organizationId: MOCK_ORGANIZATION_ID,
  },
  {
    id: "mock-provider-tech-010",
    name: "Naija Tech Solutions (WiFi & QR)",
    category: "TECHNOLOGY",
    eventTypes: "CORPORATE_EVENT,CONFERENCE,PRODUCT_LAUNCH,INTERNAL_OPS",
    location: "GRA, Port Harcourt",
    contactEmail: "support@naija-tech.ng",
    contactPhone: "+234 808 555 0110",
    description:
      "On-site WiFi networks, QR check-in kiosks, attendee microsite, live polling, and post-event analytics dashboard.",
    website: "https://naija-tech.ng",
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
