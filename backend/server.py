"""
AtLas Prime - NFT Metaverse Marketplace Backend
Combining OpenSea, Zillow, and Carvana features
"""

from fastapi import FastAPI, HTTPException, Depends, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
from jose import jwt, JWTError
import os
import uuid
import httpx
import base64
from dotenv import load_dotenv

load_dotenv()

# Environment variables
MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "atlasprime")
JWT_SECRET = os.environ.get("JWT_SECRET", "atlasprime_secret_key_2024")
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")

# FastAPI app
app = FastAPI(title="AtLas Prime API", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
client = None
db = None

@app.on_event("startup")
async def startup_db():
    global client, db
    client = AsyncIOMotorClient(MONGO_URL)
    db = client[DB_NAME]
    
    # Create indexes
    await db.users.create_index("email", unique=True, sparse=True)
    await db.users.create_index("user_id", unique=True)
    
    # Drop existing wallet_address index if it exists and create a proper sparse one
    try:
        await db.users.drop_index("wallet_address_1")
    except:
        pass  # Index might not exist
    
    await db.users.create_index("wallet_address", unique=True, sparse=True)
    await db.listings.create_index("listing_id", unique=True)
    await db.energy_points.create_index("user_id")
    await db.favorites.create_index([("user_id", 1), ("listing_id", 1)], unique=True)
    await db.notifications.create_index("user_id")
    await db.search_history.create_index("user_id")

@app.on_event("shutdown")
async def shutdown_db():
    global client
    if client:
        client.close()

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ============ MODELS ============

class UserRegister(BaseModel):
    email: str
    password: str
    name: str
    referral_code: Optional[str] = None  # Code of the referrer

class UserLogin(BaseModel):
    email: str
    password: str

class WalletAuth(BaseModel):
    wallet_address: str
    signature: str
    message: str

class UserResponse(BaseModel):
    user_id: str
    email: Optional[str] = None
    name: str
    wallet_address: Optional[str] = None
    picture: Optional[str] = None
    energy_points: int = 0
    referral_code: Optional[str] = None
    referral_count: int = 0
    referral_energy_earned: int = 0
    created_at: str

class ListingCreate(BaseModel):
    title: str
    description: str
    category: str  # "real_estate" or "vehicle"
    price: float
    currency: str = "ETH"
    images: List[str] = []  # Base64 or URLs
    location: Optional[str] = None
    property_type: Optional[str] = None  # For real estate
    vehicle_type: Optional[str] = None  # For vehicles
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    sqft: Optional[int] = None
    year: Optional[int] = None
    mileage: Optional[int] = None
    make: Optional[str] = None
    model: Optional[str] = None

class ListingResponse(BaseModel):
    listing_id: str
    title: str
    description: str
    category: str
    price: float
    currency: str
    images: List[str]
    location: Optional[str] = None
    property_type: Optional[str] = None
    vehicle_type: Optional[str] = None
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    sqft: Optional[int] = None
    year: Optional[int] = None
    mileage: Optional[int] = None
    make: Optional[str] = None
    model: Optional[str] = None
    creator_id: str
    creator_name: str
    nft_minted: bool = False
    nft_token_id: Optional[str] = None
    views: int = 0
    clicks: int = 0
    created_at: str

class EnergyPointsAdd(BaseModel):
    action: str  # "click", "view", "walkthrough"
    listing_id: Optional[str] = None

class LeaderboardEntry(BaseModel):
    rank: int
    user_id: str
    name: str
    energy_points: int
    picture: Optional[str] = None

class ImageAnalyzeRequest(BaseModel):
    image_base64: str
    prompt: Optional[str] = "Describe this property or vehicle image in detail for a real estate/auto listing."

# ============ AUTH HELPERS ============

def create_token(user_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=7)
    payload = {"user_id": user_id, "exp": expire}
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")

async def get_current_user(request: Request) -> dict:
    # Check cookie first, then Authorization header
    token = request.cookies.get("session_token")
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
    
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    return user

# ============ AUTH ENDPOINTS ============

# Referral bonus amounts
REFERRER_BONUS = 250  # Bonus for the person who referred
REFEREE_BONUS = 150   # Bonus for the new user who was referred (on top of 100 starting)

def generate_referral_code(user_id: str) -> str:
    """Generate a unique referral code from user_id"""
    return f"ATLAS{user_id[-8:].upper()}"

@app.post("/api/auth/register")
async def register(user_data: UserRegister, response: Response):
    # Check if email exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    hashed_password = pwd_context.hash(user_data.password)
    referral_code = generate_referral_code(user_id)
    
    # Calculate starting energy
    starting_energy = 100
    referred_by = None
    
    # Check if valid referral code was provided
    if user_data.referral_code:
        referrer = await db.users.find_one({"referral_code": user_data.referral_code.upper()})
        if referrer:
            referred_by = referrer["user_id"]
            starting_energy += REFEREE_BONUS  # Extra bonus for being referred
            
            # Award referrer bonus
            await db.users.update_one(
                {"user_id": referrer["user_id"]},
                {
                    "$inc": {
                        "energy_points": REFERRER_BONUS,
                        "referral_count": 1,
                        "referral_energy_earned": REFERRER_BONUS
                    }
                }
            )
            
            # Create notification for referrer
            await db.notifications.insert_one({
                "user_id": referrer["user_id"],
                "title": "New Referral!",
                "message": f"{user_data.name} joined using your referral code! You earned +{REFERRER_BONUS} energy!",
                "type": "energy",
                "read": False,
                "created_at": datetime.now(timezone.utc).isoformat()
            })
            
            # Track referral
            await db.referrals.insert_one({
                "referrer_id": referrer["user_id"],
                "referee_id": user_id,
                "referee_name": user_data.name,
                "energy_awarded": REFERRER_BONUS,
                "created_at": datetime.now(timezone.utc).isoformat()
            })
    
    user_doc = {
        "user_id": user_id,
        "email": user_data.email,
        "password": hashed_password,
        "name": user_data.name,
        "wallet_address": None,
        "picture": None,
        "energy_points": starting_energy,
        "referral_code": referral_code,
        "referred_by": referred_by,
        "referral_count": 0,
        "referral_energy_earned": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id)
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return {
        "user_id": user_id,
        "email": user_data.email,
        "name": user_data.name,
        "energy_points": starting_energy,
        "referral_code": referral_code,
        "was_referred": referred_by is not None,
        "token": token
    }

@app.post("/api/auth/login")
async def login(user_data: UserLogin, response: Response):
    user = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not pwd_context.verify(user_data.password, user.get("password", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["user_id"])
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return {
        "user_id": user["user_id"],
        "email": user["email"],
        "name": user["name"],
        "wallet_address": user.get("wallet_address"),
        "energy_points": user.get("energy_points", 0),
        "referral_code": user.get("referral_code"),
        "referral_count": user.get("referral_count", 0),
        "token": token
    }

@app.post("/api/auth/wallet")
async def wallet_auth(wallet_data: WalletAuth, response: Response):
    """Authenticate or register with wallet address"""
    wallet_address = wallet_data.wallet_address.lower()
    
    # Check if wallet exists
    user = await db.users.find_one({"wallet_address": wallet_address}, {"_id": 0})
    
    if not user:
        # Create new user with wallet
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user_doc = {
            "user_id": user_id,
            "wallet_address": wallet_address,
            "name": f"Wallet {wallet_address[:6]}...{wallet_address[-4:]}",
            "email": None,
            "picture": None,
            "energy_points": 100,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user_doc)
        user = user_doc
    
    token = create_token(user["user_id"])
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return {
        "user_id": user["user_id"],
        "wallet_address": user["wallet_address"],
        "name": user["name"],
        "energy_points": user.get("energy_points", 0),
        "token": token
    }

@app.post("/api/auth/session")
async def google_session(request: Request, response: Response):
    """Handle Emergent Google OAuth session"""
    session_id = request.headers.get("X-Session-ID")
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID required")
    
    # REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        session_data = resp.json()
    
    email = session_data.get("email")
    name = session_data.get("name")
    picture = session_data.get("picture")
    
    # Check if user exists
    user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if not user:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        referral_code = generate_referral_code(user_id)
        user_doc = {
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "wallet_address": None,
            "password": None,
            "energy_points": 100,
            "referral_code": referral_code,
            "referred_by": None,
            "referral_count": 0,
            "referral_energy_earned": 0,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user_doc)
        user = user_doc
    else:
        # Update user info from Google
        await db.users.update_one(
            {"email": email},
            {"$set": {"name": name, "picture": picture}}
        )
        user["name"] = name
        user["picture"] = picture
    
    token = create_token(user["user_id"])
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return {
        "user_id": user["user_id"],
        "email": email,
        "name": name,
        "picture": picture,
        "energy_points": user.get("energy_points", 0),
        "referral_code": user.get("referral_code"),
        "token": token
    }

@app.get("/api/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        user_id=user["user_id"],
        email=user.get("email"),
        name=user["name"],
        wallet_address=user.get("wallet_address"),
        picture=user.get("picture"),
        energy_points=user.get("energy_points", 0),
        referral_code=user.get("referral_code"),
        referral_count=user.get("referral_count", 0),
        referral_energy_earned=user.get("referral_energy_earned", 0),
        created_at=user.get("created_at", "")
    )

@app.post("/api/auth/logout")
async def logout(response: Response):
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out successfully"}

# ============ WALLET CONNECTION ============

@app.post("/api/wallet/connect")
async def connect_wallet(wallet_data: WalletAuth, user: dict = Depends(get_current_user)):
    """Link wallet to existing account"""
    wallet_address = wallet_data.wallet_address.lower()
    
    # Check if wallet already linked to another account
    existing = await db.users.find_one({"wallet_address": wallet_address})
    if existing and existing.get("user_id") != user["user_id"]:
        raise HTTPException(status_code=400, detail="Wallet already linked to another account")
    
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"wallet_address": wallet_address}}
    )
    
    return {"message": "Wallet connected successfully", "wallet_address": wallet_address}

# ============ LISTINGS ============

@app.post("/api/listings", response_model=ListingResponse)
async def create_listing(listing: ListingCreate, user: dict = Depends(get_current_user)):
    listing_id = f"listing_{uuid.uuid4().hex[:12]}"
    
    listing_doc = {
        "listing_id": listing_id,
        "title": listing.title,
        "description": listing.description,
        "category": listing.category,
        "price": listing.price,
        "currency": listing.currency,
        "images": listing.images,
        "location": listing.location,
        "property_type": listing.property_type,
        "vehicle_type": listing.vehicle_type,
        "bedrooms": listing.bedrooms,
        "bathrooms": listing.bathrooms,
        "sqft": listing.sqft,
        "year": listing.year,
        "mileage": listing.mileage,
        "make": listing.make,
        "model": listing.model,
        "creator_id": user["user_id"],
        "creator_name": user["name"],
        "nft_minted": False,
        "nft_token_id": None,
        "views": 0,
        "clicks": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.listings.insert_one(listing_doc)
    
    # Award energy points for creating listing
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$inc": {"energy_points": 50}}
    )
    
    return ListingResponse(**{k: v for k, v in listing_doc.items() if k != "_id"})

@app.get("/api/listings", response_model=List[ListingResponse])
async def get_listings(
    category: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    skip: int = 0,
    limit: int = 20
):
    query = {}
    if category:
        query["category"] = category
    if min_price is not None:
        query["price"] = {"$gte": min_price}
    if max_price is not None:
        query.setdefault("price", {})["$lte"] = max_price
    
    cursor = db.listings.find(query, {"_id": 0}).skip(skip).limit(limit).sort("created_at", -1)
    listings = await cursor.to_list(length=limit)
    
    return [ListingResponse(**listing) for listing in listings]

@app.get("/api/listings/{listing_id}", response_model=ListingResponse)
async def get_listing(listing_id: str):
    listing = await db.listings.find_one({"listing_id": listing_id}, {"_id": 0})
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    # Increment view count
    await db.listings.update_one(
        {"listing_id": listing_id},
        {"$inc": {"views": 1}}
    )
    
    return ListingResponse(**listing)

@app.get("/api/my-listings", response_model=List[ListingResponse])
async def get_my_listings(user: dict = Depends(get_current_user)):
    cursor = db.listings.find({"creator_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1)
    listings = await cursor.to_list(length=100)
    return [ListingResponse(**listing) for listing in listings]

@app.delete("/api/listings/{listing_id}")
async def delete_listing(listing_id: str, user: dict = Depends(get_current_user)):
    listing = await db.listings.find_one({"listing_id": listing_id})
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    if listing["creator_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.listings.delete_one({"listing_id": listing_id})
    return {"message": "Listing deleted"}

# ============ NFT MINTING (Simulated) ============

@app.post("/api/listings/{listing_id}/mint-nft")
async def mint_nft(listing_id: str, user: dict = Depends(get_current_user)):
    listing = await db.listings.find_one({"listing_id": listing_id})
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    if listing["creator_id"] != user["user_id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    if listing.get("nft_minted"):
        raise HTTPException(status_code=400, detail="NFT already minted")
    
    # Simulate NFT minting
    token_id = f"NFT_{uuid.uuid4().hex[:8].upper()}"
    
    await db.listings.update_one(
        {"listing_id": listing_id},
        {"$set": {"nft_minted": True, "nft_token_id": token_id}}
    )
    
    # Award energy points
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$inc": {"energy_points": 100}}
    )
    
    return {
        "message": "NFT minted successfully",
        "token_id": token_id,
        "listing_id": listing_id
    }

# ============ ENERGY POINTS & GAMIFICATION ============

@app.post("/api/energy/add")
async def add_energy_points(data: EnergyPointsAdd, user: dict = Depends(get_current_user)):
    points = {"click": 1, "view": 2, "walkthrough": 5}.get(data.action, 1)
    
    # Log the action
    await db.energy_points.insert_one({
        "user_id": user["user_id"],
        "action": data.action,
        "points": points,
        "listing_id": data.listing_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Update user points
    result = await db.users.find_one_and_update(
        {"user_id": user["user_id"]},
        {"$inc": {"energy_points": points}},
        return_document=True,
        projection={"_id": 0}
    )
    
    # Increment listing clicks if applicable
    if data.listing_id and data.action == "click":
        await db.listings.update_one(
            {"listing_id": data.listing_id},
            {"$inc": {"clicks": 1}}
        )
    
    return {"points_added": points, "total_points": result.get("energy_points", 0)}

@app.get("/api/energy/leaderboard", response_model=List[LeaderboardEntry])
async def get_leaderboard(limit: int = 10):
    cursor = db.users.find({}, {"_id": 0, "user_id": 1, "name": 1, "energy_points": 1, "picture": 1}).sort("energy_points", -1).limit(limit)
    users = await cursor.to_list(length=limit)
    
    return [
        LeaderboardEntry(
            rank=i + 1,
            user_id=user["user_id"],
            name=user["name"],
            energy_points=user.get("energy_points", 0),
            picture=user.get("picture")
        )
        for i, user in enumerate(users)
    ]

@app.get("/api/energy/my-stats")
async def get_my_stats(user: dict = Depends(get_current_user)):
    # Get user's rank
    higher_count = await db.users.count_documents({"energy_points": {"$gt": user.get("energy_points", 0)}})
    
    return {
        "energy_points": user.get("energy_points", 0),
        "rank": higher_count + 1,
        "user_id": user["user_id"]
    }

# ============ AI IMAGE ANALYSIS ============

@app.post("/api/analyze-image")
async def analyze_image(data: ImageAnalyzeRequest, user: dict = Depends(get_current_user)):
    """Analyze property/vehicle image using AI"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"analyze_{uuid.uuid4().hex[:8]}",
            system_message="You are an expert real estate and automotive analyst. Analyze images and provide detailed, professional descriptions suitable for marketplace listings."
        ).with_model("openai", "gpt-4o")
        
        image_content = ImageContent(image_base64=data.image_base64)
        
        user_message = UserMessage(
            text=data.prompt,
            image_contents=[image_content]
        )
        
        response = await chat.send_message(user_message)
        
        # Award points for using AI
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$inc": {"energy_points": 10}}
        )
        
        return {"analysis": response, "points_earned": 10}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI analysis failed: {str(e)}")

# ============ STATS ============

@app.get("/api/stats")
async def get_stats():
    total_listings = await db.listings.count_documents({})
    total_users = await db.users.count_documents({})
    total_nfts = await db.listings.count_documents({"nft_minted": True})
    total_energy = await db.users.aggregate([
        {"$group": {"_id": None, "total": {"$sum": "$energy_points"}}}
    ]).to_list(1)
    
    return {
        "total_listings": total_listings,
        "total_users": total_users,
        "total_nfts_minted": total_nfts,
        "total_energy_generated": total_energy[0]["total"] if total_energy else 0
    }

# Health check endpoints - both /health and /api/health for deployment compatibility
@app.get("/health")
async def health_root():
    """Root health check for Kubernetes/deployment systems"""
    return {"status": "healthy", "service": "AtLas Prime API"}

@app.get("/api/health")
async def health():
    return {"status": "healthy", "service": "AtLas Prime API"}

# ============ FAVORITES / WISHLIST ============

class FavoriteAction(BaseModel):
    listing_id: str

@app.post("/api/favorites/add")
async def add_favorite(data: FavoriteAction, user: dict = Depends(get_current_user)):
    """Add listing to favorites"""
    listing = await db.listings.find_one({"listing_id": data.listing_id})
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    try:
        await db.favorites.insert_one({
            "user_id": user["user_id"],
            "listing_id": data.listing_id,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        return {"message": "Added to favorites", "listing_id": data.listing_id}
    except:
        raise HTTPException(status_code=400, detail="Already in favorites")

@app.post("/api/favorites/remove")
async def remove_favorite(data: FavoriteAction, user: dict = Depends(get_current_user)):
    """Remove listing from favorites"""
    result = await db.favorites.delete_one({
        "user_id": user["user_id"],
        "listing_id": data.listing_id
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not in favorites")
    return {"message": "Removed from favorites", "listing_id": data.listing_id}

@app.get("/api/favorites")
async def get_favorites(user: dict = Depends(get_current_user)):
    """Get user's favorite listings"""
    favorites = await db.favorites.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(100)
    listing_ids = [f["listing_id"] for f in favorites]
    
    if not listing_ids:
        return []
    
    listings = await db.listings.find(
        {"listing_id": {"$in": listing_ids}}, 
        {"_id": 0}
    ).to_list(100)
    
    return [ListingResponse(**l) for l in listings]

@app.get("/api/favorites/check/{listing_id}")
async def check_favorite(listing_id: str, user: dict = Depends(get_current_user)):
    """Check if listing is in favorites"""
    favorite = await db.favorites.find_one({
        "user_id": user["user_id"],
        "listing_id": listing_id
    })
    return {"is_favorite": favorite is not None}

# ============ SEARCH ============

@app.get("/api/search")
async def search_listings(
    q: Optional[str] = None,
    category: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    location: Optional[str] = None,
    bedrooms: Optional[int] = None,
    make: Optional[str] = None,
    sort_by: Optional[str] = "created_at",
    sort_order: Optional[str] = "desc",
    skip: int = 0,
    limit: int = 20
):
    """Advanced search with filters"""
    query = {}
    
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
            {"location": {"$regex": q, "$options": "i"}},
            {"make": {"$regex": q, "$options": "i"}},
            {"model": {"$regex": q, "$options": "i"}}
        ]
    
    if category:
        query["category"] = category
    if min_price is not None:
        query["price"] = {"$gte": min_price}
    if max_price is not None:
        query.setdefault("price", {})["$lte"] = max_price
    if location:
        query["location"] = {"$regex": location, "$options": "i"}
    if bedrooms:
        query["bedrooms"] = {"$gte": bedrooms}
    if make:
        query["make"] = {"$regex": make, "$options": "i"}
    
    sort_direction = -1 if sort_order == "desc" else 1
    
    cursor = db.listings.find(query, {"_id": 0}).skip(skip).limit(limit).sort(sort_by, sort_direction)
    listings = await cursor.to_list(length=limit)
    
    total = await db.listings.count_documents(query)
    
    return {
        "listings": [ListingResponse(**l) for l in listings],
        "total": total,
        "skip": skip,
        "limit": limit
    }

# ============ NOTIFICATIONS ============

class NotificationCreate(BaseModel):
    title: str
    message: str
    type: str = "info"  # info, success, warning, energy
    url: Optional[str] = None

@app.get("/api/notifications")
async def get_notifications(user: dict = Depends(get_current_user), limit: int = 20):
    """Get user notifications"""
    notifications = await db.notifications.find(
        {"user_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).limit(limit).to_list(limit)
    
    return notifications

@app.post("/api/notifications/mark-read")
async def mark_notifications_read(user: dict = Depends(get_current_user)):
    """Mark all notifications as read"""
    await db.notifications.update_many(
        {"user_id": user["user_id"], "read": False},
        {"$set": {"read": True}}
    )
    return {"message": "Notifications marked as read"}

@app.get("/api/notifications/unread-count")
async def get_unread_count(user: dict = Depends(get_current_user)):
    """Get unread notification count"""
    count = await db.notifications.count_documents({
        "user_id": user["user_id"],
        "read": False
    })
    return {"count": count}

# ============ ADMIN ENDPOINTS ============

async def get_admin_user(user: dict = Depends(get_current_user)):
    """Check if user is admin"""
    if not user.get("is_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

@app.get("/api/admin/dashboard")
async def admin_dashboard(user: dict = Depends(get_admin_user)):
    """Admin dashboard with analytics"""
    # Get stats
    total_users = await db.users.count_documents({})
    total_listings = await db.listings.count_documents({})
    total_nfts = await db.listings.count_documents({"nft_minted": True})
    
    # Get energy distribution
    energy_stats = await db.users.aggregate([
        {"$group": {"_id": None, "total": {"$sum": "$energy_points"}, "avg": {"$avg": "$energy_points"}}}
    ]).to_list(1)
    
    # Recent users
    recent_users = await db.users.find({}, {"_id": 0, "password": 0}).sort("created_at", -1).limit(10).to_list(10)
    
    # Recent listings
    recent_listings = await db.listings.find({}, {"_id": 0}).sort("created_at", -1).limit(10).to_list(10)
    
    # Category breakdown
    category_stats = await db.listings.aggregate([
        {"$group": {"_id": "$category", "count": {"$sum": 1}}}
    ]).to_list(10)
    
    return {
        "stats": {
            "total_users": total_users,
            "total_listings": total_listings,
            "total_nfts": total_nfts,
            "total_energy": energy_stats[0]["total"] if energy_stats else 0,
            "avg_energy": round(energy_stats[0]["avg"], 2) if energy_stats else 0
        },
        "category_breakdown": {item["_id"]: item["count"] for item in category_stats},
        "recent_users": recent_users,
        "recent_listings": [ListingResponse(**l) for l in recent_listings]
    }

@app.get("/api/admin/users")
async def admin_get_users(
    user: dict = Depends(get_admin_user),
    skip: int = 0,
    limit: int = 50
):
    """Get all users (admin)"""
    users = await db.users.find({}, {"_id": 0, "password": 0}).skip(skip).limit(limit).to_list(limit)
    total = await db.users.count_documents({})
    return {"users": users, "total": total}

@app.post("/api/admin/users/{user_id}/toggle-admin")
async def toggle_admin(user_id: str, user: dict = Depends(get_admin_user)):
    """Toggle admin status for user"""
    target_user = await db.users.find_one({"user_id": user_id})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    new_status = not target_user.get("is_admin", False)
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"is_admin": new_status}}
    )
    return {"user_id": user_id, "is_admin": new_status}

@app.delete("/api/admin/listings/{listing_id}")
async def admin_delete_listing(listing_id: str, user: dict = Depends(get_admin_user)):
    """Delete any listing (admin)"""
    result = await db.listings.delete_one({"listing_id": listing_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Listing not found")
    return {"message": "Listing deleted", "listing_id": listing_id}

@app.post("/api/admin/broadcast")
async def admin_broadcast(notification: NotificationCreate, user: dict = Depends(get_admin_user)):
    """Send notification to all users"""
    all_users = await db.users.find({}, {"user_id": 1}).to_list(1000)
    
    notifications = [
        {
            "user_id": u["user_id"],
            "title": notification.title,
            "message": notification.message,
            "type": notification.type,
            "url": notification.url,
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        for u in all_users
    ]
    
    if notifications:
        await db.notifications.insert_many(notifications)
    
    return {"message": f"Broadcast sent to {len(notifications)} users"}

# ============ USER PROFILE ============

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None

@app.put("/api/profile")
async def update_profile(data: ProfileUpdate, user: dict = Depends(get_current_user)):
    """Update user profile"""
    update_data = {k: v for k, v in data.dict().items() if v is not None}
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": update_data}
    )
    
    return {"message": "Profile updated", "updated_fields": list(update_data.keys())}

@app.get("/api/profile/{user_id}")
async def get_public_profile(user_id: str):
    """Get public user profile"""
    user = await db.users.find_one(
        {"user_id": user_id},
        {"_id": 0, "password": 0, "email": 0}
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get user's public listings
    listings = await db.listings.find(
        {"creator_id": user_id},
        {"_id": 0}
    ).limit(10).to_list(10)
    
    return {
        "user": user,
        "listings": [ListingResponse(**l) for l in listings],
        "listing_count": await db.listings.count_documents({"creator_id": user_id})
    }

# ============ SHARE FUNCTIONALITY ============

@app.post("/api/share/listing/{listing_id}")
async def track_share(listing_id: str, user: dict = Depends(get_current_user)):
    """Track listing share and award energy"""
    listing = await db.listings.find_one({"listing_id": listing_id})
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    # Award energy for sharing
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$inc": {"energy_points": 10}}
    )
    
    # Track share
    await db.listings.update_one(
        {"listing_id": listing_id},
        {"$inc": {"shares": 1}}
    )
    
    return {"message": "Share tracked", "points_earned": 10}

# ============ REFERRAL SYSTEM ============

@app.get("/api/referral/stats")
async def get_referral_stats(user: dict = Depends(get_current_user)):
    """Get user's referral statistics"""
    # Get list of people they referred
    referrals = await db.referrals.find(
        {"referrer_id": user["user_id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    
    return {
        "referral_code": user.get("referral_code"),
        "referral_link": f"/register?ref={user.get('referral_code', '')}",
        "referral_count": user.get("referral_count", 0),
        "total_energy_earned": user.get("referral_energy_earned", 0),
        "referrer_bonus": REFERRER_BONUS,
        "referee_bonus": REFEREE_BONUS,
        "recent_referrals": referrals[:10]
    }

@app.get("/api/referral/validate/{code}")
async def validate_referral_code(code: str):
    """Validate if a referral code is valid"""
    user = await db.users.find_one({"referral_code": code.upper()}, {"_id": 0, "password": 0, "email": 0})
    if not user:
        return {"valid": False}
    
    return {
        "valid": True,
        "referrer_name": user.get("name"),
        "bonus_energy": REFEREE_BONUS
    }

@app.get("/api/referral/leaderboard")
async def get_referral_leaderboard(limit: int = 10):
    """Get top referrers leaderboard"""
    cursor = db.users.find(
        {"referral_count": {"$gt": 0}},
        {"_id": 0, "user_id": 1, "name": 1, "picture": 1, "referral_count": 1, "referral_energy_earned": 1}
    ).sort("referral_count", -1).limit(limit)
    
    users = await cursor.to_list(length=limit)
    
    return [
        {
            "rank": i + 1,
            "user_id": u["user_id"],
            "name": u["name"],
            "picture": u.get("picture"),
            "referral_count": u.get("referral_count", 0),
            "energy_earned": u.get("referral_energy_earned", 0)
        }
        for i, u in enumerate(users)
    ]

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
