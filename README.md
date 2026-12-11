# PairPad

PairPad is a real-time code editor for pair programming. Create a room, share its link, and edit the same document with another person. React and Monaco power the editor; Yjs merges edits and Socket.IO carries them between browsers.

## Run locally

Use Node 24 LTS and npm. There are no accounts, API keys or databases to configure.

```sh
npm ci --prefix Backend
npm ci --prefix Frontend
```

Terminal 1: `npm start --prefix Backend`. Terminal 2: `npm run dev --prefix Frontend`. Open `http://localhost:5173`. Vite forwards the socket and health check to the backend on port 3000. To use a different backend port, set `PORT` for the backend and `PAIRPAD_BACKEND_URL` for Vite.

For a single-server production build, run `npm run build --prefix Frontend`, then `npm start --prefix Backend` and open `http://localhost:3000`. Express serves the newly built frontend rather than the old compiled example in the repository. The Dockerfile follows the same approach: `docker build -t pairpad .`, then `docker run --rm -p 3000:3000 pairpad`. Monaco's default loader fetches the editor from a CDN, so the browser needs internet access for the editor itself.

## Try it in two tabs

1. Enter the sample name **Demo A** and create a room. Copy the invite link.
2. Open that link in a separate browser window and join as **Demo B**.
3. Wait for **Connected**, then type `console.log("hello");` in one editor. Both should show the same text and both sample participants.
4. Create a new room in a third window. Its editor should start empty. Leave the original room in one window and confirm its participant list updates in the other.

Run `npm run lint --prefix Frontend` and `npm run build --prefix Frontend`. For the automated two-client synchronization and room-isolation check after installing both packages, run `node --test Backend/test/collaboration.test.js`.

## What is and isn’t shared

- Document text and participant display names are shared inside a room. The syntax selector changes only your own editor.
- Invite URLs contain the room code, not your display name. Anyone with a room code can join; an invite is not authentication.
- Room data is temporary. This project has no durable storage, moderation, or code execution. Do not paste confidential code or credentials.
