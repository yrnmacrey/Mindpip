export interface JournalQuote {
  id: number;
  text: string;
  author: string;
}

export const JOURNAL_QUOTES: JournalQuote[] = [
  { id: 0, text: 'The goal of a successful trader is to make the best trades. Money is secondary.', author: 'Alexander Elder' },
  { id: 1, text: 'Win or lose, everybody gets what they want out of the market.', author: 'Ed Seykota' },
  { id: 2, text: 'The elements of good trading are: cutting losses, cutting losses, and cutting losses.', author: 'Ed Seykota' },
  { id: 3, text: 'The best loser wins.', author: 'Tom Hougaard' },
  { id: 4, text: 'We suffer more often in imagination than in reality.', author: 'Seneca' },
  { id: 5, text: 'Pain plus reflection equals progress.', author: 'Ray Dalio' },
  { id: 6, text: 'How we spend our days is, of course, how we spend our lives.', author: 'Annie Dillard' },
  { id: 7, text: 'Nature does not hurry, yet everything is accomplished.', author: 'Lao Tzu' },
  { id: 8, text: 'The big money is made by sitting, not by thinking.', author: 'Jesse Livermore' },
  { id: 9, text: 'Journal your way to clarity. Every great comeback begins with honest notes.', author: 'Brett Steenbarger' },
  { id: 10, text: 'The key to trading success is emotional discipline.', author: 'Victor Sperandeo' },
  { id: 11, text: 'You have power over your mind — not outside events. Realize this, and you will find strength.', author: 'Marcus Aurelius' },
  { id: 12, text: 'Amateurs think about how much money they can make. Professionals think about how much money they could lose.', author: 'Jack Schwager' },
  { id: 13, text: 'Confidence is not predicting the next move. It is knowing you can trust your response.', author: 'Mark Douglas' },
  { id: 14, text: 'It takes twenty years to build a reputation and five minutes to ruin it.', author: 'Warren Buffett' },
  { id: 15, text: 'First say to yourself what you would be; and then do what you have to do.', author: 'Epictetus' },
  { id: 16, text: 'All of humanity’s problems stem from man’s inability to sit quietly in a room alone.', author: 'Blaise Pascal' },
  { id: 17, text: 'I always think about losing money as opposed to making money.', author: 'Paul Tudor Jones' },
  { id: 18, text: 'Wait for the best pitch and swing only when the odds are on your side.', author: 'Warren Buffett' },
  { id: 19, text: 'Patience is bitter, but its fruit is sweet.', author: 'Aristotle' },
  { id: 20, text: 'Knowing yourself is the beginning of all wisdom.', author: 'Aristotle' },
  { id: 21, text: 'Well begun is half done.', author: 'Aristotle' },
  { id: 22, text: 'There is nothing either good or bad, but thinking makes it so.', author: 'William Shakespeare' },
  { id: 23, text: 'Action may not always bring happiness, but there is no happiness without action.', author: 'William James' },
];

export function getQuoteForBook(entryId: string, customOffset = 0): JournalQuote {
  let hash = 2166136261;
  for (let i = 0; i < entryId.length; i++) {
    hash ^= entryId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = Math.abs(hash + customOffset) % JOURNAL_QUOTES.length;
  return JOURNAL_QUOTES[index];
}

export function getDailyQuote(dateStr: string): JournalQuote {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) | 0;
  }
  return JOURNAL_QUOTES[Math.abs(hash) % JOURNAL_QUOTES.length];
}
