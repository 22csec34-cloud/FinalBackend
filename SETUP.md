# 🖥️ Backend — Setup & Run Guide

## Overview
The backend is a **Node.js (Express)** server with **Python** helper scripts. It handles:
- User authentication (JWT + bcrypt)
- MongoDB database (users, orders, galleries)
- AI outfit generation via **Grok xAI API** (Python script)
- Background removal via **rembg** (Python script)
- Trending styles via **Grok + Unsplash**
- Style suggestions via **Google Gemini**

---

## Prerequisites

| Tool         | Version     | Install Link                          |
|-------------|-------------|---------------------------------------|
| Node.js     | v18+        | https://nodejs.org/                   |
| Python      | 3.9+        | https://www.python.org/downloads/     |
| MongoDB     | 6.0+        | https://www.mongodb.com/try/download  |
| Git         | Latest      | https://git-scm.com/downloads         |

---

## Step-by-Step Setup

### 1. Install Node.js Dependencies

```bash
cd backend
npm install
```

### 2. Create a Python Virtual Environment (Recommended)

```bash
# From the project root (FINAL_ONE/)
python -m venv venv

# Activate the virtual environment
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate
```

### 3. Install Python Dependencies

```bash
pip install -r requirements.txt
```

### 4. Pre-download the rembg Model (One-time)

```bash
python download_rembg_model.py
```
> This downloads the `u2net.onnx` model (~176MB). Required for background removal.

### 5. Configure Environment Variables

Create a `.env` file in the `backend/` folder (or edit the existing one):

```env
GOOGLE_API_KEY="your_google_gemini_api_key"
GROK_API_KEY="your_xai_grok_api_key"
MONGODB_URI="mongodb://localhost:27017/styleweaver"
JWT_SECRET="your_jwt_secret_key"
```

### 6. Start MongoDB

Make sure MongoDB is running locally:

```bash
# Windows (if installed as service, it auto-starts)
# Or run manually:
mongod --dbpath "C:\data\db"
```

### 7. Run the Backend Server

```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

The server will start on **http://localhost:5000**

---

## API Endpoints

| Method | Endpoint                         | Auth  | Description                          |
|--------|----------------------------------|-------|--------------------------------------|
| POST   | `/api/auth/signup`               | No    | Register new user                    |
| POST   | `/api/auth/login`                | No    | Login user                           |
| PUT    | `/api/user/profile`              | Yes   | Update user profile                  |
| POST   | `/api/generate-outfit`           | Yes   | Generate outfit via Grok AI          |
| POST   | `/api/save-image-set`            | Yes   | Save generated outfit set            |
| DELETE | `/api/user/image-set/:setId`     | Yes   | Delete an outfit set                 |
| POST   | `/api/generate-suggestions`      | Yes   | Get AI styling suggestions           |
| GET    | `/api/trending`                  | No    | Get trending fashion styles          |
| POST   | `/api/analyze-outfit`            | Yes   | Analyze outfit image with Gemini     |
| POST   | `/api/orders`                    | Yes   | Create new order                     |
| GET    | `/api/orders`                    | Yes   | Get user orders                      |
| POST   | `/api/user/favorites`            | Yes   | Save favorite suggestion             |
| GET    | `/api/user/favorites`            | Yes   | Get user favorites                   |

---

## Project Structure

```
backend/
├── server.js                 # Main Express server
├── grok_generate.py          # Python: Grok xAI image generation
├── remove_bg.py              # Python: Background removal (rembg)
├── download_rembg_model.py   # Python: Pre-download rembg model
├── models/                   # Mongoose models (User, Order)
├── uploads/                  # Generated/uploaded images
├── package.json              # Node.js dependencies
├── requirements.txt          # Python dependencies
├── .env                      # Environment variables (DO NOT COMMIT)
└── .gitignore
```

---

## Troubleshooting

| Issue                              | Solution                                       |
|------------------------------------|-------------------------------------------------|
| `MongoDB connection error`         | Ensure MongoDB is running on port 27017         |
| `Python process failed`            | Check Python venv is activated & deps installed |
| `rembg model not found`            | Run `python download_rembg_model.py`            |
| `GROK_API_KEY missing`             | Add your xAI API key to `.env`                  |
| `Port 5000 already in use`         | Kill the process or change PORT in `.env`        |
