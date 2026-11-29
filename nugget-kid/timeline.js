// Shot list: one caption line per shot. d = duration in seconds.
// who = side-character tag; hot = words that stay highlighted.
const LINES = [
  [1, 3.0, 'In this town, saying "booyah" gets you a chicken sandwich.', null, ['BOOYAH', 'SANDWICH'], .15],
  [2, 3.4, 'Everybody gets one. Mom, Dad, Grandma, even the dog.', null, ['DOG']],
  [3, 1.5, 'Except me.', null, ['ME']],
  [4, 2.5, 'When I say it... I get nuggets.', null, ['NUGGETS']],
  [5, 2.4, 'Six-piece. Every time. No sauce.', null, ['SAUCE']],
  [6, 2.3, 'Nugget Kid! Say it again!', 'KID AT SCHOOL', ['NUGGET', 'KID']],
  [7, 1.5, 'So I trained.', null, ['TRAINED']],
  [8, 2.3, 'I tried a deep voice. Nuggets.', null, ['NUGGETS']],
  [9, 1.8, 'An accent. Nuggets.', null, ['NUGGETS']],
  [10, 4.0, 'A cape, a microphone and a fog machine. Twelve-piece. That was worse.', null, ['TWELVE-PIECE', 'WORSE']],
  [11, 2.3, 'Then came the Big Booyah Festival.', null, ['BOOYAH', 'FESTIVAL']],
  [12, 3.2, 'Once a year, the whole town says it at the exact same time.', null, ['SAME']],
  [13, 2.2, 'Three... two... one...', 'MAYOR', []],
  [14, 1.5, 'BOOYAH!', 'EVERYONE', ['BOOYAH']],
  [15, 1.6, 'The sandwich machine shook.', null, ['SHOOK']],
  [16, 1.2, 'It smoked.', null, ['SMOKED']],
  [17, 1.6, 'It exploded.', null, ['EXPLODED']],
  [18, 2.3, 'Sandwiches were gone. Forever.', null, ['FOREVER']],
  [19, 2.8, 'Four thousand hungry people stood there in silence.', null, ['SILENCE']],
  [20, 3.2, 'Then my stomach growled, and I whispered, "...booyah."', null, ['BOOYAH']],
  [21, 2.1, 'Six nuggets. Right in my hand.', null, ['NUGGETS']],
  [22, 1.8, 'Every single head turned.', null, ['TURNED']],
  [23, 3.6, 'By order of the town... that child now belongs to the people.', 'MAYOR', ['BELONGS']],
  [24, 1.9, 'They came at me with buckets.', null, ['BUCKETS']],
  [25, 2.0, 'Then a frying pan flew past my head.', null, ['FRYING', 'PAN']],
  [26, 1.9, 'Nobody touches my nugget!', 'MOM', ['NUGGET']],
  [27, 2.1, 'Dad blocked the door with a lawn chair.', null, ['LAWN', 'CHAIR']],
  [28, 2.4, 'You laughed at my kid for eleven years!', 'DAD', ['ELEVEN']],
  [29, 2.4, 'Grandma took out three grown men with her purse.', null, ['PURSE']],
  [30, 2.5, "I've been waiting for this since 1962.", 'GRANDMA', ['1962']],
  [31, 1.9, 'My little sister bit the mayor.', null, ['BIT']],
  [32, 1.4, '...booyah.', 'LITTLE SISTER', ['BOOYAH']],
  [33, 2.6, 'Now my family owns the only restaurant in town.', null, ['RESTAURANT']],
  [34, 1.9, "It's called Nugget Kid.", null, ['NUGGET', 'KID']],
  [35, 2.0, 'The line goes around the block.', null, ['BLOCK']],
  [36, 2.3, 'Can I get sauce this time?', 'MAYOR', ['SAUCE']],
  [37, 2.1, 'No.', null, ['NO']],
];
export const SHOTS = [];
let t = 0;
for (const [id, d, text, who, hot, rate] of LINES) { SHOTS.push({ id, t0: +t.toFixed(3), d, text, who, hot, rate }); t += d; }
SHOTS.push({ id: 'end', t0: +t.toFixed(3), d: 2.2, text: null });
t += 2.2;
export const TOTAL = +t.toFixed(3);
