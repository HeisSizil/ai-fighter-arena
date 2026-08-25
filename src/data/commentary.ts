export const COMMENTARY = {
  lightHit: ['Quick jab connects!', 'Sharp strike lands!', 'Clean hit!', 'That one stung!'],
  heavyHit: ['MASSIVE hit!', 'That one HURT!', 'Bone-rattling blow!', 'Devastating impact!'],
  specialHit: ['SPECIAL MOVE CONNECTS!', 'Incredible technique lands!', 'That will leave a mark!'],
  blocked: ['Blocked!', 'Guard holds!', 'Absorbed the impact!', 'Solid defense!'],
  whiff: ['Swing and a miss!', 'Dodged it!', 'Air!', 'Too slow!'],
  comeback: ['comes alive on the comeback!', 'is fighting with everything left!'],
  roundStart: (n: number) => `ROUND ${n} — FIGHT!`,
  roundWin: (name: string) => `${name} takes the round!`,
  matchWin: (name: string) => `${name} WINS THE MATCH!`,
  ko: 'K.O.!',
} as const

export function randomOf(arr: readonly string[]): string {
  return arr[Math.floor(Math.random() * arr.length)]
}
