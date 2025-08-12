const socket = io();

// DOM Elements
const connectedUsers = document.getElementById('connectedUsers');
const auctionTime = document.getElementById('auctionTime');
const connectionStatus = document.getElementById('connectionStatus');
const statusText = document.getElementById('statusText');
const currentPlayerIndex = document.getElementById('currentPlayerIndex');
const totalPlayers = document.getElementById('totalPlayers');
const playerDisplay = document.getElementById('playerDisplay');
const playerDetails = document.getElementById('playerDetails');
const playerName = document.getElementById('playerName');
const playerRole = document.getElementById('playerRole');
const playerCountry = document.getElementById('playerCountry');
const playerBasePrice = document.getElementById('playerBasePrice');
const currentBid = document.getElementById('currentBid');
const highestBidder = document.getElementById('highestBidder');
const teamsGrid = document.getElementById('teamsGrid');
const activityList = document.getElementById('activityList');
const statusMessages = document.getElementById('statusMessages');
const auctionCompleteModal = document.getElementById('auctionCompleteModal');
const auctionSummary = document.getElementById('auctionSummary');

// Control buttons
const startAuction = document.getElementById('startAuction');
const nextPlayer = document.getElementById('nextPlayer');
const resetAuction = document.getElementById('resetAuction');
const pauseAuction = document.getElementById('pauseAuction');
const extendTime = document.getElementById('extendTime');
const skipPlayer = document.getElementById('skipPlayer');
const clearActivity = document.getElementById('clearActivity');
const exportResults = document.getElementById('exportResults');
const startNewAuction = document.getElementById('startNewAuction');

// Game State
let gameState = null;
let activityData = [];
let isPaused = false;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    updateUI();
});

// Socket Events
socket.on('connect', () => {
    updateConnectionStatus(true);
    showStatusMessage('Admin Connected', 'Successfully connected to server', 'success');
});

socket.on('disconnect', () => {
    updateConnectionStatus(false);
    showStatusMessage('Connection Lost', 'Attempting to reconnect...', 'error');
});

socket.on('gameState', (state) => {
    gameState = state;
    updateUI();
});

socket.on('userUpdate', (data) => {
    updateConnectedUsers(data.connectedCount);
    addActivity('system', 'User Update', `${data.connectedCount} users connected`);
});

socket.on('auctionStarted', (player) => {
    addActivity('system', 'Auction Started', `${player.name} auction began`);
    showStatusMessage('Auction Started', `${player.name} is now up for bidding`, 'success');
});

socket.on('bidPlaced', (data) => {
    addActivity('bid', 'New Bid', `${data.team} bid ₹${data.amount} for ${data.player.name}`);
    showStatusMessage('New Bid', `${data.team}: ₹${data.amount}`, 'warning');
});

socket.on('playerSold', (data) => {
    addActivity('sold', 'Player Sold', `${data.player.name} sold to ${data.team} for ₹${data.price}`);
    showStatusMessage('Player Sold', `${data.player.name} → ${data.team} (₹${data.price})`, 'success');
});

socket.on('playerUnsold', (player) => {
    addActivity('unsold', 'Player Unsold', `${player.name} went unsold`);
    showStatusMessage('Player Unsold', `${player.name} received no bids`, 'warning');
});

socket.on('timerUpdate', (time) => {
    updateTimer(time);
});

socket.on('auctionComplete', (teams) => {
    addActivity('system', 'Auction Complete', 'All players have been auctioned');
    showAuctionCompleteModal(teams);
    showStatusMessage('Auction Complete', 'All players have been processed', 'success');
});

socket.on('playerPassed', (team) => {
    addActivity('system', 'Team Passed', `${team} passed on current player`);
});

// Event Listeners
function setupEventListeners() {
    startAuction.addEventListener('click', () => {
        socket.emit('startAuction');
        startAuction.disabled = true;
        setTimeout(() => startAuction.disabled = false, 2000);
    });

    nextPlayer.addEventListener('click', () => {
        socket.emit('nextPlayer');
        nextPlayer.disabled = true;
        setTimeout(() => nextPlayer.disabled = false, 2000);
    });

    resetAuction.addEventListener('click', () => {
        if (confirm('Are you sure you want to reset the entire auction? This cannot be undone.')) {
            socket.emit('resetAuction');
            activityData = [];
            updateActivityFeed();
            showStatusMessage('Auction Reset', 'All data has been cleared', 'warning');
        }
    });

    pauseAuction.addEventListener('click', () => {
        // Note: Pause functionality would need to be implemented in server
        isPaused = !isPaused;
        pauseAuction.innerHTML = isPaused ? 
            '<i class="fas fa-play"></i> Resume' : 
            '<i class="fas fa-pause"></i> Pause';
        showStatusMessage(isPaused ? 'Auction Paused' : 'Auction Resumed', '', 'info');
    });

    extendTime.addEventListener('click', () => {
        // Note: Extend time functionality would need to be implemented in server
        showStatusMessage('Time Extended', 'Added 10 seconds to current auction', 'info');
    });

    skipPlayer.addEventListener('click', () => {
        if (confirm('Skip current player? They will be marked as unsold.')) {
            socket.emit('nextPlayer');
            showStatusMessage('Player Skipped', 'Moved to next player', 'warning');
        }
    });

    clearActivity.addEventListener('click', () => {
        activityData = [];
        updateActivityFeed();
        showStatusMessage('Activity Cleared', 'Activity feed has been cleared', 'info');
    });

    exportResults.addEventListener('click', () => {
        exportAuctionResults();
    });

    startNewAuction.addEventListener('click', () => {
        auctionCompleteModal.classList.remove('active');
        socket.emit('resetAuction');
    });
}

// UI Update Functions
function updateConnectionStatus(connected) {
    connectionStatus.classList.toggle('online', connected);
    statusText.textContent = connected ? 'Connected' : 'Disconnected';
}

function updateConnectedUsers(count) {
    connectedUsers.textContent = count;
    
    // Also update the user count in the control panel
    const userCountEl = document.getElementById('userCount');
    if (userCountEl) {
        userCountEl.textContent = count;
    }
}

function updateTimer(time) {
    const minutes = Math.floor(time / 60);
    const seconds = time % 60;
    auctionTime.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function updateUI() {
    if (!gameState) return;

    updatePlayerDisplay();
    updateTeamsGrid();
    updatePlayerCounter();
}

function updatePlayerDisplay() {
    if (!gameState || !gameState.currentPlayer) {
        playerDisplay.innerHTML = `
            <div class="player-placeholder">
                <i class="fas fa-user-plus"></i>
                <h3>No player selected</h3>
                <p>Start the auction to begin</p>
            </div>
        `;
        playerDetails.style.display = 'none';
        return;
    }

    const player = gameState.currentPlayer;
    playerDisplay.innerHTML = `
        <div class="player-card-admin">
            <div class="player-avatar">
                <i class="fas fa-user-circle"></i>
            </div>
            <h3>${player.name}</h3>
            <div class="player-meta">
                <span class="meta-item">${player.role || 'All-rounder'}</span>
                <span class="meta-item">${player.country || 'Unknown'}</span>
            </div>
        </div>
    `;

    // Update player details
    playerName.textContent = player.name;
    playerRole.textContent = player.role || 'All-rounder';
    playerCountry.textContent = player.country || 'Unknown';
    playerBasePrice.textContent = `₹${player.basePrice}`;
    
    if (gameState.currentBid > 0) {
        currentBid.textContent = `₹${gameState.currentBid}`;
        highestBidder.textContent = gameState.highestBidder || 'None';
    } else {
        currentBid.textContent = 'No bids';
        highestBidder.textContent = '-';
    }

    playerDetails.style.display = 'block';
}

function updateTeamsGrid() {
    if (!gameState) return;

    teamsGrid.innerHTML = gameState.teams.map(team => {
        const teamColor = getTeamColor(team.name);
        return `
            <div class="team-card-admin">
                <div class="team-logo-admin" style="background: ${teamColor}">
                    ${getTeamIcon(team.name)}
                </div>
                <div class="team-name-admin">${team.name.split(' ').slice(-1)[0]}</div>
                <div class="team-stats-admin">
                    <div class="budget-amount">₹${team.budget}</div>
                    <div class="players-count">${team.players.length} players</div>
                </div>
            </div>
        `;
    }).join('');
}

function updatePlayerCounter() {
    if (!gameState) return;
    
    currentPlayerIndex.textContent = gameState.playerIndex + 1;
    totalPlayers.textContent = gameState.players.length;
}

function getTeamColor(teamName) {
    const colors = {
        'Mumbai Indians': 'linear-gradient(135deg, #004BA0, #0066d4)',
        'Royal Challengers Bangalore': 'linear-gradient(135deg, #EC1C24, #ff4444)',
        'Chennai Super Kings': 'linear-gradient(135deg, #ffcc00, #FFFF3C)'
    };
    return colors[teamName] || 'linear-gradient(135deg, #666, #999)';
}

function getTeamIcon(teamName) {
    const icons = {
        'Mumbai Indians': '<i class="fas fa-shield-alt"></i>',
        'Royal Challengers Bangalore': '<i class="fas fa-fire"></i>',
        'Chennai Super Kings': '<i class="fas fa-crown"></i>'
    };
    return icons[teamName] || '<i class="fas fa-users"></i>';
}

function addActivity(type, title, description) {
    const activity = {
        type,
        title,
        description,
        timestamp: new Date().toLocaleTimeString()
    };
    
    activityData.unshift(activity);
    
    // Keep only last 50 activities
    if (activityData.length > 50) {
        activityData = activityData.slice(0, 50);
    }
    
    updateActivityFeed();
}

function updateActivityFeed() {
    if (activityData.length === 0) {
        activityList.innerHTML = `
            <div class="no-activity">
                <i class="fas fa-info-circle"></i>
                <p>No activity yet</p>
            </div>
        `;
        return;
    }
    
    activityList.innerHTML = activityData.map(activity => {
        const iconMap = {
            bid: 'fas fa-gavel',
            sold: 'fas fa-check-circle',
            unsold: 'fas fa-times-circle',
            system: 'fas fa-info-circle'
        };
        
        return `
            <div class="activity-item ${activity.type}">
                <div class="activity-header">
                    <div class="activity-type">
                        <i class="${iconMap[activity.type]}"></i>
                        ${activity.title}
                    </div>
                    <div class="activity-time">${activity.timestamp}</div>
                </div>
                <div class="activity-description">${activity.description}</div>
            </div>
        `;
    }).join('');
}

function showAuctionCompleteModal(teams) {
    auctionSummary.innerHTML = teams.map(team => `
        <div class="summary-team">
            <div class="summary-team-header">
                <div class="summary-team-name">${team.name}</div>
                <div class="summary-team-budget">₹${team.budget} left</div>
            </div>
            <div class="summary-players">${team.players.length} players bought</div>
        </div>
    `).join('');
    
    auctionCompleteModal.classList.add('active');
}

function exportAuctionResults() {
    if (!gameState) return;
    
    const results = {
        timestamp: new Date().toISOString(),
        teams: gameState.teams,
        totalPlayers: gameState.players.length,
        playersAuctioned: gameState.playerIndex
    };
    
    const blob = new Blob([JSON.stringify(results, null, 2)], {
        type: 'application/json'
    });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auction-results-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showStatusMessage('Results Exported', 'Auction results downloaded successfully', 'success');
}

function showStatusMessage(title, message, type = 'info') {
    const messageEl = document.createElement('div');
    messageEl.className = `status-message ${type}`;
    
    const iconMap = {
        success: 'fas fa-check-circle',
        error: 'fas fa-exclamation-circle',
        warning: 'fas fa-exclamation-triangle',
        info: 'fas fa-info-circle'
    };
    
    messageEl.innerHTML = `
        <div class="message-content">
            <div class="message-icon">
                <i class="${iconMap[type]}"></i>
            </div>
            <div class="message-text">
                <div class="message-title">${title}</div>
                ${message ? `<div class="message-subtitle">${message}</div>` : ''}
            </div>
        </div>
    `;
    
    statusMessages.appendChild(messageEl);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        messageEl.style.animation = 'slideOutRight 0.3s ease forwards';
        setTimeout(() => {
            if (messageEl.parentNode) {
                messageEl.parentNode.removeChild(messageEl);
            }
        }, 300);
    }, 5000);
}

// Additional CSS for animations
const additionalStyles = `
@keyframes slideOutRight {
    to {
        opacity: 0;
        transform: translateX(100%);
    }
}
`;

const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    socket.disconnect();
});
