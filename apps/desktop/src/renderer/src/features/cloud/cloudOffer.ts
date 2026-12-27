/**
 * Cloud computer offers are disabled in local Zuby Agent builds.
 */
export function useCloudOfferEligible(): boolean {
  return false;
}
