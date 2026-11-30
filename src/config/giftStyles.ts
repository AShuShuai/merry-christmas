export interface SecretGiftStyle {
  name: string;
  bodyGradient: string;
  lidGradient: string;
  borderColor: string;
  glowRgba: string;
  ribbonColor: string;
  ribbonHighlight: string;
  sealBg: string;
  /** Starry Christmas Foil Envelope (圣诞星空烫金信封) palette tokens */
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  hillAccent: string;
  hillDeep: string;
  innerLiningTop: string;
  innerLiningBottom: string;
}

// 5 Christmas Starry-Night Foil Envelope palettes (deep midnight starry sky + Christmas wine-crimson/emerald + gold foil)
export const SECRET_GIFT_STYLES: SecretGiftStyle[] = [
  {
    name: 'Midnight Crimson',
    bodyGradient: 'linear-gradient(160deg, #0b1429 0%, #161d38 56%, #5c0e1e 100%)',
    lidGradient: 'linear-gradient(160deg, #1b1530 0%, #3d0f22 100%)',
    borderColor: 'rgba(253, 224, 138, 0.72)',
    glowRgba: 'rgba(225, 29, 72, 0.42)',
    ribbonColor: 'linear-gradient(90deg, #c2881e 0%, #fef08a 50%, #d49e35 100%)',
    ribbonHighlight: '#fffbeb',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #facc15 52%, #a16207 100%)',
    skyTop: '#081022',
    skyMid: '#121d38',
    skyBottom: '#2d152a',
    hillAccent: '#6f1123',
    hillDeep: '#3b0712',
    innerLiningTop: '#6b1020',
    innerLiningBottom: '#35060f',
  },
  {
    name: 'Starlit Pine',
    bodyGradient: 'linear-gradient(160deg, #081424 0%, #0d2434 56%, #0b4a36 100%)',
    lidGradient: 'linear-gradient(160deg, #0c1f33 0%, #0b3c2d 100%)',
    borderColor: 'rgba(253, 230, 138, 0.72)',
    glowRgba: 'rgba(16, 185, 129, 0.40)',
    ribbonColor: 'linear-gradient(90deg, #c98e22 0%, #fef08a 50%, #ca9328 100%)',
    ribbonHighlight: '#fef9c3',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #fbbf24 52%, #92400e 100%)',
    skyTop: '#071120',
    skyMid: '#0e2236',
    skyBottom: '#133134',
    hillAccent: '#0d5940',
    hillDeep: '#052b1f',
    innerLiningTop: '#631020',
    innerLiningBottom: '#320610',
  },
  {
    name: 'Velvet Garnet',
    bodyGradient: 'linear-gradient(160deg, #0e1229 0%, #241536 56%, #741026 100%)',
    lidGradient: 'linear-gradient(160deg, #211432 0%, #520d20 100%)',
    borderColor: 'rgba(254, 240, 138, 0.78)',
    glowRgba: 'rgba(251, 191, 36, 0.45)',
    ribbonColor: 'linear-gradient(90deg, #b88222 0%, #fef08a 50%, #d49e35 100%)',
    ribbonHighlight: '#fffbeb',
    sealBg: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #fde047 50%, #b45309 100%)',
    skyTop: '#0b0f24',
    skyMid: '#1a1838',
    skyBottom: '#3e1229',
    hillAccent: '#7d1226',
    hillDeep: '#420814',
    innerLiningTop: '#781224',
    innerLiningBottom: '#3b0711',
  },
  {
    name: 'Noel Midnight',
    bodyGradient: 'linear-gradient(160deg, #071024 0%, #102042 56%, #591124 100%)',
    lidGradient: 'linear-gradient(160deg, #122040 0%, #3d0f21 100%)',
    borderColor: 'rgba(254, 243, 199, 0.74)',
    glowRgba: 'rgba(147, 197, 253, 0.38)',
    ribbonColor: 'linear-gradient(90deg, #ca8a04 0%, #fef9c3 50%, #d97706 100%)',
    ribbonHighlight: '#fffbeb',
    sealBg: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #fde68a 50%, #b45309 100%)',
    skyTop: '#060e20',
    skyMid: '#0f1f40',
    skyBottom: '#2b152c',
    hillAccent: '#651224',
    hillDeep: '#330713',
    innerLiningTop: '#681122',
    innerLiningBottom: '#340610',
  },
  {
    name: 'Holly & Ruby',
    bodyGradient: 'linear-gradient(160deg, #0a1426 0%, #1b1730 56%, #7f1422 100%)',
    lidGradient: 'linear-gradient(160deg, #1d142c 0%, #560d1c 100%)',
    borderColor: 'rgba(253, 224, 138, 0.76)',
    glowRgba: 'rgba(244, 63, 94, 0.44)',
    ribbonColor: 'linear-gradient(90deg, #c2881e 0%, #fde68a 50%, #d97706 100%)',
    ribbonHighlight: '#fef3c7',
    sealBg: 'radial-gradient(circle at 35% 30%, #fffbeb 0%, #fbbf24 55%, #92400e 100%)',
    skyTop: '#091122',
    skyMid: '#191934',
    skyBottom: '#3c1324',
    hillAccent: '#821424',
    hillDeep: '#450712',
    innerLiningTop: '#761121',
    innerLiningBottom: '#39060f',
  },
];

export function getSecretGiftStyle(index: number): SecretGiftStyle {
  const safeNum = Number.isFinite(index) ? Math.floor(index) : 0;
  const safeIdx = ((safeNum % SECRET_GIFT_STYLES.length) + SECRET_GIFT_STYLES.length) % SECRET_GIFT_STYLES.length;
  return SECRET_GIFT_STYLES[safeIdx] ?? SECRET_GIFT_STYLES[0];
}
