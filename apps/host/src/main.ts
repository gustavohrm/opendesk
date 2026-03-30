import { PROTOCOL_VERSION } from "@opendesk/protocol";
import "./styles.css";

const appElement = document.getElementById("app");

if (appElement !== null) {
  appElement.innerHTML = `
    <main class="shell">
      <section class="panel">
        <p class="eyebrow">OpenDesk Host</p>
        <h1>Desktop shell ready.</h1>
        <p class="copy">
          The native host app is scaffolded for development. Device identity, approval flow, capture, and input logic are still to be
          implemented.
        </p>
        <dl class="meta-grid">
          <div class="meta-card">
            <dt>Protocol version</dt>
            <dd>${PROTOCOL_VERSION}</dd>
          </div>
          <div class="meta-card">
            <dt>Runtime</dt>
            <dd>Tauri + Vite</dd>
          </div>
        </dl>
      </section>
    </main>
  `;
}
