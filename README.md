# Agrosell: Revolutionizing Agriculture with Technology 🌱

Agrogen is a MERN stack project developed by our dedicated team members to address critical challenges faced in the agricultural sector, particularly in facilitating communication between farmers and vendors.

## Problem Statement
Farmers often lack direct access to markets, leading to significant crop wastage, inefficient transaction processes, and price volatility.

## Solution: Agrogen 🌱
Agrogen offers a comprehensive solution to bridge the gap between farmers and markets, empowering stakeholders with innovative tools and insights.

## Key Features
- **Market Insights:** Real-time access to market data enables informed crop decisions across diverse geographical domains.
- **Direct Communication:** Facilitates seamless interaction between farmers and wholesalers, optimizing supply chains.
- **AI Implementation:** Personalized chatbots aid farmers in proactive decision-making and stock allocation.
- **Toll-Free/Booth System:** Simplified registration process enables farmers to update stock details offline.
- **Intermediate Sector:** Introduces private delivery services akin to existing food delivery systems, enhancing logistics.

## Standout Features
- **Regional Language Feature:** Content dynamically adapts based on user location and language preferences, ensuring accessibility.
- **Chatbot:** AI assistant with regional language support for easy onboarding.
- **Payment Gateway:** Utilizes STRIPE for secure transactions.
- **Multi-role Access:** Four login types cater to admins, farmers, vendors, and delivery staff.
- **Geolocation Integration:** Tracks orders in real-time.
- **Backend Logic:** Optimizes stock management based on harvest dates and transportation distances.
- **Authentication:** Implements unique IDs for farmers and vendors.
- **Full Stack Model:** Utilizes MongoDB, Express.js, React.js, and Node.js for seamless integration.
- **Dashboard:** Provides analytical insights into past activities.
- **Crop Planning:** Includes a suggestion feature for crop planning (in progress).

Revolutionizing agriculture through technology with Agrogen! 

## Running locally

From the project root (`Agrogen`), install the dependencies once:

```powershell
npm install
npm install --prefix client
npm install --prefix api
```

Copy `api/.env.example` to `api/.env`, fill in `MONGO_URL` and `JWT_SECRET`,
then start the frontend and API together:

```powershell
npm run dev
```

Keep `.env` files private. The chatbot defaults to local Ollama; install Ollama
and run `ollama pull qwen3:1.7b` to enable it locally. The rest of the app can
run without Ollama, but the chatbot will be unavailable. Stripe is optional and
is not used by the current produce-order flow.

## Deploying to Render

1. In Render, choose **New → Blueprint** and connect your private GitHub
   repository. Keep **Root Directory** blank; `render.yaml` is at the root.
2. The Blueprint creates one free Node web service. It builds the React client
   and serves it from the API, so both use the same URL.
3. Add `MONGO_URL` as a private environment variable on the service, using a
   separate MongoDB database for deployment. Make sure its network rules allow
   Render to connect. Render generates `JWT_SECRET`.
4. The deployed chatbot is set to Gemini. Add `GEMINI_API_KEY` privately in
   Render to enable it; without a key, the marketplace can run but chat will
   show as unavailable. Never put API keys in the client or Git.
5. Uploaded photos currently live in `api/uploads`. Render's free filesystem
   is temporary, so photos may be lost when the service restarts or redeploys.
   Use persistent/object storage before relying on uploaded photos in
   production.

The local Ollama URL (`127.0.0.1`) is only for running the model on the same
computer as the API; it is not available from Render.
