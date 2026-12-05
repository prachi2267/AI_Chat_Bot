# AI Chat Bot

A full-stack AI-powered real-time chat application built with **Next.js**, **React**, **Tailwind CSS**, **Node.js**, **Express.js**, **Socket.io**, **MongoDB Atlas**, and the **Google Gemini API**.

## Features

- **User Authentication:** Secure sign-up and login using JWT (`Bearer` token authentication).
- **Real-Time Messaging:** Instant bi-directional communication with typing indicators (`ai_typing`) via Socket.io.
- **Multi-Turn Context & Chat History:** Conversations are persisted in MongoDB Atlas with chat history retrieval, new chat creation, and chat deletion.
- **Categories & Personalization:** Switch response tones (`General`, `Professional`, `Creative`, `Coding`), customize the chatbot name, toggle `Light` / `Dark` mode, rate responses (`👍` / `👎`), and copy AI replies.
- **Security & Reliability:** Protected routes, CORS configuration, rate limiting, and graceful error handling.
- **Admin Analytics Dashboard (`/admin`):** Role-based access (`role: 'admin'`) to view total users, total chats, total messages, category breakdown, and recent users.

## Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, `socket.io-client`, `react-markdown`, Axios
- **Backend:** Node.js, Express.js, Socket.io, Mongoose, JWT
- **Database:** MongoDB Atlas
- **AI Integration:** Google Gemini API
- **Deployment:** Vercel (Frontend) & Render (Backend)

## Project Structure

```text
AI_Chat_Bot/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   └── server.js
└── frontend/
    └── app/
        ├── admin/
        ├── login/
        ├── signup/
        └── page.tsx