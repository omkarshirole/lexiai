# LexAI Mobile

React Native / Expo mobile app for **LexAI** legal research chat with RAG citations, tappable source passage excerpts, and on-device conversation history.

## Features

- **Streaming Legal Research Chat**: Connects to `/api/rag` for real-time streamed answers.
- **Interactive Citations (`[1]`, `[2]`)**: Tap inline citation badges or bottom source chips to open a drag-to-dismiss evidence sheet with the retrieved passage excerpt and copy action.
- **Source Grounding Clarity**: Clearly indicates whether an answer is backed by connected Pinecone sources or General AI mode.
- **On-Device History**: Saves and searches past legal research threads locally via `AsyncStorage`.
- **Configurable Backend URL**: Auto-detects your local dev host for Expo Go / Android emulator (`10.0.2.2:3000`) and lets you test or customize the server URL in-app.

## Run Locally

1. Start the FastAPI backend (`lexiai/LexiAI-Backend`) and Next.js server (`lexiai/LexiAI` on port `3000`) as described in `lexiai/README.md`.
2. Start the Expo dev server from `lexiai/LexiAI-Mobile`:

   ```shell
   npx expo start
   ```

3. Open on your device with **Expo Go**, press `a` for Android emulator, `i` for iOS simulator, or `w` for Web.
4. If running on a physical phone, tap the status pill (`RAG Ready` / `Offline`) in the top header and verify the server URL points to your computer's LAN IP (e.g. `http://192.168.1.x:3000`).
