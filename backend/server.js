const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const fs = require('fs');
const { startAuction, placeBid, passOnPlayer } = require('../utils/auctionLogic');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 5000;

// Serve static files
app.use(express.static(path.join(__dirname, '../public')));

// Game state
let gameState = {
    players: [],
    teams: [
        { name: 'Mumbai Indians', budget: 1000, players: [], color: '#004BA0' },
        { name: 'Royal Challengers Bangalore', budget: 1000, players: [], color: '#EC1C24' },
        { name: 'Chennai Super Kings', budget: 1000, players: [], color: '#FFFF3C' }
    ],
    currentPlayer: null,
    currentBid: 0,
    highestBidder: null,
    timeLeft: 20,
    auctionActive: false,
    playerIndex: 0,
    connectedUsers: new Map()
};

// Load players data
try {
    const playersData = fs.readFileSync(path.join(__dirname, '../data/players.json'), 'utf8');
    gameState.players = JSON.parse(playersData);
    console.log(`Loaded ${gameState.players.length} players`);
} catch (error) {
    console.error('Error loading players data:', error);
    gameState.players = [];
}

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/admin.html'));
});

// Socket connections
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    
    // Send current game state to new connection
    socket.emit('gameState', gameState);
    
    // Handle team selection
    socket.on('selectTeam', (teamName) => {
        // Check if team is already taken
        const existingUser = Array.from(gameState.connectedUsers.values()).find(user => user.team === teamName);
        if (existingUser) {
            socket.emit('teamTaken', teamName);
            return;
        }
        
        gameState.connectedUsers.set(socket.id, { team: teamName });
        socket.emit('teamSelected', teamName);
        
        // Broadcast updated user count
        io.emit('userUpdate', {
            connectedCount: gameState.connectedUsers.size,
            teams: Array.from(gameState.connectedUsers.values()).map(user => user.team)
        });
        
        console.log(`User ${socket.id} selected team: ${teamName}`);
        
        // Check if we should notify about ready to start
        const teamsWithPlayers = Array.from(gameState.connectedUsers.values()).map(user => user.team);
        if (teamsWithPlayers.length >= 1 && !gameState.auctionActive) {
            io.emit('readyToStart', {
                message: `${teamsWithPlayers.length} team(s) ready! Admin can start the auction.`
            });
        }
    });
    
    // Handle bid placement
    socket.on('placeBid', (bidAmount) => {
        const user = gameState.connectedUsers.get(socket.id);
        if (!user || !user.team) {
            socket.emit('error', 'You must select a team first');
            return;
        }
        
        const result = placeBid(gameState, user.team, bidAmount);
        if (result.success) {
            io.emit('bidPlaced', {
                team: user.team,
                amount: bidAmount,
                player: gameState.currentPlayer
            });
            io.emit('gameState', gameState);
        } else {
            socket.emit('error', result.message);
        }
    });
    
    // Handle pass
    socket.on('pass', () => {
        const user = gameState.connectedUsers.get(socket.id);
        if (!user || !user.team) {
            socket.emit('error', 'You must select a team first');
            return;
        }
        
        console.log(`${user.team} passed on ${gameState.currentPlayer?.name}`);
        // Just emit the pass event, timer will handle the rest
        io.emit('playerPassed', user.team);
    });
    
    // Admin controls
    socket.on('startAuction', () => {
        if (gameState.playerIndex < gameState.players.length) {
            const result = startAuction(gameState);
            if (result.success) {
                io.emit('auctionStarted', gameState.currentPlayer);
                io.emit('gameState', gameState);
                startTimer();
            }
        }
    });
    
    socket.on('nextPlayer', () => {
        clearInterval(timerInterval); // Stop current timer if running
        moveToNextPlayer();
    });
    
    socket.on('resetAuction', () => {
        // Reset game state
        gameState.teams.forEach(team => {
            team.budget = 1000;
            team.players = [];
        });
        gameState.currentPlayer = null;
        gameState.currentBid = 0;
        gameState.highestBidder = null;
        gameState.timeLeft = 20;
        gameState.auctionActive = false;
        gameState.playerIndex = 0;
        
        io.emit('auctionReset');
        io.emit('gameState', gameState);
    });
    
    // Handle disconnection
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        gameState.connectedUsers.delete(socket.id);
        
        // Broadcast updated user count
        io.emit('userUpdate', {
            connectedCount: gameState.connectedUsers.size,
            teams: Array.from(gameState.connectedUsers.values()).map(user => user.team)
        });
    });
});

// Timer function
let timerInterval;

function startTimer() {
    clearInterval(timerInterval);
    gameState.timeLeft = 20;
    gameState.auctionActive = true;
    
    timerInterval = setInterval(() => {
        gameState.timeLeft--;
        io.emit('timerUpdate', gameState.timeLeft);
        
        if (gameState.timeLeft <= 0) {
            clearInterval(timerInterval);
            endCurrentAuction();
        }
    }, 1000);
}

function endCurrentAuction() {
    gameState.auctionActive = false;
    
    if (gameState.highestBidder) {
        // Player sold
        const team = gameState.teams.find(t => t.name === gameState.highestBidder);
        if (team) {
            team.players.push({
                ...gameState.currentPlayer,
                soldPrice: gameState.currentBid
            });
            team.budget -= gameState.currentBid;
        }
        
        io.emit('playerSold', {
            player: gameState.currentPlayer,
            team: gameState.highestBidder,
            price: gameState.currentBid
        });
    } else {
        // Player unsold
        io.emit('playerUnsold', gameState.currentPlayer);
    }
    
    // Reset for next player
    gameState.currentBid = 0;
    gameState.highestBidder = null;
    io.emit('gameState', gameState);
    
    // Auto-move to next player after 3 seconds
    setTimeout(() => {
        moveToNextPlayer();
    }, 3000);
}

function moveToNextPlayer() {
    gameState.playerIndex++;
    
    if (gameState.playerIndex < gameState.players.length) {
        // Start auction for next player
        const result = startAuction(gameState);
        if (result.success) {
            io.emit('auctionStarted', gameState.currentPlayer);
            io.emit('gameState', gameState);
            startTimer();
            console.log(`Auto-started next player: ${gameState.currentPlayer.name}`);
        }
    } else {
        // Auction complete
        gameState.auctionActive = false;
        io.emit('auctionComplete', gameState.teams);
        console.log('Auction completed - all players processed');
    }
}

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
});
