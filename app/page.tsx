'use client';

import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface Card {
  color: 'red' | 'blue' | 'green' | 'yellow' | 'wild';
  value: string;
  id: string;
}

interface Player {
  id: string;
  name: string;
  hand: Card[];
}

interface GameState {
  id?: string;
  players: Player[];
  currentPlayerIndex: number;
  direction: 1 | -1;
  drawPile: Card[];
  discardPile: Card[];
  currentColor: string;
  gameStarted: boolean;
  winner: string | null;
}

export default function Home() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [gameId, setGameId] = useState('');
  const [myPlayerId, setMyPlayerId] = useState('');
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const socketInstance = io();
    setSocket(socketInstance);
    setMyPlayerId(socketInstance.id || '');

    socketInstance.on('connect', () => {
      setMyPlayerId(socketInstance.id || '');
    });

    socketInstance.on('gameCreated', ({ gameId, gameState }) => {
      setGameId(gameId);
      setGameState(gameState);
    });

    socketInstance.on('gameUpdated', ({ gameState }) => {
      setGameState(gameState);
    });

    socketInstance.on('error', ({ message }) => {
      setError(message);
      setTimeout(() => setError(''), 3000);
    });

    return () => {
      socketInstance.disconnect();
    };
  }, []);

  const createGame = () => {
    if (playerName && socket) {
      socket.emit('createGame', { playerName });
    }
  };

  const joinGame = () => {
    if (playerName && gameId && socket) {
      socket.emit('joinGame', { gameId, playerName });
    }
  };

  const startGame = () => {
    if (gameId && socket) {
      socket.emit('startGame', { gameId });
    }
  };

  const playCard = (cardId: string, card: Card) => {
    if (card.color === 'wild') {
      setSelectedCard(cardId);
      setShowColorPicker(true);
    } else {
      socket?.emit('playCard', { gameId, cardId });
    }
  };

  const chooseColor = (color: string) => {
    if (selectedCard && socket) {
      socket.emit('playCard', { gameId, cardId: selectedCard, chosenColor: color });
      setShowColorPicker(false);
      setSelectedCard(null);
    }
  };

  const drawCard = () => {
    if (socket) {
      socket.emit('drawCard', { gameId });
    }
  };

  const getCardColor = (color: string) => {
    switch (color) {
      case 'red': return 'bg-red-500';
      case 'blue': return 'bg-blue-500';
      case 'green': return 'bg-green-500';
      case 'yellow': return 'bg-yellow-400';
      case 'wild': return 'bg-gradient-to-r from-red-500 via-blue-500 to-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getCardDisplay = (value: string) => {
    switch (value) {
      case 'skip': return '⊘';
      case 'reverse': return '↔';
      case 'draw2': return '+2';
      case 'wild': return 'W';
      case 'wild4': return '+4';
      default: return value;
    }
  };

  const myPlayer = gameState?.players.find(p => p.id === myPlayerId);
  const isMyTurn = gameState?.players[gameState.currentPlayerIndex]?.id === myPlayerId;
  const topCard = gameState?.discardPile[gameState.discardPile.length - 1];

  if (!gameState) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-purple-900 to-indigo-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full">
          <h1 className="text-4xl font-bold text-center mb-8 text-purple-900">UNO</h1>
          
          <input
            type="text"
            placeholder="Your Name"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-4 text-black"
          />

          <button
            onClick={createGame}
            className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 mb-3"
          >
            Create Game
          </button>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Game ID"
              value={gameId}
              onChange={(e) => setGameId(e.target.value)}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-black"
            />
            <button
              onClick={joinGame}
              className="bg-green-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-green-700"
            >
              Join
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-900 to-indigo-900 p-4">
      {error && (
        <div className="fixed top-4 right-4 bg-red-500 text-white px-6 py-3 rounded-lg shadow-lg z-50">
          {error}
        </div>
      )}

      {showColorPicker && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6">
            <h3 className="text-xl font-bold mb-4 text-black">Choose a color:</h3>
            <div className="flex gap-3">
              {['red', 'blue', 'green', 'yellow'].map(color => (
                <button
                  key={color}
                  onClick={() => chooseColor(color)}
                  className={`w-16 h-16 rounded-lg ${getCardColor(color)}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div className="text-white">
            <h1 className="text-3xl font-bold">UNO</h1>
            <p className="text-sm">Game ID: {gameId}</p>
          </div>
          
          {!gameState.gameStarted && gameState.players[0]?.id === myPlayerId && (
            <button
              onClick={startGame}
              className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700"
            >
              Start Game
            </button>
          )}

          {gameState.winner && (
            <div className="bg-yellow-400 text-black px-6 py-3 rounded-lg font-bold text-xl">
              🎉 {gameState.winner} wins!
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {gameState.players.map((player, idx) => (
            <div
              key={player.id}
              className={`bg-white rounded-lg p-4 ${
                idx === gameState.currentPlayerIndex ? 'ring-4 ring-yellow-400' : ''
              }`}
            >
              <div className="font-semibold text-black">{player.name}</div>
              <div className="text-sm text-gray-600">{player.hand.length} cards</div>
              {player.id === myPlayerId && <div className="text-xs text-purple-600">You</div>}
            </div>
          ))}
        </div>

        {gameState.gameStarted && !gameState.winner && (
          <div className="bg-white bg-opacity-10 rounded-lg p-6 mb-6">
            <div className="flex items-center justify-center gap-8">
              <div className="text-center">
                <div className="text-white mb-2 font-semibold">Draw Pile</div>
                <div className="w-24 h-36 bg-gray-700 rounded-lg flex items-center justify-center text-white font-bold">
                  {gameState.drawPile.length}
                </div>
                {isMyTurn && (
                  <button
                    onClick={drawCard}
                    className="mt-3 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                  >
                    Draw Card
                  </button>
                )}
              </div>

              <div className="text-center">
                <div className="text-white mb-2 font-semibold">Current Card</div>
                {topCard && (
                  <div className={`w-24 h-36 ${getCardColor(topCard.color === 'wild' ? gameState.currentColor : topCard.color)} rounded-lg flex items-center justify-center text-white font-bold text-3xl shadow-lg`}>
                    {getCardDisplay(topCard.value)}
                  </div>
                )}
                <div className="mt-2 text-yellow-400 font-semibold">
                  Color: {gameState.currentColor}
                </div>
              </div>
            </div>

            <div className="text-center mt-4">
              {isMyTurn ? (
                <div className="text-yellow-400 font-bold text-xl">YOUR TURN!</div>
              ) : (
                <div className="text-white">
                  Waiting for {gameState.players[gameState.currentPlayerIndex]?.name}...
                </div>
              )}
            </div>
          </div>
        )}

        {myPlayer && (
          <div className="bg-white bg-opacity-10 rounded-lg p-6">
            <h2 className="text-white font-semibold mb-4 text-lg">Your Hand</h2>
            <div className="flex flex-wrap gap-3">
              {myPlayer.hand.map(card => (
                <button
                  key={card.id}
                  onClick={() => isMyTurn && gameState.gameStarted ? playCard(card.id, card) : null}
                  disabled={!isMyTurn || !gameState.gameStarted}
                  className={`w-20 h-28 ${getCardColor(card.color)} rounded-lg flex items-center justify-center text-white font-bold text-2xl shadow-lg transition-transform hover:scale-110 ${
                    !isMyTurn || !gameState.gameStarted ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  {getCardDisplay(card.value)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
