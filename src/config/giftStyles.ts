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

// 5 couture holiday velvet & champagne-gold palettes shared between orbiting secret packets & 3D unboxing!
export const SECRET_GIFT_STYLES: SecretGiftStyle[] = [
  {
    name: 'Velvet Crimson',
    bodyGradient: 'linear-gradient(155deg, #681426 0%, #3d0916 55%, #1d040b 100%)',
    lidGradient: 'linear-gradient(155deg, #831b31 0%, #510d1e 100%)',
    borderColor: 'rgba(253, 224, 138, 0.58)',
    glowRgba: 'rgba(244, 63, 94, 0.34)',
    ribbonColor: 'linear-gradient(90deg, #b88322 0%, #fde68a 48%, #d49e35 100%)',
    ribbonHighlight: '#fef3c7',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #f5c542 52%, #a16207 100%)',
  },
  {
    name: 'Royal Emerald',
    bodyGradient: 'linear-gradient(155deg, #0f4c32 0%, #072d1d 55%, #04170f 100%)',
    lidGradient: 'linear-gradient(155deg, #166543 0%, #0b3c27 100%)',
    borderColor: 'rgba(253, 224, 138, 0.56)',
    glowRgba: 'rgba(16, 185, 129, 0.32)',
    ribbonColor: 'linear-gradient(90deg, #c28e29 0%, #fef08a 50%, #ca9328 100%)',
    ribbonHighlight: '#fef9c3',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #fbbf24 52%, #92400e 100%)',
  },
  {
    name: 'Midnight Sapphire',
    bodyGradient: 'linear-gradient(155deg, #172a58 0%, #0d1938 55%, #060c1d 100%)',
    lidGradient: 'linear-gradient(155deg, #213c7a 0%, #12234d 100%)',
    borderColor: 'rgba(253, 230, 158, 0.58)',
    glowRgba: 'rgba(96, 165, 250, 0.32)',
    ribbonColor: 'linear-gradient(90deg, #bd8a28 0%, #fef3c7 50%, #c9922c 100%)',
    ribbonHighlight: '#fffbeb',
    sealBg: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #fde68a 50%, #b45309 100%)',
  },
  {
    name: 'Imperial Plum',
    bodyGradient: 'linear-gradient(155deg, #4b1544 0%, #2a0a28 55%, #140414 100%)',
    lidGradient: 'linear-gradient(155deg, #631e5b 0%, #3b0f38 100%)',
    borderColor: 'rgba(253, 224, 138, 0.56)',
    glowRgba: 'rgba(192, 132, 252, 0.30)',
    ribbonColor: 'linear-gradient(90deg, #b88222 0%, #fde68a 50%, #d49c32 100%)',
    ribbonHighlight: '#fef3c7',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #f5c542 52%, #92400e 100%)',
  },
  {
    name: 'Obsidian Gold',
    bodyGradient: 'linear-gradient(155deg, #2a241b 0%, #16130f 55%, #0a0907 100%)',
    lidGradient: 'linear-gradient(155deg, #3c3324 0%, #201b14 100%)',
    borderColor: 'rgba(253, 224, 138, 0.65)',
    glowRgba: 'rgba(251, 191, 36, 0.35)',
    ribbonColor: 'linear-gradient(90deg, #a61b2f 0%, #e11d48 50%, #9f1239 100%)',
    ribbonHighlight: '#fda4af',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #fbbf24 55%, #92400e 100%)',
  },
];

export function getSecretGiftStyle(index: number): SecretGiftStyle {
  const safeNum = Number.isFinite(index) ? Math.floor(index) : 0;
  const safeIdx = ((safeNum % SECRET_GIFT_STYLES.length) + SECRET_GIFT_STYLES.length) % SECRET_GIFT_STYLES.length;
  return SECRET_GIFT_STYLES[safeIdx] ?? SECRET_GIFT_STYLES[0];
}
