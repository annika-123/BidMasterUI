# Overview

BidMaster is a real-time cricket auction platform that simulates IPL-style player auctions. The application allows multiple teams to participate in live bidding for cricket players, with an admin panel for managing the auction process. Built with Node.js, Express, and Socket.IO, it provides real-time bidding capabilities with a responsive web interface.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Multi-page Design**: Separate interfaces for participants (`index.html`) and administrators (`admin.html`)
- **Real-time UI Updates**: JavaScript-based client applications that respond to WebSocket events
- **Responsive Design**: CSS-based styling with modern design patterns and team-specific color schemes
- **Modal-based Interactions**: Team selection and auction completion handled through overlay modals

## Backend Architecture
- **Express.js Server**: Handles HTTP requests and serves static files
- **Socket.IO Integration**: Provides real-time bidding communication between clients and server
- **Centralized Game State**: In-memory game state management with team budgets, player data, and auction status
- **Utility Module**: Separate auction logic module (`auctionLogic.js`) for core business rules

## Data Management
- **File-based Player Data**: JSON file storage for player information including names, roles, countries, and base prices
- **In-memory State**: Real-time auction state stored in server memory for fast access and updates
- **No Database Dependency**: Simple file-based approach suitable for session-based auctions

## Communication Layer
- **WebSocket Protocol**: Real-time bidding updates, timer synchronization, and state broadcasts
- **Event-driven Architecture**: Socket.IO events for auction start, bid placement, timer updates, and game state changes
- **Admin-Client Separation**: Different socket event handlers for admin controls versus participant interactions

## Key Design Decisions
- **Session-based Approach**: No persistent storage chosen for simplicity and real-time performance
- **Centralized Timer**: Server-side auction timer prevents client-side manipulation
- **Role-based Interface**: Separate admin and participant interfaces for clear responsibility separation
- **Static Asset Serving**: Express static middleware for efficient client-side resource delivery

# External Dependencies

## Core Framework Dependencies
- **Express.js (v5.1.0)**: Web server framework for HTTP handling and static file serving
- **Socket.IO (v4.8.1)**: Real-time bidirectional communication library for live auction updates

## Frontend Libraries
- **Font Awesome**: Icon library for UI elements and visual enhancement
- **Google Fonts (Inter)**: Typography for consistent and modern text rendering

## Development Dependencies
- **Node.js Built-ins**: File system (`fs`), HTTP (`http`), and path (`path`) modules for core functionality
- **No Database Required**: Application designed to run without external database dependencies
