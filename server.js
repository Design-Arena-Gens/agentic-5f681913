const { createServer } = require('http');
const { Server } = require('socket.io');
const next = require('next');

const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const port = process.env.PORT || 3000;

const app = next({ dev, hostname, port });
const handler = app.getRequestHandler();

const colors = ['red', 'blue', 'green', 'yellow'];
const numbers = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const actions = ['skip', 'reverse', 'draw2'];

function createDeck() {
  const deck = [];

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

function shuffleDeck(deck) {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

const games = new Map();

app.prepare().then(() => {
  const httpServer = createServer(handler);
  
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('createGame', ({ playerName }) => {
      const gameId = Math.random().toString(36).substring(7);
      const deck = shuffleDeck(createDeck());
      
      const player = {
        id: socket.id,
        name: playerName,
        hand: deck.slice(0, 7)
      };

      const topCard = deck[7];
      const drawPile = deck.slice(8);

      const game = {
        id: gameId,
        players: [player],
        currentPlayerIndex: 0,
        direction: 1,
        drawPile,
        discardPile: [topCard],
        currentColor: topCard.color === 'wild' ? 'red' : topCard.color,
        gameStarted: false,
        winner: null
      };

      games.set(gameId, game);
      socket.join(gameId);
      socket.emit('gameCreated', { gameId, gameState: game });
    });

    socket.on('joinGame', ({ gameId, playerName }) => {
      const game = games.get(gameId);
      
      if (!game) {
        socket.emit('error', { message: 'Game not found' });
        return;
      }

      if (game.gameStarted) {
        socket.emit('error', { message: 'Game already started' });
        return;
      }

      if (game.players.length >= 4) {
        socket.emit('error', { message: 'Game is full' });
        return;
      }

      const hand = game.drawPile.splice(0, 7);
      const player = {
        id: socket.id,
        name: playerName,
        hand
      };

      game.players.push(player);
      socket.join(gameId);
      
      io.to(gameId).emit('gameUpdated', { gameState: game });
    });

    socket.on('startGame', ({ gameId }) => {
      const game = games.get(gameId);
      
      if (!game) {
        socket.emit('error', { message: 'Game not found' });
        return;
      }

      if (game.players.length < 2) {
        socket.emit('error', { message: 'Need at least 2 players' });
        return;
      }

      game.gameStarted = true;
      io.to(gameId).emit('gameUpdated', { gameState: game });
    });

    socket.on('playCard', ({ gameId, cardId, chosenColor }) => {
      const game = games.get(gameId);
      
      if (!game || !game.gameStarted) {
        return;
      }

      const currentPlayer = game.players[game.currentPlayerIndex];
      if (currentPlayer.id !== socket.id) {
        socket.emit('error', { message: 'Not your turn' });
        return;
      }

      const cardIndex = currentPlayer.hand.findIndex(c => c.id === cardId);
      if (cardIndex === -1) {
        return;
      }

      const card = currentPlayer.hand[cardIndex];
      const topCard = game.discardPile[game.discardPile.length - 1];

      const canPlay = card.color === 'wild' || 
                     card.color === game.currentColor || 
                     card.value === topCard.value;

      if (!canPlay) {
        socket.emit('error', { message: 'Invalid move' });
        return;
      }

      currentPlayer.hand.splice(cardIndex, 1);
      game.discardPile.push(card);

      if (card.color === 'wild') {
        game.currentColor = chosenColor || 'red';
      } else {
        game.currentColor = card.color;
      }

      if (currentPlayer.hand.length === 0) {
        game.winner = currentPlayer.name;
        io.to(gameId).emit('gameUpdated', { gameState: game });
        return;
      }

      if (card.value === 'skip') {
        game.currentPlayerIndex = getNextPlayerIndex(
          game.currentPlayerIndex,
          game.players.length,
          game.direction
        );
      } else if (card.value === 'reverse') {
        game.direction = game.direction === 1 ? -1 : 1;
        if (game.players.length === 2) {
          game.currentPlayerIndex = getNextPlayerIndex(
            game.currentPlayerIndex,
            game.players.length,
            game.direction
          );
        }
      } else if (card.value === 'draw2') {
        const nextIndex = getNextPlayerIndex(
          game.currentPlayerIndex,
          game.players.length,
          game.direction
        );
        const nextPlayer = game.players[nextIndex];
        const drawnCards = game.drawPile.splice(0, 2);
        nextPlayer.hand.push(...drawnCards);
        
        game.currentPlayerIndex = getNextPlayerIndex(
          nextIndex,
          game.players.length,
          game.direction
        );
      } else if (card.value === 'wild4') {
        const nextIndex = getNextPlayerIndex(
          game.currentPlayerIndex,
          game.players.length,
          game.direction
        );
        const nextPlayer = game.players[nextIndex];
        const drawnCards = game.drawPile.splice(0, 4);
        nextPlayer.hand.push(...drawnCards);
        
        game.currentPlayerIndex = getNextPlayerIndex(
          nextIndex,
          game.players.length,
          game.direction
        );
      } else {
        game.currentPlayerIndex = getNextPlayerIndex(
          game.currentPlayerIndex,
          game.players.length,
          game.direction
        );
      }

      io.to(gameId).emit('gameUpdated', { gameState: game });
    });

    socket.on('drawCard', ({ gameId }) => {
      const game = games.get(gameId);
      
      if (!game || !game.gameStarted) {
        return;
      }

      const currentPlayer = game.players[game.currentPlayerIndex];
      if (currentPlayer.id !== socket.id) {
        return;
      }

      if (game.drawPile.length === 0) {
        const topCard = game.discardPile.pop();
        game.drawPile = shuffleDeck(game.discardPile);
        game.discardPile = [topCard];
      }

      const drawnCard = game.drawPile.shift();
      currentPlayer.hand.push(drawnCard);

      game.currentPlayerIndex = getNextPlayerIndex(
        game.currentPlayerIndex,
        game.players.length,
        game.direction
      );

      io.to(gameId).emit('gameUpdated', { gameState: game });
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
      
      games.forEach((game, gameId) => {
        const playerIndex = game.players.findIndex(p => p.id === socket.id);
        if (playerIndex !== -1) {
          game.players.splice(playerIndex, 1);
          
          if (game.players.length === 0) {
            games.delete(gameId);
          } else {
            if (game.currentPlayerIndex >= game.players.length) {
              game.currentPlayerIndex = 0;
            }
            io.to(gameId).emit('gameUpdated', { gameState: game });
          }
        }
      });
    });
  });

  function getNextPlayerIndex(currentIndex, numPlayers, direction) {
    let nextIndex = currentIndex + direction;
    if (nextIndex < 0) nextIndex = numPlayers - 1;
    if (nextIndex >= numPlayers) nextIndex = 0;
    return nextIndex;
  }

  httpServer
    .once('error', (err) => {
      console.error(err);
      process.exit(1);
    })
    .listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port}`);
    });
});
