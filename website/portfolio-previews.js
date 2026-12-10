/* Preview assets supplied for the hero. Crop coordinates are normalized [left, top, width, height]. */
const landscapeMockup = { inset: .984, scale: 1.2, textureExtent: [.92496, .55147] };

window.sensumPortfolioPreviews = [
  {
    src: 'assets/portfolio/hero-wallet-preview.png',
    textureSrc: 'assets/portfolio/hero-wallet-texture.webp', label: 'Reference — wallet',
  },
  {
    src: 'assets/portfolio/hero-card-phone.png',
    textureSrc: 'assets/portfolio/hero-card-texture.webp', label: 'Card — routines',
  },
  {
    ...landscapeMockup,
    src: 'assets/portfolio/hero-paid-io-tablet-hands.jpg',
    textureSrc: 'assets/portfolio/hero-paid-io-texture.webp', textureExtent: [.92496, .55158],
    label: 'Paid Io — repayments',
  },
  {
    ...landscapeMockup,
    src: 'assets/portfolio/references/halden-macbook-grey.jpg',
    textureSrc: 'assets/portfolio/hero-halden-texture.webp', label: 'Halden — telecom dashboard',
  },
  {
    ...landscapeMockup,
    src: 'assets/portfolio/references/oryx-tablet-sky.jpg',
    textureSrc: 'assets/portfolio/hero-oryx-texture.webp', label: 'Oryx — marketing workspace',
  },
];
