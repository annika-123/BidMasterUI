// Auction Logic Utility Functions
// Handles core auction mechanics and business logic

/**
 * Start auction for the current player
 * @param {Object} gameState - Current game state
 * @returns {Object} - Success status and message
 */
function startAuction(gameState) {
    try {
        if (gameState.playerIndex >= gameState.players.length) {
            return {
                success: false,
                message: 'No more players to auction'
            };
        }

        if (gameState.auctionActive) {
            return {
                success: false,
                message: 'Auction already in progress'
            };
        }

        // Set current player
        gameState.currentPlayer = gameState.players[gameState.playerIndex];
        gameState.auctionActive = true;
        gameState.timeLeft = 20;
        gameState.currentBid = 0;
        gameState.highestBidder = null;

        console.log(`Starting auction for: ${gameState.currentPlayer.name}`);

        return {
            success: true,
            message: `Auction started for ${gameState.currentPlayer.name}`,
            player: gameState.currentPlayer
        };
    } catch (error) {
        console.error('Error starting auction:', error);
        return {
            success: false,
            message: 'Failed to start auction'
        };
    }
}

/**
 * Place a bid for a team
 * @param {Object} gameState - Current game state
 * @param {string} teamName - Name of the bidding team
 * @param {number} bidAmount - Amount being bid
 * @returns {Object} - Success status and message
 */
function placeBid(gameState, teamName, bidAmount) {
    try {
        // Validate auction is active
        if (!gameState.auctionActive) {
            return {
                success: false,
                message: 'No auction currently active'
            };
        }

        if (!gameState.currentPlayer) {
            return {
                success: false,
                message: 'No player currently being auctioned'
            };
        }

        // Find the team
        const team = gameState.teams.find(t => t.name === teamName);
        if (!team) {
            return {
                success: false,
                message: 'Team not found'
            };
        }

        // Validate bid amount
        if (typeof bidAmount !== 'number' || bidAmount <= 0) {
            return {
                success: false,
                message: 'Invalid bid amount'
            };
        }

        // Check minimum bid requirement
        const minBid = gameState.currentBid > 0 ? gameState.currentBid + 10 : gameState.currentPlayer.basePrice;
        if (bidAmount < minBid) {
            return {
                success: false,
                message: `Minimum bid is ₹${minBid}`
            };
        }

        // Check team budget
        if (bidAmount > team.budget) {
            return {
                success: false,
                message: `Insufficient budget. Available: ₹${team.budget}`
            };
        }

        // Check if team already has maximum players (optional rule)
        const maxPlayersPerTeam = 11; // Standard cricket team size
        if (team.players.length >= maxPlayersPerTeam) {
            return {
                success: false,
                message: `Team already has maximum ${maxPlayersPerTeam} players`
            };
        }

        // Place the bid
        gameState.currentBid = bidAmount;
        gameState.highestBidder = teamName;

        console.log(`Bid placed: ${teamName} - ₹${bidAmount} for ${gameState.currentPlayer.name}`);

        return {
            success: true,
            message: `Bid placed successfully: ₹${bidAmount}`,
            bidAmount: bidAmount,
            team: teamName,
            player: gameState.currentPlayer
        };
    } catch (error) {
        console.error('Error placing bid:', error);
        return {
            success: false,
            message: 'Failed to place bid'
        };
    }
}

/**
 * Pass on the current player (team decides not to bid)
 * @param {Object} gameState - Current game state
 * @param {string} teamName - Name of the team passing
 * @returns {Object} - Success status and message
 */
function passOnPlayer(gameState, teamName) {
    try {
        if (!gameState.auctionActive) {
            return {
                success: false,
                message: 'No auction currently active'
            };
        }

        if (!gameState.currentPlayer) {
            return {
                success: false,
                message: 'No player currently being auctioned'
            };
        }

        // Find the team
        const team = gameState.teams.find(t => t.name === teamName);
        if (!team) {
            return {
                success: false,
                message: 'Team not found'
            };
        }

        console.log(`${teamName} passed on ${gameState.currentPlayer.name}`);

        return {
            success: true,
            message: `${teamName} passed on ${gameState.currentPlayer.name}`,
            team: teamName,
            player: gameState.currentPlayer
        };
    } catch (error) {
        console.error('Error processing pass:', error);
        return {
            success: false,
            message: 'Failed to process pass'
        };
    }
}

/**
 * End the current auction and assign player to winning team
 * @param {Object} gameState - Current game state
 * @returns {Object} - Success status and result details
 */
function endAuction(gameState) {
    try {
        if (!gameState.auctionActive) {
            return {
                success: false,
                message: 'No auction currently active'
            };
        }

        gameState.auctionActive = false;

        if (gameState.highestBidder && gameState.currentBid > 0) {
            // Player sold
            const winningTeam = gameState.teams.find(t => t.name === gameState.highestBidder);
            if (winningTeam) {
                // Add player to team
                winningTeam.players.push({
                    ...gameState.currentPlayer,
                    soldPrice: gameState.currentBid,
                    soldTo: gameState.highestBidder
                });

                // Deduct amount from team budget
                winningTeam.budget -= gameState.currentBid;

                console.log(`Player sold: ${gameState.currentPlayer.name} to ${gameState.highestBidder} for ₹${gameState.currentBid}`);

                return {
                    success: true,
                    sold: true,
                    player: gameState.currentPlayer,
                    team: gameState.highestBidder,
                    price: gameState.currentBid,
                    message: `${gameState.currentPlayer.name} sold to ${gameState.highestBidder} for ₹${gameState.currentBid}`
                };
            }
        } else {
            // Player unsold
            console.log(`Player unsold: ${gameState.currentPlayer.name}`);

            return {
                success: true,
                sold: false,
                player: gameState.currentPlayer,
                message: `${gameState.currentPlayer.name} went unsold`
            };
        }
    } catch (error) {
        console.error('Error ending auction:', error);
        return {
            success: false,
            message: 'Failed to end auction'
        };
    }
}

/**
 * Reset auction state for next player
 * @param {Object} gameState - Current game state
 * @returns {Object} - Success status
 */
function resetForNextPlayer(gameState) {
    try {
        gameState.currentPlayer = null;
        gameState.currentBid = 0;
        gameState.highestBidder = null;
        gameState.timeLeft = 20;
        gameState.auctionActive = false;

        return {
            success: true,
            message: 'Auction state reset for next player'
        };
    } catch (error) {
        console.error('Error resetting auction state:', error);
        return {
            success: false,
            message: 'Failed to reset auction state'
        };
    }
}

/**
 * Move to next player in the auction
 * @param {Object} gameState - Current game state
 * @returns {Object} - Success status and next player info
 */
function moveToNextPlayer(gameState) {
    try {
        gameState.playerIndex++;

        if (gameState.playerIndex >= gameState.players.length) {
            return {
                success: true,
                auctionComplete: true,
                message: 'All players have been auctioned'
            };
        }

        resetForNextPlayer(gameState);

        return {
            success: true,
            auctionComplete: false,
            nextPlayerIndex: gameState.playerIndex,
            message: `Ready for next player (${gameState.playerIndex + 1}/${gameState.players.length})`
        };
    } catch (error) {
        console.error('Error moving to next player:', error);
        return {
            success: false,
            message: 'Failed to move to next player'
        };
    }
}

/**
 * Get auction statistics
 * @param {Object} gameState - Current game state
 * @returns {Object} - Auction statistics
 */
function getAuctionStats(gameState) {
    try {
        const stats = {
            totalPlayers: gameState.players.length,
            playersAuctioned: gameState.playerIndex,
            playersRemaining: gameState.players.length - gameState.playerIndex,
            teams: gameState.teams.map(team => ({
                name: team.name,
                budget: team.budget,
                budgetSpent: 1000 - team.budget,
                playersCount: team.players.length,
                players: team.players.map(player => ({
                    name: player.name,
                    role: player.role,
                    soldPrice: player.soldPrice
                }))
            })),
            totalBudgetSpent: gameState.teams.reduce((total, team) => total + (1000 - team.budget), 0),
            averagePricePerPlayer: 0
        };

        // Calculate average price per player
        const totalPlayersSold = gameState.teams.reduce((total, team) => total + team.players.length, 0);
        if (totalPlayersSold > 0) {
            stats.averagePricePerPlayer = Math.round(stats.totalBudgetSpent / totalPlayersSold);
        }

        return {
            success: true,
            stats
        };
    } catch (error) {
        console.error('Error getting auction stats:', error);
        return {
            success: false,
            message: 'Failed to get auction statistics'
        };
    }
}

/**
 * Validate team budget constraints
 * @param {Object} team - Team object
 * @param {number} bidAmount - Proposed bid amount
 * @returns {Object} - Validation result
 */
function validateTeamBudget(team, bidAmount) {
    try {
        if (bidAmount > team.budget) {
            return {
                valid: false,
                message: `Insufficient budget. Available: ₹${team.budget}, Required: ₹${bidAmount}`
            };
        }

        // Check if team can afford minimum bids for remaining auction slots
        const maxPlayersPerTeam = 11;
        const remainingSlots = maxPlayersPerTeam - team.players.length;
        const budgetAfterBid = team.budget - bidAmount;
        const minBudgetNeeded = remainingSlots > 1 ? (remainingSlots - 1) * 10 : 0; // Assuming min bid of 10

        if (budgetAfterBid < minBudgetNeeded) {
            return {
                valid: false,
                message: `Bid would leave insufficient budget for remaining ${remainingSlots - 1} players`
            };
        }

        return {
            valid: true,
            budgetAfterBid,
            remainingSlots
        };
    } catch (error) {
        console.error('Error validating team budget:', error);
        return {
            valid: false,
            message: 'Failed to validate budget'
        };
    }
}

/**
 * Check if auction is complete
 * @param {Object} gameState - Current game state
 * @returns {boolean} - Whether auction is complete
 */
function isAuctionComplete(gameState) {
    return gameState.playerIndex >= gameState.players.length;
}

/**
 * Get current auction status
 * @param {Object} gameState - Current game state
 * @returns {Object} - Current auction status
 */
function getAuctionStatus(gameState) {
    return {
        isActive: gameState.auctionActive,
        currentPlayer: gameState.currentPlayer,
        currentBid: gameState.currentBid,
        highestBidder: gameState.highestBidder,
        timeLeft: gameState.timeLeft,
        playerIndex: gameState.playerIndex,
        totalPlayers: gameState.players.length,
        isComplete: isAuctionComplete(gameState)
    };
}

module.exports = {
    startAuction,
    placeBid,
    passOnPlayer,
    endAuction,
    resetForNextPlayer,
    moveToNextPlayer,
    getAuctionStats,
    validateTeamBudget,
    isAuctionComplete,
    getAuctionStatus
};
