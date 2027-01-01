<div align="center">

<img src="https://glcw.in/logo.png" alt="GLCW Logo" width="120" />

#  Gupta Laser Cutting Works — E-Commerce Website

**A production-ready e-commerce platform built to bridge Instagram Reels audiences with Amazon product listings.**

[![Live Site](https://img.shields.io/badge/🌐%20Live%20Site-glcw.in-DAA532?style=for-the-badge)](https://glcw.in/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://reactjs.org/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://glcw.in/)


</div>

---

## About The Project

**Gupta Laser Cutting Works (GLCW)** is a small business that creates premium laser-cut products — including custom mousepads, LED décor, and home accessories — and promotes them through Instagram Reels.

The problem? There was **no dedicated web presence** to convert that social media traffic into actual buyers.

This project solves that by providing a clean, fast, and fully responsive e-commerce website that:
- Showcases all products in a structured storefront
- Redirects customers seamlessly to Amazon product listings
- Creates a professional digital identity for the brand



---

## 🌐 Live Demo

 **[https://glcw.in/](https://glcw.in/)**

---

##  Features

-  **Product Showcase** — Clean display of all laser-cut products with details
-  **Amazon Redirect Flow** — Smooth transition from site to Amazon listings
-  **Mobile-First Design** — Fully responsive across all screen sizes
-  **Fast Performance** — Optimized for quick load times
-  **SEO Optimized** — Meta tags, Open Graph, and Twitter Card integration
-  **Custom Branding** — Consistent brand colors and logo throughout

---

##  Tech Stack

| Technology | Purpose |
|---|---|
| **React.js** | Frontend UI framework |
| **JavaScript (ES6+)** | Core programming language |
| **CSS3** | Styling & responsive layout |
| **Vercel** | Hosting & continuous deployment |

---

##  Project Structure

```
GLCW-ECOMMERCE-PROJECT/
├── public/               # Static assets (favicon, logo, index.html)
├── src/                  # Source code
│   ├── components/       # Reusable React components
│   ├── pages/            # Page-level components
│   ├── assets/           # Images and media
│   └── App.js            # Root component
├── .gitignore
├── package.json
└── README.md
```

---

##  Getting Started

### Prerequisites

Make sure you have the following installed:
- [Node.js](https://nodejs.org/) (v16 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/imyash007/GLCW-ECOMMERCE-PROJECT.git
   cd GLCW-ECOMMERCE-PROJECT
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm start
   ```

4. **Open in browser**
   ```
   http://localhost:3000
   ```

### Build for Production

```bash
npm run build
```

---

##  AI Shopping Assistant (RAG)

A chat button on the storefront, product and contact pages lets shoppers ask things like *"gift for my brother under ₹1000"*. It works as retrieval-augmented generation:

1. **Retrieve**: `api/_lib/retrieve.js` ranks the live Firestore catalog (BM25 keyword search with shopping synonyms and budget filters like "under 800") and picks the best matches, plus store facts from `api/_lib/knowledge.js`.
2. **Augment**: only those products and facts are sent to Gemini as context.
3. **Generate**: `api/chat.js` (a Vercel serverless function) asks Gemini to answer from that context only and to name the products it recommends. They show as tappable cards in `src/ChatWidget.jsx`.

**Setup (Vercel → Project → Settings → Environment Variables):**

| Variable | Value |
|---|---|
| `GEMINI_API_KEY` | An API key from [Google AI Studio](https://aistudio.google.com/apikey) (server-side only, never prefixed with `REACT_APP_`) |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-3.8-flash` |

The function reuses the existing `REACT_APP_FIREBASE_PROJECT_ID` / `REACT_APP_FIREBASE_API_KEY` to read products. To teach the assistant your FAQ (delivery, custom orders, bulk pricing), add entries to `api/_lib/knowledge.js`. It treats every entry there as true.

To test locally with the API: `npx vercel dev` (plain `npm start` serves the site without `/api`).

---

##  Deployment

This project is deployed on **Vercel** with automatic CI/CD from the `main` branch.

The `_redirects` file handles client-side routing:
```
/*    /index.html    200
```

---

##  Screenshots

| Desktop View | Mobile View |
|---|---|
| ![Desktop](./public/assets/screenshots/image.png) | ![Mobile](./public/assets/screenshots/mobile_view.jpeg) |




##  Author

**Aayush**

[![GitHub](https://img.shields.io/badge/GitHub-Aayushm124-181717?style=flat&logo=github)](https://github.com/Aayushm124)
---


<div align="center">

Made  for **Gupta Laser Cutting Works**

 If you found this project helpful, please give it a star!

</div>
