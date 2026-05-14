export function createMockEntity<T extends Record<string, unknown>>(
  template: T,
  overrides?: Partial<T>
): T {
  return { ...template, ...overrides };
}

export const mockApiResponse = {
  success: true,
  data: null,
  message: 'Operation successful',
};

export const mockApiError = {
  success: false,
  error: 'An error occurred',
  message: 'Operation failed',
};
