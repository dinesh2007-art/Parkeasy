# ParkEasy

Parking spot discovery and reservation web application built with MongoDB, Express, React, and Node.js.

## Structure

- client/ - React + Vite frontend (Driver, Owner, and Admin portals)
- server/ - Node.js + Express REST API and MongoDB models

## Prerequisites

- Node.js 18+
- MongoDB (local or MongoDB Atlas connection string)

## Setup

### Backend
1. cd server
2. npm install
3. Create .env with PORT, MONGO_URI, JWT_SECRET, and CLIENT_URL
4. node src/seed.js
5. npm run dev

### Frontend
1. cd client
2. npm install
3. Create .env with VITE_API_URL=http://localhost:5000/api
4. npm run dev
