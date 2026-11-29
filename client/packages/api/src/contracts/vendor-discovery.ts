export type VendorDiscoveryCategory =
  | "VENUE"
  | "CATERING"
  | "PRODUCTION"
  | "SOUND_AV"
  | "PHOTOGRAPHY"
  | "FLORIST"
  | "DECOR"
  | "TRANSPORT"
  | "STAFFING"
  | "ACCOMMODATION"
  | "INTERPRETATION"
  | "CULTURAL_EXPERIENCES"
  | "GENERAL_SERVICE";

export type VendorDiscoverySource = "GEOAPIFY";

export interface VendorDiscoveryResult {
  readonly name: string;
  readonly category: VendorDiscoveryCategory;
  readonly address: string | null;
  readonly phone: string | null;
  readonly rating: number | null;
  readonly reviewCount: number | null;
  readonly photoUrl: string | null;
  readonly sourceProvider: VendorDiscoverySource;
  readonly sourceId: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
}

export interface VendorDiscoveryResponse {
  readonly category: VendorDiscoveryCategory;
  readonly content: readonly VendorDiscoveryResult[];
  readonly totalCount: number;
  readonly page: number;
  readonly size: number;
}

export interface VendorDiscoverySearchParameters {
  readonly category: VendorDiscoveryCategory;
  readonly location: string;
  readonly radius?: number;
  readonly keyword?: string;
  readonly page?: number;
  readonly size?: number;
}
