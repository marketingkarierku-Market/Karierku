import {
  CONSULTING_AND_SOFTWARE,
  HR_CERT_OVERVIEW,
  HR_CERT_SCHEMES,
  HR_SERVICES_OVERVIEW,
  type FlyerProductItem,
} from './karierkuCatalog';
import { BLUEPRINT_LIMITS, type CmsItemRecord, type CmsSection } from '../types/karierku';

function clip(value: string, maxLen: number): string {
  const trimmed = value.trim();
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function toCmsItem(
  item: FlyerProductItem,
  section: CmsSection,
  displayOrder: number,
): CmsItemRecord {
  const promoPrice = item.singlePrice?.promo ?? item.pricing?.[0]?.promoPrice ?? '';
  const originalPrice = item.singlePrice?.original ?? item.pricing?.[0]?.originalPrice ?? '';

  return {
    id: item.id,
    section,
    displayOrder,
    numberLabel: clip(item.number, BLUEPRINT_LIMITS.cmsNumberLabelMax),
    title: clip(item.title, BLUEPRINT_LIMITS.cmsTitleMax),
    subtitle: clip(item.subtitle, BLUEPRINT_LIMITS.cmsSubtitleMax),
    description: clip(item.description, BLUEPRINT_LIMITS.cmsDescriptionMax),
    promoPrice: clip(promoPrice, BLUEPRINT_LIMITS.cmsPriceMax),
    originalPrice: clip(originalPrice, BLUEPRINT_LIMITS.cmsPriceMax),
    flyerImageUrl: clip(item.flyerImageUrl, BLUEPRINT_LIMITS.cmsUrlMax),
    instagramUrl: clip(item.instagramUrl, BLUEPRINT_LIMITS.cmsUrlMax),
    interest: item.interest,
    ctaLabel: clip(item.ctaLabel, BLUEPRINT_LIMITS.cmsCtaMax),
    isPublished: true,
  };
}

export const BASELINE_CMS_ITEMS: CmsItemRecord[] = [
  toCmsItem(HR_CERT_OVERVIEW, 'bnsp_overview', 1),
  ...HR_CERT_SCHEMES.map((item, idx) => toCmsItem(item, 'bnsp_scheme', 2 + idx)),
  toCmsItem(HR_SERVICES_OVERVIEW, 'hr_services', 5),
  ...CONSULTING_AND_SOFTWARE.map((item, idx) => toCmsItem(item, 'consulting_software', 6 + idx)),
];
