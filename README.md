# 🚗 Vehicle Rental Management System (VRMS)

A production-structured backend built with **Node.js**, **Express.js**, and **MongoDB** for a third-year Industrial Practices engineering project.

---

## 📁 Project Structure

```
vrms/
├── config/
│   └── db.js                  # MongoDB connection
├── controllers/
│   ├── authController.js      # Register / Login / Profile
│   ├── vehicleController.js   # Vehicle CRUD + filters
│   ├── rentalController.js    # Rent / Return / Extend / Cancel
│   └── billingController.js   # Invoice + Admin Analytics
├── middleware/
│   ├── authMiddleware.js      # JWT token verification
│   └── roleMiddleware.js      # Role-based access (admin/customer)
├── models/
│   ├── User.js               # User schema (bcrypt hashed passwords)
│   ├── Vehicle.js            # Vehicle fleet schema
│   ├── Rental.js             # Full rental lifecycle schema
│   └── Payment.js            # Payment tracking schema
├── routes/
│   ├── authRoutes.js         # /api/auth
│   ├── vehicleRoutes.js      # /api/vehicles
│   ├── rentalRoutes.js       # /api/rentals
│   └── billingRoutes.js      # /api/billing
├── utils/
│   ├── pricingEngine.js      # All billing/discount/late-fee logic
│   └── apiResponse.js        # Standardized JSON responses
├── data/
│   ├── sampleData.json       # Seed data (vehicles + users)
│   └── seed.js               # Database seeder script
├── .env                      # Environment variables (create from .env.example)
├── .env.example              # Template for environment variables
├── package.json
└── server.js                 # Express app entry point
```

---

## ⚙️ Setup Instructions

### 1. Prerequisites
- Node.js v18+
- MongoDB running locally (`mongodb://localhost:27017`)
- Postman (for API testing)

### 2. Clone and Install
```bash
cd vrms
npm install
```

### 3. Configure Environment
```bash
# The .env file is already created with defaults
# Edit .env if your MongoDB URI or port is different
```

### 4. Seed the Database
```bash
npm run seed
```
This inserts 8 sample vehicles and 3 users (2 customers + 1 admin).

### 5. Start the Server
```bash
# Development (with auto-restart on file changes)
npm run dev

# Production
npm start
```

Server runs at: `http://localhost:5000`

---

## 🔐 Test Credentials

| Role     | Email                | Password     |
|----------|----------------------|--------------|
| Customer | rahul@example.com    | password123  |
| Customer | priya@example.com    | password123  |
| Admin    | admin@vrms.com       | admin123     |

---

## 📡 API Reference

All endpoints return:
```json
{ "success": true/false, "message": "...", "data": {...} }
```

### Auth APIs

| Method | Route             | Auth     | Description           |
|--------|-------------------|----------|-----------------------|
| POST   | /api/auth/register| Public   | Register new user     |
| POST   | /api/auth/login   | Public   | Login, get JWT token  |
| GET    | /api/auth/me      | Customer | Get own profile       |

### Vehicle APIs

| Method | Route               | Auth       | Description                     |
|--------|---------------------|------------|---------------------------------|
| GET    | /api/vehicles       | Public     | Browse vehicles (with filters)  |
| GET    | /api/vehicles/:id   | Public     | Get single vehicle              |
| POST   | /api/vehicles       | Admin only | Add vehicle to fleet            |
| PUT    | /api/vehicles/:id   | Admin only | Update vehicle details          |
| DELETE | /api/vehicles/:id   | Admin only | Remove vehicle from fleet       |

#### Supported Query Filters for GET /api/vehicles:
```
?type=car&availability=true&min_price=100&max_price=300&location=Mumbai&fuel_type=petrol&page=1&limit=10&sort_by=price_per_hour&order=asc
```

### Rental APIs

| Method | Route                        | Auth     | Description               |
|--------|------------------------------|----------|---------------------------|
| POST   | /api/rentals/rent            | Customer | Book a vehicle            |
| POST   | /api/rentals/return/:id      | Customer | Return + compute billing  |
| PUT    | /api/rentals/extend/:id      | Customer | Extend return deadline    |
| POST   | /api/rentals/cancel/:id      | Customer | Cancel with refund policy |
| GET    | /api/rentals/my              | Customer | My booking history        |
| GET    | /api/rentals                 | Admin    | All rentals system-wide   |

### Billing APIs

| Method | Route                     | Auth     | Description               |
|--------|---------------------------|----------|---------------------------|
| GET    | /api/billing/invoice/:id  | Customer | Detailed rental invoice   |
| GET    | /api/billing/analytics    | Admin    | Revenue + usage dashboard |

---

## 💡 Business Logic Summary

### Pricing
- **Base Cost** = `price_per_hour × hours`
- **Minimum** = 1 hour always charged

### Surge Pricing
| Condition                         | Surcharge |
|-----------------------------------|-----------|
| Booking on Weekend (Sat/Sun)      | +20%      |
| Available vehicles < 3 of type   | +15%      |

### Discounts
| Condition                         | Discount  |
|-----------------------------------|-----------|
| First-time rental user            | −10%      |
| Rental duration > 24 hours        | −5%       |

### Late Fees (tiered)
| Late Duration                     | Fee       |
|-----------------------------------|-----------|
| 0 – 2 hours late                  | ₹50/hr    |
| 2 – 6 hours late                  | ₹75/hr    |
| > 6 hours late                    | ₹100/hr   |
| > 24 hours late                   | Full extra day charge |

### Cancellation Refund
| Notice Before Start               | Refund    |
|-----------------------------------|-----------|
| > 12 hours                        | 90%       |
| 6 – 12 hours                      | 50%       |
| < 6 hours                         | No refund |

### Constraints
- Max **2 active rentals** per user at a time
- Cannot rent an **already-rented vehicle**
- Cannot delete a vehicle **currently on rent**

---

## 📬 Postman Test Requests

### 1. Register
```http
POST http://localhost:5000/api/auth/register
Content-Type: application/json

{
  "name": "Test User",
  "email": "test@example.com",
  "password": "test1234"
}
```

### 2. Login
```http
POST http://localhost:5000/api/auth/login
Content-Type: application/json

{
  "email": "rahul@example.com",
  "password": "password123"
}
```
> Copy the `token` from the response. Use it as `Bearer <token>` in all protected routes.

### 3. Browse Vehicles (with filters)
```http
GET http://localhost:5000/api/vehicles?type=car&availability=true&max_price=200
```

### 4. Rent a Vehicle
```http
POST http://localhost:5000/api/rentals/rent
Authorization: Bearer <your_token>
Content-Type: application/json

{
  "vehicle_id": "<paste_vehicle_id_from_step_3>",
  "expected_return_time": "2025-12-15T18:00:00Z"
}
```

### 5. Return a Vehicle
```http
POST http://localhost:5000/api/rentals/return/<rental_id>
Authorization: Bearer <your_token>
Content-Type: application/json

{
  "payment_method": "upi"
}
```

### 6. Get Invoice
```http
GET http://localhost:5000/api/billing/invoice/<rental_id>
Authorization: Bearer <your_token>
```

### 7. Admin: Add Vehicle
```http
POST http://localhost:5000/api/vehicles
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "name": "Mahindra Thar",
  "type": "car",
  "price_per_hour": 250,
  "fuel_type": "diesel",
  "location": "Manali",
  "description": "4x4 off-road SUV for mountain adventures"
}
```

### 8. Admin: Get Analytics
```http
GET http://localhost:5000/api/billing/analytics
Authorization: Bearer <admin_token>
```

---

## 🧪 Quick Test Flow

1. `npm run seed` — seed the database
2. Login as customer → copy token
3. `GET /api/vehicles` → copy a vehicle `_id`
4. `POST /api/rentals/rent` → start a rental
5. `POST /api/rentals/return/:id` → return vehicle (auto-calculates billing)
6. `GET /api/billing/invoice/:rentalId` → view full invoice
7. Login as admin → `GET /api/billing/analytics` → view dashboard

---

## 🛠️ Tech Stack

| Technology        | Purpose                          |
|-------------------|----------------------------------|
| Node.js           | JavaScript runtime               |
| Express.js        | Web framework                    |
| MongoDB           | NoSQL database                   |
| Mongoose          | MongoDB ODM                      |
| bcryptjs          | Password hashing                 |
| jsonwebtoken      | JWT authentication               |
| express-validator | Input validation                 |
| cors              | Cross-Origin Resource Sharing    |
| morgan            | HTTP request logging             |
| dotenv            | Environment variable management  |
| nodemon           | Dev auto-restart                 |
