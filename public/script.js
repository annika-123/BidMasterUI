const socket = io();

// DOM Elements
const loadingScreen = document.getElementById('loadingScreen');
const mainContainer = document.getElementById('mainContainer');
const teamModal = document.getElementById('teamModal');
const connectionStatus = document.getElementById('connectionStatus');
const statusText = document.getElementById('statusText');
const onlineCount = document.getElementById('onlineCount');
const teamsContainer = document.getElementById('teamsContainer');
const playerCard = document.getElementById('playerCard');
const waitingState = document.getElementById('waitingState');
const auctionControls = document.getElementById('auctionControls');
const playerName = document.getElementById('playerName');
const playerRole = document.getElementById('playerRole');
const playerCountry = document.getElementById('playerCountry');
const basePrice = document.getElementById('basePrice');
const timeLeft = document.getElementById('timeLeft');
const timerProgress = document.getElementById('timerProgress');
const currentBid = document.getElementById('currentBid');
const biddingTeam = document.getElementById('biddingTeam');
const bidInput = document.getElementById('bidInput');
const bidButton = document.getElementById('bidButton');
const passButton = document.getElementById('passButton');
const bidHistory = document.getElementById('bidHistory');
const clearHistory = document.getElementById('clearHistory');
const statusMessages = document.getElementById('statusMessages');
const celebrationOverlay = document.getElementById('celebrationOverlay');
const celebrationText = document.getElementById('celebrationText');
const celebrationDetails = document.getElementById('celebrationDetails');

// Game State
let gameState = null;
let selectedTeam = null;
let bidHistoryData = [];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        hideLoadingScreen();
    }, 2000);
    
    setupEventListeners();
});

// Socket Events
socket.on('connect', () => {
    updateConnectionStatus(true);
    showStatusMessage('Connected to server', 'Connected successfully', 'success');
});

socket.on('disconnect', () => {
    updateConnectionStatus(false);
    showStatusMessage('Connection lost', 'Attempting to reconnect...', 'error');
});

socket.on('gameState', (state) => {
    gameState = state;
    updateUI();
});

socket.on('userUpdate', (data) => {
    updateOnlineCount(data.connectedCount);
    updateTeamAvailability(data.teams);
});

socket.on('teamSelected', (teamName) => {
    selectedTeam = teamName;
    teamModal.classList.remove('active');
    showStatusMessage('Team Selected', `You are now ${teamName}`, 'success');
    updateMyTeamIndicator();
});

socket.on('teamTaken', (teamName) => {
    showStatusMessage('Team Unavailable', `${teamName} is already taken`, 'error');
});

socket.on('auctionStarted', (player) => {
    showPlayerCard(player);
    showAuctionControls();
    hideWaitingState();
    clearCelebrationOverlay();
    showStatusMessage('Auction Started', `${player.name} is up for bidding`, 'success');
});

socket.on('bidPlaced', (data) => {
    updateCurrentBid(data.amount, data.team);
    addBidToHistory(data);
    playBidAnimation();
    showStatusMessage('New Bid', `${data.team}: ₹${data.amount}`, 'warning');
});

socket.on('timerUpdate', (time) => {
    updateTimer(time);
});

socket.on('playerSold', (data) => {
    showCelebration(`${data.player.name} SOLD!`, `${data.team} - ₹${data.price}`);
    showStatusMessage('Player Sold', `${data.player.name} sold to ${data.team}`, 'success');
    setTimeout(() => {
        clearCelebrationOverlay();
        resetAuctionState();
        showStatusMessage('Next Player', 'Preparing next player for auction...', 'info');
    }, 2500);
});

socket.on('playerUnsold', (player) => {
    showCelebration(`${player.name} UNSOLD`, 'No bids received');
    showStatusMessage('Player Unsold', `${player.name} remains unsold`, 'warning');
    setTimeout(() => {
        clearCelebrationOverlay();
        resetAuctionState();
        showStatusMessage('Next Player', 'Preparing next player for auction...', 'info');
    }, 2500);
});

socket.on('auctionComplete', (teams) => {
    showCelebration('Auction Complete!', 'All players have been auctioned');
    showStatusMessage('Auction Complete', 'All players have been sold or passed', 'success');
});

socket.on('playerPassed', (team) => {
    showStatusMessage('Team Passed', `${team} passed on this player`, 'warning');
});

socket.on('error', (message) => {
    showStatusMessage('Error', message, 'error');
    shakeElement(bidButton);
});

socket.on('readyToStart', (data) => {
    showStatusMessage('Ready to Start', data.message, 'success');
    
    // Update waiting state to show ready status
    const waitingMessage = document.getElementById('waitingMessage');
    const startControls = document.getElementById('startControls');
    
    if (waitingMessage) {
        waitingMessage.textContent = `${data.message} Ready to begin!`;
    }
    
    if (startControls && selectedTeam) {
        startControls.style.display = 'block';
    }
});

// Event Listeners
function setupEventListeners() {
    // Team selection
    document.querySelectorAll('.team-card').forEach(card => {
        card.addEventListener('click', () => {
            if (!card.classList.contains('taken')) {
                selectTeam(card.dataset.team);
            }
        });
    });

    // Bid controls
    bidButton.addEventListener('click', placeBid);
    passButton.addEventListener('click', passPlayer);
    
    bidInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            placeBid();
        }
    });

    bidInput.addEventListener('input', (e) => {
        const value = parseInt(e.target.value);
        const minBid = gameState?.currentBid ? gameState.currentBid + 10 : gameState?.currentPlayer?.basePrice || 0;
        
        if (value && value >= minBid) {
            bidButton.disabled = false;
        } else {
            bidButton.disabled = true;
        }
    });

    // Clear bid history
    clearHistory.addEventListener('click', () => {
        bidHistoryData = [];
        updateBidHistory();
        showStatusMessage('History Cleared', 'Bid history has been cleared', 'success');
    });

    // Quick start auction button
    const quickStartButton = document.getElementById('quickStartAuction');
    if (quickStartButton) {
        quickStartButton.addEventListener('click', () => {
            socket.emit('startAuction');
            showStatusMessage('Starting Auction', 'Auction is beginning...', 'info');
        });
    }
}

// UI Functions
function hideLoadingScreen() {
    loadingScreen.classList.add('hidden');
    mainContainer.classList.remove('hidden');
}

function updateConnectionStatus(connected) {
    connectionStatus.classList.toggle('online', connected);
    statusText.textContent = connected ? 'Connected' : 'Disconnected';
}

function updateOnlineCount(count) {
    onlineCount.textContent = `${count} online`;
}

function selectTeam(teamName) {
    // Check if team is already taken
    const teamCard = document.querySelector(`[data-team="${teamName}"]`);
    if (teamCard.classList.contains('taken')) {
        showStatusMessage('Team Unavailable', `${teamName} is already selected by another user`, 'error');
        return;
    }
    
    socket.emit('selectTeam', teamName);
    
    // Visual feedback
    document.querySelectorAll('.team-card').forEach(card => {
        card.classList.remove('selected');
    });
    teamCard.classList.add('selected');
}

function updateTeamAvailability(takenTeams) {
    document.querySelectorAll('.team-card').forEach(card => {
        const teamName = card.dataset.team;
        if (takenTeams.includes(teamName)) {
            card.classList.add('taken');
        } else {
            card.classList.remove('taken');
        }
    });
}

function updateUI() {
    if (!gameState) return;
    
    updateTeamsList();
    
    if (gameState.auctionActive && gameState.currentPlayer) {
        showPlayerCard(gameState.currentPlayer);
        showAuctionControls();
        hideWaitingState();
        updateCurrentBid(gameState.currentBid, gameState.highestBidder);
        updateTimer(gameState.timeLeft);
    } else {
        hidePlayerCard();
        hideAuctionControls();
        showWaitingState();
    }
}

function updateTeamsList() {
    if (!gameState) return;
    
    teamsContainer.innerHTML = '';
    
    gameState.teams.forEach(team => {
        const teamElement = document.createElement('div');
        teamElement.className = `team-item ${team.name === selectedTeam ? 'my-team' : ''}`;
        
        const teamColor = getTeamColor(team.name);
        
        teamElement.innerHTML = `
            <div class="team-header">
                <div class="team-avatar" style="background: ${teamColor}">
                    ${getTeamIcon(team.name)}
                </div>
                <div class="team-name">${team.name.split(' ').map(word => word.charAt(0)).join('')}</div>
                ${team.name === selectedTeam ? '<i class="fas fa-crown" style="color: var(--accent-color);"></i>' : ''}
            </div>
            <div class="team-info">
                <div class="team-budget">₹${team.budget}</div>
                <div class="team-players">${team.players.length} players</div>
            </div>
        `;
        
        teamsContainer.appendChild(teamElement);
    });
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

function updateMyTeamIndicator() {
    updateTeamsList();
}

function showPlayerCard(player) {
    if (!player) return;
    
    playerName.textContent = player.name;
    playerRole.textContent = player.role || 'All-rounder';
    playerCountry.textContent = player.country || 'Unknown';
    basePrice.textContent = `₹${player.basePrice}`;
    
    playerCard.style.display = 'block';
    playerCard.classList.add('slide-up');
}

function hidePlayerCard() {
    playerCard.style.display = 'none';
}

function showWaitingState() {
    waitingState.style.display = 'block';
}

function hideWaitingState() {
    waitingState.style.display = 'none';
}

function showAuctionControls() {
    auctionControls.style.display = 'block';
    
    if (gameState?.currentPlayer) {
        const minBid = gameState.currentBid > 0 ? gameState.currentBid + 10 : gameState.currentPlayer.basePrice;
        bidInput.placeholder = `Min bid: ₹${minBid}`;
        bidInput.min = minBid;
        bidInput.value = minBid;
    }
}

function hideAuctionControls() {
    auctionControls.style.display = 'none';
}

function updateTimer(time) {
    timeLeft.textContent = time;
    
    // Update progress circle
    const circumference = 2 * Math.PI * 45;
    const progress = (time / 20) * circumference;
    timerProgress.style.strokeDashoffset = circumference - progress;
    
    // Change color based on time left
    timerProgress.classList.remove('warning', 'danger');
    if (time <= 5) {
        timerProgress.classList.add('danger');
    } else if (time <= 10) {
        timerProgress.classList.add('warning');
    }
}

function updateCurrentBid(amount, team) {
    if (amount > 0) {
        currentBid.textContent = `₹${amount}`;
        biddingTeam.textContent = team || '';
    } else {
        currentBid.textContent = 'No bids yet';
        biddingTeam.textContent = '';
    }
}

function placeBid() {
    const amount = parseInt(bidInput.value);
    if (!amount || amount <= 0) {
        showStatusMessage('Invalid Bid', 'Please enter a valid bid amount', 'error');
        shakeElement(bidInput);
        return;
    }
    
    const minBid = gameState?.currentBid ? gameState.currentBid + 10 : gameState?.currentPlayer?.basePrice || 0;
    if (amount < minBid) {
        showStatusMessage('Bid Too Low', `Minimum bid is ₹${minBid}`, 'error');
        shakeElement(bidInput);
        return;
    }
    
    // Check team budget
    const myTeam = gameState?.teams.find(t => t.name === selectedTeam);
    if (myTeam && amount > myTeam.budget) {
        showStatusMessage('Insufficient Budget', `You only have ₹${myTeam.budget} left`, 'error');
        shakeElement(bidInput);
        return;
    }
    
    socket.emit('placeBid', amount);
    
    // Visual feedback
    bidButton.disabled = true;
    setTimeout(() => {
        bidButton.disabled = false;
    }, 1000);
}

function passPlayer() {
    socket.emit('pass');
    
    // Visual feedback
    passButton.disabled = true;
    setTimeout(() => {
        passButton.disabled = false;
    }, 1000);
}

function addBidToHistory(bidData) {
    bidHistoryData.unshift({
        ...bidData,
        timestamp: new Date().toLocaleTimeString()
    });
    
    // Keep only last 20 bids
    if (bidHistoryData.length > 20) {
        bidHistoryData = bidHistoryData.slice(0, 20);
    }
    
    updateBidHistory();
}

function updateBidHistory() {
    if (bidHistoryData.length === 0) {
        bidHistory.innerHTML = `
            <div class="no-bids">
                <i class="fas fa-info-circle"></i>
                <p>No bids placed yet</p>
            </div>
        `;
        return;
    }
    
    bidHistory.innerHTML = bidHistoryData.map(bid => `
        <div class="bid-item">
            <div class="bid-header">
                <div class="bid-team">${bid.team}</div>
                <div class="bid-amount">₹${bid.amount}</div>
            </div>
            <div class="bid-time">${bid.timestamp}</div>
        </div>
    `).join('');
}

function playBidAnimation() {
    // Add pulse animation to current bid display
    const bidAmountEl = document.getElementById('currentBid');
    bidAmountEl.classList.add('pulse');
    setTimeout(() => {
        bidAmountEl.classList.remove('pulse');
    }, 500);
}

function showCelebration(title, details) {
    celebrationText.textContent = title;
    celebrationDetails.textContent = details;
    celebrationOverlay.classList.add('active');
}

function clearCelebrationOverlay() {
    celebrationOverlay.classList.remove('active');
}

function resetAuctionState() {
    hidePlayerCard();
    hideAuctionControls();
    showWaitingState();
    bidInput.value = '';
    bidButton.disabled = false;
    passButton.disabled = false;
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
                <div class="message-subtitle">${message}</div>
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

function shakeElement(element) {
    element.style.animation = 'shake 0.5s ease-in-out';
    setTimeout(() => {
        element.style.animation = '';
    }, 500);
}

// CSS for additional animations
const additionalStyles = `
@keyframes slideOutRight {
    to {
        opacity: 0;
        transform: translateX(100%);
    }
}

.pulse {
    animation: pulse 0.5s ease-in-out !important;
}

.slide-up {
    animation: slideUp 0.5s ease !important;
}
`;

// Inject additional styles
const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    socket.disconnect();
});
