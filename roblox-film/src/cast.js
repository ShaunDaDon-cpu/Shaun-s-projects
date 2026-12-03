// Recurring cast shared by every video. Use these instead of redefining looks per film.
export const SEAN = {
  // the channel's main character
  skin: '#6b4026', shirt: '#1c1c1e', decal: 'knit', pants: '#8a8a8c', sweats: '#9a9a9c', waistband: 'SEAN', shoes: '#f4f4f4',
  hair: 'coils', hairColor: '#141414', rectGlasses: true, faceStyle: 'toon', expr: 'unimpressed',
};

export const BOB = {
  // lovable street guy: wild white hair, scruffy stubble, long patched coat, striped scarf, "THE END IS NEAR!" cardboard sign, bindle (stick + plaid bag) over right shoulder, bare feet
  skin: '#f0c2a2', shirt: '#3a4560', decal: null, pants: '#7d7358', shoes: '#f0c2a2', sleeves: true,
  hair: 'wild', hairColor: '#d8cfbd', faceExtras: 'stubble', longCoat: '#34302a', dirty: true, scarf: ['#c0392b', '#f1c40f'], bindle: true, sign: 'THE END\nIS NEAR!',
  faceStyle: 'toon', expr: 'crazy',
};

// Sean's outfits: pick one per video, e.g. new Char(SEAN_OUTFITS.jeans)
export const SEAN_OUTFITS = {
  sweats: SEAN, // outfit 1: heather-grey sweatpants, black SEAN waistband
  // outfit 3: wrinkled white tee (add tattoos: true for the ink sleeves) + grey sweat shorts with plaid boxers showing, dark shoes
  tee: { ...SEAN, sweats: null, waistband: null, decal: null, shirt: '#efeeea', tee3: true, pants: '#a6a6a8', boxerShorts: true, shoes: '#2c2c2e' },
  jeans: { ...SEAN, sweats: null, waistband: null, pants: '#242a25', jeans: true, jeansText: 'SEAN', decal: null, shirt: '#2f3a50', jacket: '#2f3a50' }, // outfit 2: navy washed zip-up jacket over a white tee + baggy washed jeans
};

// the caped mentor: purple skin, pointed ears, glowing amber eyes, sand head wrap, charcoal cape lined in burnt orange,
// olive wrap-over gi, gold sash, wrist wraps, black pants. Default pose: arms crossed (armL/armR = [-1.4, -0.7])
export const MENTOR = {
  skin: '#8559c4', shirt: '#4f5a2a', gi: true, sash: '#d9a521', pants: '#1c1c22', shoes: '#3a2a1e', wristWraps: '#d9c7a0',
  ears: true, headWrap: '#d8c39a', cape: ['#5e606b', '#c8571e'], hair: null, faceStyle: 'toon', faceExtras: 'amber', expr: 'determined',
};
