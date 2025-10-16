export type CardColor = 'red' | 'blue' | 'green' | 'yellow' | 'wild';
export type CardValue = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

export interface Card {
  color: CardColor;
  value: CardValue;
  id: string;
}

export interface Player {
  id: string;
  name: string;
  hand: Card[];
}

export interface GameState {
  players: Player[];
  currentPlayerIndex: number;
  direction: 1 | -1;
  drawPile: Card[];
  discardPile: Card[];
  currentColor: CardColor;
  gameStarted: boolean;
  winner: string | null;
}

export function createDeck(): Card[] {
  const colors: CardColor[] = ['red', 'blue', 'green', 'yellow'];
  const numbers: CardValue[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const actions: CardValue[] = ['skip', 'reverse', 'draw2'];
  const deck: Card[] = [];

  colors.forEach(color => {
    numbers.forEach(value => {
      const count = value === '0' ? 1 : 2;
      for (let i = 0; i < count; i++) {
        deck.push({
          color,
          value,
          id: `${color}-${value}-${i}`
        });
      }
    });

    actions.forEach(value => {
      for (let i = 0; i < 2; i++) {
        deck.push({
          color,
          value,
          id: `${color}-${value}-${i}`
        });
      }
    });
  });

  for (let i = 0; i < 4; i++) {
    deck.push({
      color: 'wild',
      value: 'wild',
      id: `wild-${i}`
    });
    deck.push({
      color: 'wild',
      value: 'wild4',
      id: `wild4-${i}`
    });
  }

  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function dealCards(deck: Card[], numPlayers: number): { players: Player[], drawPile: Card[], discardPile: Card[] } {
  const shuffled = shuffleDeck(deck);
  const players: Player[] = [];
  let cardIndex = 0;

  for (let i = 0; i < numPlayers; i++) {
    const hand: Card[] = [];
    for (let j = 0; j < 7; j++) {
      hand.push(shuffled[cardIndex++]);
    }
    players.push({
      id: `player-${i}`,
      name: `Player ${i + 1}`,
      hand
    });
  }

  const discardPile = [shuffled[cardIndex++]];
  const drawPile = shuffled.slice(cardIndex);

  return { players, drawPile, discardPile };
}

export function canPlayCard(card: Card, topCard: Card, currentColor: CardColor): boolean {
  if (card.color === 'wild') return true;
  if (card.color === currentColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

export function getNextPlayerIndex(currentIndex: number, numPlayers: number, direction: 1 | -1): number {
  let nextIndex = currentIndex + direction;
  if (nextIndex < 0) nextIndex = numPlayers - 1;
  if (nextIndex >= numPlayers) nextIndex = 0;
  return nextIndex;
}
