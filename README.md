# Real-Time Collaborative Whiteboard

A high-performance, professional real-time collaborative whiteboard web application. Built with **React**, **TypeScript**, and **Bootstrap 5** on the frontend, and a **Node.js + Express + WebSockets** backend backed by **PostgreSQL** and **Keycloak** for secure identity management.

---

## 🚀 Key Features

*   **Keycloak Secure Authentication**: Integrated OAuth2 authentication provider. Users must log in via Keycloak before accessing the room lobby or workspace.
*   **Interactive Whiteboard**: Rich canvas operations utilizing Fabric.js, supporting freehand vector drawing, customizable colors, and adjustable brush sizes.
*   **State History (Undo/Redo)**: Complete undo/redo capability with historical state stacks.
*   **Real-Time Collaborative Sync**: Canvas paths, object additions, modifications, and peer cursor movements are synchronized instantly across all connected clients via WebSockets.
*   **Live Chat Panel**: Real-time messaging and peer connection indicator showing online user counts.
*   **Email Invitation System**: Invite users directly to the drawing session via email (integrated SMTP configuration with a fallback CLI mail-simulator).
*   **Video Recording & Playback**: Record whiteboard drawing actions directly from the browser and export the playback session as a `.webm` video file.
*   **Export Assets**: Instant export of the whiteboard canvas to high-quality **PNG** image or **PDF** document.
*   **Responsive Fluid Layout**: Professional, Microsoft-style clean layout styled exclusively with Bootstrap 5.

---

## 📷 Screenshots

### 1. Secure Authentication Login (Keycloak)
A secure Keycloak authorization flow guarantees that only authenticated users can access the application.
![Keycloak Login Screen](./login_screenshot.png)

### 2. Workspace Entry & Lobby
Once authenticated, users enter a clean room lobby where they can join a specific workspace or create a new session code.
![Room Lobby Screen](./enter_workspace_screenshot.png)

### 3. Collaboration Workspace Canvas
The drawing interface provides a clean grid canvas with floating toolbars, brush options, undo/redo history controls, exports, live chat panel, and collaboration tools.
![Whiteboard Canvas Screen](./whiteboard_screenshot.png)

### 4. Multi-User Real-Time Collaboration
Demonstrating real-time socket synchronization showing cursor markers, live chat conversations, and joint drawing actions between multiple windows.
![Collaborative Drawing](./collaborative_screenshot.png)
![Multi-User Collaboration View](./multi_collab_screenshot.png)

---

## 🛠️ Architecture & Tech Stack

### Frontend
*   **React 19 & TypeScript**: Component lifecycle structure with strong type safety.
*   **Bootstrap 5**: Fluid, professional layout and responsiveness.
*   **Fabric.js**: Advanced canvas manipulation engine.
*   **Keycloak JS**: Secure connection client for login checks.

### Backend
*   **Node.js & Express**: API endpoints for whiteboard state persistence, mail invites, and health audits.
*   **WebSockets (`ws`)**: Low-latency event pipeline for cursor syncing, path broadcasts, and chat rooms.
*   **PostgreSQL Node Client**: Saves/restores board configurations and chat history to/from Postgres.

### Infrastructure
*   **Docker & Docker Compose**: Automated provisioning of the PostgreSQL database and Keycloak instance.

---

## ⚙️ Getting Started

### Prerequisites
Make sure you have the following installed on your machine:
*   [Node.js](https://nodejs.org/) (v18+)
*   [Docker](https://www.docker.com/) & [Docker Compose](https://docs.docker.com/compose/)

---

### Step 1: Spin up Database and Keycloak Containers
From the root directory, start the Docker services:
```bash
docker-compose up -d
```
This launches:
- **PostgreSQL** on port `5432` (initializes database schema automatically).
- **Keycloak** on port `8080` (pre-configured with `whiteboard-realm` and a client `whiteboard-app`).

---

### Step 2: Configure Environment Variables

#### Backend (`backend/.env`)
Create `backend/.env` (or copy from `.env.example`):
```ini
PORT=5000
DATABASE_URL=postgresql://whiteboard_user:whiteboard_pass@localhost:5432/whiteboard_db

# Optional SMTP Settings for Invites (falls back to console log if unset)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

#### Frontend (`frontend/.env`)
Create `frontend/.env` (or copy from `.env.example`):
```ini
VITE_API_URL=http://localhost:5000
VITE_WS_URL=ws://localhost:5000
VITE_KEYCLOAK_URL=http://localhost:8080
```

---

### Step 3: Run the Backend Server
Navigate to the `backend` directory, install dependencies, and start the development server:
```bash
cd backend
npm install
npm run dev
```
The server will start at `http://localhost:5000`.

---

### Step 4: Run the Frontend Application
In a new terminal window, navigate to the `frontend` directory, install dependencies, and start the Vite dev server:
```bash
cd frontend
npm install
npm run dev
```
The client application will start at `http://localhost:5173`.

---

## 🔑 Login Credentials

The Keycloak server comes preloaded with a demo user for quick testing:
*   **Username**: `testuser`
*   **Password**: `password123`
