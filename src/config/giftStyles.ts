export interface SecretGiftStyle {
  name: string;
  bodyGradient: string;
  lidGradient: string;
  borderColor: string;
  glowRgba: string;
  ribbonColor: string;
  ribbonHighlight: string;
  sealBg: string;
}

// 5 Christmas Starry-Night (圣诞星空) palettes: Ruby Crimson, Holly Emerald, Starlight Gold, Winter Night & Berry Velvet
export const SECRET_GIFT_STYLES: SecretGiftStyle[] = [
  {
    name: 'Christmas Ruby',
    bodyGradient: 'linear-gradient(150deg, #9f1239 0%, #680a24 52%, #2b0410 100%)',
    lidGradient: 'linear-gradient(150deg, #be123c 0%, #7a0d2b 100%)',
    borderColor: 'rgba(253, 224, 138, 0.72)',
    glowRgba: 'rgba(244, 63, 94, 0.48)',
    ribbonColor: 'linear-gradient(90deg, #c2881e 0%, #fef08a 50%, #d49e35 100%)',
    ribbonHighlight: '#fffbeb',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #facc15 52%, #a16207 100%)',
  },
  {
    name: 'Holly Emerald',
    bodyGradient: 'linear-gradient(150deg, #047857 0%, #064e3b 52%, #02241b 100%)',
    lidGradient: 'linear-gradient(150deg, #059669 0%, #065f46 100%)',
    borderColor: 'rgba(253, 230, 138, 0.7)',
    glowRgba: 'rgba(52, 211, 153, 0.44)',
    ribbonColor: 'linear-gradient(90deg, #c98e22 0%, #fef08a 50%, #ca9328 100%)',
    ribbonHighlight: '#fef9c3',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #fbbf24 52%, #92400e 100%)',
  },
  {
    name: 'Starlight Gold',
    bodyGradient: 'linear-gradient(150deg, #92400e 0%, #5c2708 52%, #291003 100%)',
    lidGradient: 'linear-gradient(150deg, #b45309 0%, #78350f 100%)',
    borderColor: 'rgba(254, 240, 138, 0.82)',
    glowRgba: 'rgba(251, 191, 36, 0.52)',
    ribbonColor: 'linear-gradient(90deg, #9f1239 0%, #f43f5e 50%, #9f1239 100%)',
    ribbonHighlight: '#fecdd3',
    sealBg: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #fde047 50%, #b45309 100%)',
  },
  {
    name: 'Winter Starlight',
    bodyGradient: 'linear-gradient(150deg, #1d3a78 0%, #0f2049 54%, #060d24 100%)',
    lidGradient: 'linear-gradient(150deg, #274c9c 0%, #162e66 100%)',
    borderColor: 'rgba(254, 243, 199, 0.72)',
    glowRgba: 'rgba(147, 197, 253, 0.42)',
    ribbonColor: 'linear-gradient(90deg, #ca8a04 0%, #fef9c3 50%, #d97706 100%)',
    ribbonHighlight: '#fffbeb',
    sealBg: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #fde68a 50%, #b45309 100%)',
  },
  {
    name: 'Crimson Berry',
    bodyGradient: 'linear-gradient(150deg, #7f1d1d 0%, #450a0a 54%, #1f0406 100%)',
    lidGradient: 'linear-gradient(150deg, #991b1b 0%, #5c0e0e 100%)',
    borderColor: 'rgba(253, 224, 138, 0.74)',
    glowRgba: 'rgba(251, 113, 133, 0.44)',
    ribbonColor: 'linear-gradient(90deg, #065f46 0%, #34d399 50%, #047857 100%)',
    ribbonHighlight: '#d1fae5',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #fbbf24 55%, #92400e 100%)',
  },
];

export function getSecretGiftStyle(index: number): SecretGiftStyle {
  const safeNum = Number.isFinite(index) ? Math.floor(index) : 0;
  const safeIdx = ((safeNum % SECRET_GIFT_STYLES.length) + SECRET_GIFT_STYLES.length) % SECRET_GIFT_STYLES.length;
  return SECRET_GIFT_STYLES[safeIdx] ?? SECRET_GIFT_STYLES[0];
}
