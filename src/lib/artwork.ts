// src/lib/artwork.ts
import type { ArtworkKey } from '../types/gita.ts';

export const ARTWORK_ASSETS: Record<ArtworkKey, { src: string; alt: string; scaleClass?: string }> = {
  flute: {
    src: '/src/assets/images/krishna_onboarding_hero_1797268567309.jpg',
    alt: 'Golden bamboo flute and luminous peacock feather resting on carved midnight-indigo temple stone',
  },
  chariot: {
    src: '/src/assets/images/gita_chariot_dawn_1797268567439.jpg',
    alt: 'Carved ancient wooden chariot silhouetted against a serene golden dawn sky',
    scaleClass: 'scale-[1.08]',
  },
  lotus: {
    src: '/src/assets/images/gita_lotus_stillness_1797268568559.jpg',
    alt: 'Pristine cream lotus floating on tranquil midnight-blue temple water under golden moonlight',
  },
  cosmos: {
    src: '/src/assets/images/gita_cosmic_cosmos_1797268569284.jpg',
    alt: 'Starlit midnight sky with subtle antique gold celestial arcs above peaceful Himalayan peaks',
  },
  lamp: {
    src: '/src/assets/images/gita_temple_lamp_1797268569867.jpg',
    alt: 'Antique brass temple diya glowing warmly overlooking a peaceful misty river at twilight',
  },
};
