# AtLas Prime - Product Requirements Document

## Overview
**AtLas Prime** is an NFT metaverse marketplace app combining features from OpenSea, Zillow, and Carvana. Users can sell real estate homes or vehicles as NFTs on the marketplace with interactive walkthrough experiences.

## Core Requirements

### User Authentication
- [x] JWT-based email/password authentication
- [x] Emergent-managed Google OAuth social login
- [x] Wallet login (MetaMask, Coinbase, WalletConnect) - **MOCKED**

### Marketplace Features
- [x] Real estate listings with property details (bedrooms, bathrooms, sqft, location)
- [x] Vehicle listings with vehicle details (make, model, year, mileage)
- [x] NFT minting simulation for listings
- [x] Interactive walkthrough viewer (click for energy points)
- [x] Advanced search with filters
- [x] Favorites/Wishlist system

### Gamification (Energy Points)
- [x] Click tracking: +1 energy per click
- [x] View tracking: +2 energy per view
- [x] Walkthrough interaction: +5 energy
- [x] Listing creation: +50 energy
- [x] NFT minting: +100 energy
- [x] Share: +10 energy
- [x] AI analysis: +10 energy
- [x] Leaderboard display

### Referral System ✅ NEW
- [x] Unique referral codes per user (ATLAS + user ID suffix)
- [x] Referrer bonus: +250 energy per successful referral
- [x] Referee bonus: +150 energy for joining via referral
- [x] Referral link sharing (copy/native share)
- [x] Referral stats tracking (count, energy earned)
- [x] Referral leaderboard (top referrers)
- [x] Recent referrals list
- [x] Automatic notification to referrer

### Modern Features (Added)
- [x] PWA Support (installable on all devices)
- [x] Service Worker for offline caching
- [x] Offline indicator
- [x] Push notification support
- [x] Favorites/Wishlist
- [x] Share functionality (Web Share API)
- [x] Advanced search with filters
- [x] Notifications center
- [x] Haptic feedback
- [x] Lazy loading for images

### Admin Features
- [x] Admin dashboard with analytics
- [x] User management
- [x] Broadcast notifications
- [x] Listing moderation

## Technical Stack
- **Frontend**: React.js with Tailwind CSS, Framer Motion, Phosphor Icons
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **AI**: OpenAI GPT-4o via Emergent LLM key (image analysis)

## What's Been Implemented (Jan 2026)

### Phase 1: Core MVP ✅
- Landing page with hero section and stats
- User authentication (JWT, Google OAuth, Wallet)
- Marketplace with listing cards
- Listing creation flow (real estate & vehicles)
- Listing detail pages with walkthrough interaction
- NFT minting simulation
- Energy points system with leaderboard
- Dashboard for authenticated users

### Phase 2: Modern Features ✅
- PWA with service worker
- Offline support with cached assets
- Favorites/Wishlist functionality
- Share functionality
- Advanced search with filters
- Notifications system
- Admin endpoints

## Mocked/Simulated Features
- **Wallet Connections**: MetaMask, Coinbase, WalletConnect are simulated with random addresses
- **NFT Minting**: Uses mock token IDs, no real blockchain interaction
- **Background Mining**: Not implemented (Ethereum is PoS, not PoW)

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/wallet` - Authenticate with wallet
- `POST /api/auth/session` - Google OAuth session
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

### Listings
- `GET /api/listings` - Get all listings
- `POST /api/listings` - Create listing
- `GET /api/listings/{id}` - Get single listing
- `DELETE /api/listings/{id}` - Delete listing
- `GET /api/my-listings` - Get user's listings
- `POST /api/listings/{id}/mint-nft` - Mint NFT

### Energy & Gamification
- `POST /api/energy/add` - Add energy points
- `GET /api/energy/leaderboard` - Get leaderboard
- `GET /api/energy/my-stats` - Get user's stats

### Favorites & Search
- `POST /api/favorites/add` - Add to favorites
- `POST /api/favorites/remove` - Remove from favorites
- `GET /api/favorites` - Get favorites
- `GET /api/search` - Advanced search

### Notifications
- `GET /api/notifications` - Get notifications
- `POST /api/notifications/mark-read` - Mark as read
- `GET /api/notifications/unread-count` - Unread count

### Admin
- `GET /api/admin/dashboard` - Admin analytics
- `GET /api/admin/users` - List all users
- `POST /api/admin/broadcast` - Send broadcast

## Prioritized Backlog

### P0 (Critical)
- [ ] Real wallet integration (production)
- [ ] Real blockchain NFT minting

### P1 (High)
- [ ] Image upload to cloud storage
- [ ] Real 360° panorama viewer
- [ ] Payment processing for NFT purchases

### P2 (Medium)
- [ ] User chat/messaging
- [ ] Bid/Auction system
- [ ] Email notifications
- [ ] User verification/KYC

### P3 (Low)
- [ ] Mobile app (React Native)
- [ ] AR/VR walkthrough viewer
- [ ] Multi-language support

## Next Tasks
1. Connect real GitHub repository
2. Deploy to production
3. Implement real wallet integration
4. Add cloud image storage
5. Implement payment processing
