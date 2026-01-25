#!/usr/bin/env python3
"""
AtLas Prime Backend API Testing
Tests all endpoints for the NFT metaverse marketplace
"""

import requests
import sys
import json
from datetime import datetime
import uuid

class AtLasPrimeAPITester:
    def __init__(self, base_url="http://localhost:8001"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.session = requests.Session()

    def log(self, message, status="INFO"):
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {status}: {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        self.log(f"Testing {name}...")
        
        try:
            if method == 'GET':
                response = self.session.get(url, headers=test_headers)
            elif method == 'POST':
                response = self.session.post(url, json=data, headers=test_headers)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=test_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}", "PASS")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}", "FAIL")
                try:
                    error_detail = response.json()
                    self.log(f"   Error: {error_detail}", "ERROR")
                except:
                    self.log(f"   Response: {response.text[:200]}", "ERROR")
                return False, {}

        except Exception as e:
            self.log(f"❌ {name} - Exception: {str(e)}", "FAIL")
            return False, {}

    def test_health_check(self):
        """Test health endpoint"""
        return self.run_test("Health Check", "GET", "/api/health", 200)

    def test_stats(self):
        """Test stats endpoint"""
        return self.run_test("Stats", "GET", "/api/stats", 200)

    def test_register_user(self):
        """Test user registration"""
        test_email = f"test_{uuid.uuid4().hex[:8]}@example.com"
        test_data = {
            "email": test_email,
            "password": "TestPass123!",
            "name": "Test User"
        }
        
        success, response = self.run_test(
            "User Registration", 
            "POST", 
            "/api/auth/register", 
            200, 
            test_data
        )
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_id = response.get('user_id')
            self.log(f"   Registered user: {test_email}")
            return True
        return False

    def test_login_user(self):
        """Test user login with existing credentials"""
        # First register a user
        test_email = f"login_test_{uuid.uuid4().hex[:8]}@example.com"
        register_data = {
            "email": test_email,
            "password": "TestPass123!",
            "name": "Login Test User"
        }
        
        # Register first
        reg_success, _ = self.run_test(
            "Pre-Login Registration", 
            "POST", 
            "/api/auth/register", 
            200, 
            register_data
        )
        
        if not reg_success:
            return False
            
        # Now test login
        login_data = {
            "email": test_email,
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            "User Login", 
            "POST", 
            "/api/auth/login", 
            200, 
            login_data
        )
        
        if success and 'token' in response:
            # Update token for subsequent tests
            self.token = response['token']
            self.user_id = response.get('user_id')
            return True
        return False

    def test_wallet_auth(self):
        """Test wallet authentication (mocked)"""
        wallet_data = {
            "wallet_address": f"0x{uuid.uuid4().hex[:40]}",
            "signature": "mock_signature",
            "message": "Sign in to AtLas Prime"
        }
        
        success, response = self.run_test(
            "Wallet Authentication", 
            "POST", 
            "/api/auth/wallet", 
            200, 
            wallet_data
        )
        
        return success and 'token' in response

    def test_get_me(self):
        """Test get current user"""
        if not self.token:
            self.log("❌ No token available for /api/auth/me test", "FAIL")
            return False
            
        return self.run_test("Get Current User", "GET", "/api/auth/me", 200)[0]

    def test_create_real_estate_listing(self):
        """Test creating a real estate listing"""
        if not self.token:
            self.log("❌ No token available for listing creation", "FAIL")
            return False, None
            
        listing_data = {
            "title": "Modern Villa with Pool",
            "description": "Beautiful 4-bedroom villa with swimming pool and garden",
            "category": "real_estate",
            "price": 12.5,
            "currency": "ETH",
            "location": "Miami, FL",
            "bedrooms": 4,
            "bathrooms": 3,
            "sqft": 3500,
            "images": ["https://example.com/image1.jpg"]
        }
        
        success, response = self.run_test(
            "Create Real Estate Listing", 
            "POST", 
            "/api/listings", 
            200, 
            listing_data
        )
        
        if success and 'listing_id' in response:
            return True, response['listing_id']
        return False, None

    def test_create_vehicle_listing(self):
        """Test creating a vehicle listing"""
        if not self.token:
            self.log("❌ No token available for listing creation", "FAIL")
            return False, None
            
        listing_data = {
            "title": "Tesla Model S Plaid",
            "description": "High-performance electric sedan with autopilot",
            "category": "vehicle",
            "price": 2.8,
            "currency": "ETH",
            "make": "Tesla",
            "model": "Model S",
            "year": 2023,
            "mileage": 5000,
            "images": ["https://example.com/tesla.jpg"]
        }
        
        success, response = self.run_test(
            "Create Vehicle Listing", 
            "POST", 
            "/api/listings", 
            200, 
            listing_data
        )
        
        if success and 'listing_id' in response:
            return True, response['listing_id']
        return False, None

    def test_get_listings(self):
        """Test getting all listings"""
        return self.run_test("Get All Listings", "GET", "/api/listings", 200)[0]

    def test_get_listings_by_category(self):
        """Test filtering listings by category"""
        success1 = self.run_test("Get Real Estate Listings", "GET", "/api/listings?category=real_estate", 200)[0]
        success2 = self.run_test("Get Vehicle Listings", "GET", "/api/listings?category=vehicle", 200)[0]
        return success1 and success2

    def test_get_single_listing(self, listing_id):
        """Test getting a single listing"""
        if not listing_id:
            self.log("❌ No listing ID available for single listing test", "FAIL")
            return False
            
        return self.run_test(
            "Get Single Listing", 
            "GET", 
            f"/api/listings/{listing_id}", 
            200
        )[0]

    def test_get_my_listings(self):
        """Test getting user's own listings"""
        if not self.token:
            self.log("❌ No token available for my listings test", "FAIL")
            return False
            
        return self.run_test("Get My Listings", "GET", "/api/my-listings", 200)[0]

    def test_mint_nft(self, listing_id):
        """Test NFT minting"""
        if not self.token or not listing_id:
            self.log("❌ No token or listing ID available for NFT minting", "FAIL")
            return False
            
        return self.run_test(
            "Mint NFT", 
            "POST", 
            f"/api/listings/{listing_id}/mint-nft", 
            200
        )[0]

    def test_energy_points(self):
        """Test energy points system"""
        if not self.token:
            self.log("❌ No token available for energy points test", "FAIL")
            return False
            
        # Test adding energy points
        energy_data = {"action": "click", "listing_id": None}
        success1 = self.run_test("Add Energy Points", "POST", "/api/energy/add", 200, energy_data)[0]
        
        # Test getting leaderboard
        success2 = self.run_test("Get Leaderboard", "GET", "/api/energy/leaderboard", 200)[0]
        
        # Test getting my stats
        success3 = self.run_test("Get My Energy Stats", "GET", "/api/energy/my-stats", 200)[0]
        
        return success1 and success2 and success3

    def test_logout(self):
        """Test user logout"""
        return self.run_test("User Logout", "POST", "/api/auth/logout", 200)[0]

    def run_all_tests(self):
        """Run comprehensive test suite"""
        self.log("🚀 Starting AtLas Prime API Tests", "START")
        
        # Basic health checks
        self.test_health_check()
        self.test_stats()
        
        # Authentication tests
        if not self.test_register_user():
            self.log("❌ Registration failed, stopping auth tests", "CRITICAL")
            return self.get_results()
            
        self.test_get_me()
        
        # Test login separately
        self.test_login_user()
        
        # Test wallet auth
        self.test_wallet_auth()
        
        # Listing tests
        re_success, re_listing_id = self.test_create_real_estate_listing()
        vehicle_success, vehicle_listing_id = self.test_create_vehicle_listing()
        
        self.test_get_listings()
        self.test_get_listings_by_category()
        self.test_get_my_listings()
        
        # Test single listing with real estate listing
        if re_listing_id:
            self.test_get_single_listing(re_listing_id)
            self.test_mint_nft(re_listing_id)
        
        # Energy points tests
        self.test_energy_points()
        
        # Logout test
        self.test_logout()
        
        return self.get_results()

    def get_results(self):
        """Get test results summary"""
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        
        self.log("=" * 50, "SUMMARY")
        self.log(f"Tests Run: {self.tests_run}", "SUMMARY")
        self.log(f"Tests Passed: {self.tests_passed}", "SUMMARY")
        self.log(f"Tests Failed: {self.tests_run - self.tests_passed}", "SUMMARY")
        self.log(f"Success Rate: {success_rate:.1f}%", "SUMMARY")
        
        return {
            "tests_run": self.tests_run,
            "tests_passed": self.tests_passed,
            "tests_failed": self.tests_run - self.tests_passed,
            "success_rate": success_rate,
            "all_passed": self.tests_passed == self.tests_run
        }

def main():
    """Main test execution"""
    tester = AtLasPrimeAPITester()
    results = tester.run_all_tests()
    
    # Return appropriate exit code
    return 0 if results["all_passed"] else 1

if __name__ == "__main__":
    sys.exit(main())