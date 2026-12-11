import "./App.css";
import { Editor } from "@monaco-editor/react";
import { useEffect, useState } from "react";
import { MonacoBinding } from "y-monaco";
import { SocketIOProvider } from "y-socket.io";
import * as Y from "yjs";

const roomPattern = /^[a-z0-9-]{3,64}$/;

function Session({ name, room, onLeave }) {
  const [editor, setEditor] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [connection, setConnection] = useState("Connecting…");
  const [language, setLanguage] = useState("javascript");
  const [copyMessage, setCopyMessage] = useState("");
  const inviteUrl = new URL(window.location.pathname, window.location.origin);
  inviteUrl.searchParams.set("room", room);

  useEffect(() => {
    if (!editor) return;
    const doc = new Y.Doc();
    const provider = new SocketIOProvider(window.location.origin, room, doc, {
      autoConnect: false,
      disableBc: true,
    });
    const model = editor.getModel();
    const binding = new MonacoBinding(doc.getText("monaco"), model, new Set([editor]));
    const updatePresence = () => {
      setParticipants(
        Array.from(provider.awareness.getStates(), ([id, state]) => ({
          id,
          name: typeof state.user?.name === "string" ? state.user.name.slice(0, 32) : "",
        })).filter((user) => user.name),
      );
    };
    const onSync = (synced) => setConnection(synced ? "Connected" : "Connecting…");
    const onDisconnect = () => setConnection("Disconnected · retrying");
    const onError = () => setConnection("Server unavailable · retrying");
    provider.awareness.on("change", updatePresence);
    provider.on("sync", onSync);
    provider.socket.on("disconnect", onDisconnect);
    provider.socket.on("connect_error", onError);
    provider.awareness.setLocalStateField("user", { name });
    provider.connect();

    return () => {
      provider.awareness.off("change", updatePresence);
      provider.off("sync", onSync);
      provider.socket.off("disconnect", onDisconnect);
      provider.socket.off("connect_error", onError);
      provider.awareness.setLocalState(null);
      binding.destroy();
      provider.destroy();
      doc.destroy();
    };
  }, [editor, name, room]);

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl.toString());
      setCopyMessage("Invite copied.");
    } catch {
      setCopyMessage("Copy the invite link from the address field.");
    }
  }

  return (
    <main className="workspace">
      <header className="toolbar">
        <div><h1>PairPad</h1><p>Room <code>{room}</code></p></div>
        <p aria-live="polite" className="connection">{connection}</p>
        <label className="select-label">Syntax
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="javascript">JavaScript</option><option value="typescript">TypeScript</option>
            <option value="python">Python</option><option value="java">Java</option>
            <option value="plaintext">Plain text</option>
          </select>
        </label>
        <button className="secondary" onClick={onLeave}>Leave room</button>
      </header>
      <section className="editor-panel" aria-label="Collaborative editor">
        <Editor height="100%" language={language} defaultValue="" theme="vs-dark"
          onMount={setEditor}
          options={{ automaticLayout: true, minimap: { enabled: false }, ariaLabel: "Collaborative code editor" }}
        />
      </section>
      <aside className="room-panel">
        <section aria-labelledby="participants">
          <h2 id="participants">Participants <span>{participants.length}</span></h2>
          <ul>{participants.map((user) => <li key={user.id}>{user.name}</li>)}</ul>
        </section>
        <section className="invite">
          <label htmlFor="invite">Invite link</label>
          <input id="invite" readOnly value={inviteUrl.toString()} onFocus={(event) => event.currentTarget.select()} />
          <button onClick={copyInvite}>Copy invite</button>
          {copyMessage && <p aria-live="polite">{copyMessage}</p>}
        </section>
      </aside>
    </main>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [roomInput, setRoomInput] = useState(() => new URLSearchParams(window.location.search).get("room") ?? "");
  const [error, setError] = useState("");

  function join(event) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("displayName").trim();
    if (!name) return setError("Enter a display name before joining.");
    const requestedRoom = roomInput.trim().toLowerCase();
    if (requestedRoom && !roomPattern.test(requestedRoom)) {
      return setError("Use 3 to 64 letters, numbers, or hyphens for the room code.");
    }
    const room = requestedRoom || Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set("room", room);
    window.history.replaceState(null, "", url);
    setError("");
    setRoomInput(room);
    setSession({ name, room });
  }

  if (session) {
    return <Session name={session.name} room={session.room} onLeave={() => {
      window.history.replaceState(null, "", window.location.pathname);
      setRoomInput("");
      setSession(null);
    }} />;
  }

  return (
    <main className="join-page">
      <form className="join-card" onSubmit={join}>
        <p className="eyebrow">Real-time pair programming</p>
        <h1>PairPad</h1>
        <p>Create a room, share its link, and edit code together. No account needed.</p>
        <label htmlFor="display-name">Display name</label>
        <input name="displayName" id="display-name" placeholder="e.g. Demo editor" maxLength={32} required />
        <label htmlFor="room">Room code <small>Optional</small></label>
        <input id="room" value={roomInput} onChange={(event) => setRoomInput(event.target.value)}
          placeholder="Leave blank to create a room" maxLength={64} autoComplete="off" />
        {error && <p role="alert" className="form-error">{error}</p>}
        <button>{roomInput.trim() ? "Join room" : "Create room"}</button>
        <small>Rooms are not authenticated or permanent. Use sample code only.</small>
      </form>
    </main>
  );
}
