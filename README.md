# 🌌 Nova — Cosmic AI Chatbot

Nova is a cosmic AI chatbot built by **Tanushka Kamle** using **Next.js, TypeScript, Tailwind CSS, and Google Gemini**.

She is designed as a warm, personal AI companion with specialised modes for movies, beauty, and coding — wrapped in a deep-space interface inspired by my portfolio.

## 🚀 Live Demo

**Try Nova here:** https://nova-ai-one-pi.vercel.app

## ✨ Features

- **Streaming AI replies** powered by Google Gemini
- **Four persona modes**
  - ✨ **Nova** — warm, witty everyday companion
  - 🎬 **Movie** — spoiler-free movie recommendations
  - 💄 **Beauty** — practical makeup and skincare guidance
  - 💻 **Code** — patient, beginner-friendly programming help
- **Multiple saved chats** with a chat-history sidebar
- **Markdown rendering** for structured, readable answers
- **Image upload** so Nova can analyse and discuss photos
- **Voice input** using the browser Web Speech API
- **Text-to-speech** to listen to Nova’s replies
- **Model picker** for Gemini Flash Lite, Flash, and Pro
- **Creativity slider** controlling response temperature
- **Copy, regenerate, and stop-generating controls**
- **Export chat** as a text file
- **Approximate token counter**
- **Responsive cosmic UI** with a mobile chat drawer

## 🛠️ Tech Stack

- **Framework:** Next.js
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **AI:** Google Gemini API through `@google/genai`
- **Markdown:** React Markdown
- **Storage:** Browser `localStorage` for saved chats
- **Deployment:** Vercel

## 🔐 How It Works

The browser sends chat messages to a server-side Next.js API route. That route reads the Gemini API key from an environment variable, applies the selected persona instructions, and streams Gemini’s response back to the interface.

The API key is never exposed in the browser or committed to GitHub.

Saved chats currently live in the visitor’s browser through `localStorage`, so they remain available on the same device without needing an account.

## 📸 Screenshots

![Nova screenshot 1](screenshots/nova1.png)

![Nova screenshot 2](screenshots/nova2.png)

![Nova screenshot 3](screenshots/nova3.png)

![Nova screenshot 4](screenshots/nova4.png)

![Nova screenshot 5](screenshots/nova5.png)

## 💻 Run Locally

Clone the repository and install dependencies: