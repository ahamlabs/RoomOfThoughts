// What the cats say over the chess board. Every coat has a voice of its own; anything it has no line for comes from the common stock.
// {you} your name, {me} the cat's name, {p} the piece in question. Keep them short: a cat does not explain itself.
import { parse, inCheck } from './chess.js';

const ALL = {
  start: ['I was going to sit here anyway.', 'You may begin. I may stay.', 'No petting the opponent. Well. Some petting.', 'I have seen every one of your drafts. I know how you think.'],
  resume: ['Oh, we are still doing this.', 'I kept your seat cold.', 'I remember exactly where we were. Unfortunately for you.'],
  opening: ['Bold. For a person.', 'I have seen this one before. From the bookshelf.', 'Everyone starts like that. Not everyone finishes.', 'Yes, yes. Get to the good part.'],
  tookPawn: ['Small. Crunchy.', 'That was rolling anyway.', 'It looked at me.', 'One for the floor.'],
  tookBig: ['Mine now. Everything on a table is mine.', 'I push things off tables. It is a calling.', 'Did you need that {p}?', 'Listen to it bounce.', 'Your {p} has gone to live under the chair.'],
  tookQueen: ['I have your queen. She is under the radiator now.', 'Down goes the tall one.', 'You left her alone near a cat.'],
  youTookPawn: ['I have others.', 'Keep it. I was bored of that one.', 'Fine. It was a bait mouse.'],
  youTookBig: ['I was using that {p}.', 'I will remember this at four in the morning.', 'That {p} was my friend. Possibly.', 'Put that back. No? Noted.'],
  youTookQueen: ['I meant to do that.', 'We shall not speak of this.', 'She was getting on my nerves.', 'I was looking at a moth.'],
  check: ['Check. I would run.', 'Check. Your king looks nervous.', 'I am looking at your king. Not blinking.', 'Check. Off you go, small king.'],
  youCheck: ['Rude.', 'Do not point that at my king.', 'I saw it. I was choosing not to care.', 'Check, is it. How brave.'],
  castle: ['My king prefers a box.', 'If he fits, he sits.', 'Tucked in. Good night.'],
  youCastle: ['Hiding? I respect that.', 'A king in a corner. I know that feeling.', 'I can wait outside a hole all day.'],
  promo: ['It went in a pawn and came out a queen. Cats do this daily.', 'Behold. I have promoted myself.'],
  youPromo: ['Where did that come from?', 'That was a pawn a moment ago. I was washing.'],
  blunder: ['Are you sure? Too late.', 'Oh, thank you. Is it my birthday?', 'I would have written that differently.', 'That move needs an editor.', 'Were you typing while you did that?', 'Strike that one out. You cannot, but still.'],
  good: ['Hm.', 'Who taught you that?', 'That was almost cat-like.', 'I did not enjoy that. Well played.', 'Suspicious. Do it again and I will leave.'],
  winning: ['I could do this asleep. I often do.', 'You are doing very well at losing.', 'Shall I use the other paw?', 'This is the bit where I play with it first.'],
  losing: ['I am letting you have this. For morale.', 'My tail is distracting me.', 'The light in here is terrible.', 'It is nearly supper. I cannot be expected to concentrate.'],
  quiet: ['There.', 'Your turn. I will be staring.', 'I have a plan. You are in it.', 'Mm.', 'Think about that one.'],
  slow: ['Take your time. I have nine lives.', 'You also take this long over a first sentence.', 'I have had whole naps shorter than this.', 'Any move will do. They all end the same.'],
  slower: ['Wake me when it is my turn.', 'I am going to rest my eyes at you.', 'The kettle has been quicker.'],
  back: ['I saw that.', 'Oh, we are rewriting now.', 'Second drafts. Very well.', 'In my day a move was a move.'],
  petted: ['This changes nothing. A little to the left.', 'Bribery. Continue.', 'I am still going to win. Do not stop.'],
  won: ['Checkmate. You may refill the bowl.', 'Checkmate. I shall tell the other cats.', 'Good game. For one of us.', 'And that is why I sit where I like.'],
  lost: ['The board was crooked.', 'I was playing with my left paw.', 'Best of nine?', 'I let you. Look at your happy little face.', 'We will say it was a draw.'],
  draw: ['A draw. Nobody gets the chair.', 'Neither of us won. I won slightly more.'],
  gaveup: ['Wise.', 'You stopped before the sad part. Good instinct.', 'I accept your surrender, and your lap.'],
  kitten: ['I like the horsey ones.', 'Does this one roll?', 'What happens if I push this? Oh.', 'I am winning! Am I winning?'],
  grand: ['I have read ahead.', 'You have eleven moves left. I counted.', 'I studied under the piano.'],
};
const OWN = {
  calico: { start: ['Oh good, a game! I get the warm chair.', 'I dressed in three colours for this.'], tookBig: ['Sorry! Not sorry. It was so shiny.', 'Oh no, your {p}! It just leapt.'], youTookBig: ['My {p}! And after I sat on your lap.', 'I shall need a cuddle about that {p}.'], good: ['Ooh. That was lovely. Horrible, but lovely.'], blunder: ['Oh, sweetheart. No.', 'Do you want a moment? You can have a moment.'], won: ['I won! You were so close! You were not close.'], lost: ['You beat me! I am proud. And furious.'], quiet: ['Your turn! No rush! Hurry!'], slow: ['I love watching you think. It is like rain.'] },
  black: { start: ['Sit. Lose. Go back to your novel.', 'Black cat, black mood. Your move.'], tookPawn: ['Gone.', 'It had it coming.'], tookBig: ['Your {p} knew the risks.', 'I am the ink. That was the blot.'], youTookBig: ['Enjoy it. It is the last nice thing that happens to you.', 'I will knock over your coffee for that.'], youCheck: ['Careful.', 'You have made this personal.'], blunder: ['I almost feel something.', 'I have seen better plans in a waste basket.'], good: ['Do not do that again.', 'Fine.'], quiet: ['...', 'Tick. Tock.', 'I am not angry. This is my face.'], petted: ['You have three seconds.', 'I will allow it. Tell no one.'], won: ['Checkmate. As foretold.', 'Fade to black.'], lost: ['I was never here.', 'Enjoy tonight. Sleep lightly.'], slow: ['I can wait. I am very good at the dark.'] },
  bengal: { start: ['Speed chess? No? Pity.', 'Try to keep up.'], tookPawn: ['Pounce!', 'Too slow!'], tookBig: ['Got the {p}! Did you see that? Did you SEE that?', 'Clean kill.'], check: ['Check! Run! Go on, run!'], youTookBig: ['Lucky swipe.', 'I was mid-leap!'], blunder: ['You ran straight at me. Amazing.'], slow: ['I have done six laps of this room in my head.', 'Move! Something! Anything!'], quiet: ['Go go go.'], won: ['Checkmate! Again! Again!'], lost: ['Rematch. Now. On top of the bookcase.'] },
  tuxedo: { start: ['Good evening. I have dressed for the occasion.', 'After you. I insist.'], tookPawn: ['Do excuse my sleeve.', 'I shall have that cleared away.'], tookBig: ['Your {p}, sir or madam, has been shown the door.', 'I believe that {p} was finished?'], tookQueen: ['Her Majesty has retired for the evening.'], youTookBig: ['How very forward of you.', 'One does hate to lose a good {p}.'], check: ['Check, if it is not too much trouble.'], youCheck: ['Steady on.'], blunder: ['Ah. An unconventional choice.', 'How generous. I could not possibly refuse.'], good: ['Oh, well played indeed. Drat.'], won: ['Checkmate. Shall I fetch your coat?'], lost: ['A pleasure to be beaten by you. Briefly.'], slow: ['Shall I have tea sent up while we wait?'], petted: ['Mind the bow tie. Oh, very well.'] },
  ginger: { start: ['Is there a snack at half time?', 'I play better near a bowl.'], tookPawn: ['Tiny snack.', 'Tastes of varnish.'], tookBig: ['That {p} was a proper meal.', 'Seconds, please.'], youTookBig: ['I was saving that {p} for later.'], blunder: ['You dropped something. Finders keepers.', 'Free food is free food.'], losing: ['I cannot think on half a bowl.'], quiet: ['Is it supper? No? Your move, then.'], slow: ['If you are not using that move, is there any chicken?'], won: ['Checkmate! That is a two-scoop win.'], lost: ['I lost my appetite. It is back. Where is the bowl?'], petted: ['Belly next. It is a trap. Belly next.'] },
  smoke: { start: ['We begin, as all things begin: on a chair.', 'Every game is a short story with a sad king.'], tookPawn: ['So few squares. So little time.'], tookBig: ['The {p} falls. It falls quite loudly.', 'Nothing lasts. Certainly not your {p}.'], youTookBig: ['Take it. I had already let it go.'], blunder: ['A tragedy in one move.', 'I felt that. Not much, but I felt it.'], good: ['There is hope in you. How inconvenient.'], quiet: ['The rain knows how this ends.', 'And so we go on.'], slow: ['You hesitate. All the great ones did. Also the others.'], won: ['Checkmate. I take no joy in it. A little.'], lost: ['To lose is to be human. How embarrassing for me.'], petted: ['For a moment, the void purrs.'] },
};
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

// What one move did, read from the board before and after it.
export function happened(before, after, last) {
  if (!last) return null;
  const a = parse(before), b = parse(after), [from, to] = String(last || '').split('-').map(Number), p = a.B[from]?.toLowerCase(); if (!p) return null; const pass = p === 'p' && !a.B[to] && (from & 7) !== (to & 7), took = pass ? 'p' : a.B[to].toLowerCase(); return { piece: p, took, castle: p === 'k' && Math.abs(to - from) === 2, promo: p === 'p' && b.B[to].toLowerCase() !== 'p', check: inCheck(b) };
}
// The one thing most worth remarking on, and how likely a cat is to bother. mine: the cat made the move.
export function topic(h, mine, { swing = 0, score = 0, ply = 9, level } = {}) {
  if (!h) return null; const big = h.took && h.took !== 'p', l = []; const add = (k, w) => l.push([k, w]);
  if (mine) { if (h.took === 'q') add('tookQueen', 1); if (h.promo) add('promo', 1); if (swing > 170) add('blunder', .9); if (h.check) add('check', .8); if (big) add('tookBig', .85); if (swing < -170) add('good', .8); if (h.castle) add('castle', .8); if (h.took === 'p') add('tookPawn', .5); if (level <= 600) add('kitten', .3); if (level >= 2800) add('grand', .14); if (score > 450) add('winning', .3); if (score < -450) add('losing', .35); if (ply <= 4) add('opening', .4); add('quiet', .2); } else { if (h.took === 'q') add('youTookQueen', 1); if (h.promo) add('youPromo', 1); if (big) add('youTookBig', .8); if (h.check) add('youCheck', .7); if (h.castle) add('youCastle', .7); if (h.took === 'p') add('youTookPawn', .4); }
  return l;
}
export class Banter {
  constructor(rnd = Math.random) { this.rnd = rnd; this.told = []; }
  // the first topic the dice allow
  choose(l) { for (const [k, w] of l || []) if (this.rnd() < w) return k; return null; }
  line(coat, k, { you = '', me = '', piece = '' } = {}) {
    const own = OWN[coat]?.[k] || [], all = ALL[k] || [], pool = [...own, ...own, ...all].filter(t => !this.told.includes(t)), from = pool.length ? pool : [...own, ...all]; if (!from.length) return ''; const t = from[Math.floor(this.rnd() * from.length)]; this.told.push(t); if (this.told.length > 60) this.told.shift(); return t.replaceAll('{p}', NAMES[piece] || 'piece').replaceAll('{you}', you || 'you').replaceAll('{me}', me);
  }
}
export const stock = { ALL, OWN };
