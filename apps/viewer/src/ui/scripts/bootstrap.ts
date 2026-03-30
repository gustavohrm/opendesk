import { PROTOCOL_VERSION } from "@opendesk/protocol";
import "../styles/index.css";
import "./index";

const appElement = document.getElementById("app");

if (appElement !== null) {
  appElement.innerHTML = `
    <main class="bg-background text-text flex min-h-screen items-center justify-center p-6">
      <section class="bg-foreground border-border flex w-full max-w-3xl flex-col gap-6 rounded-3xl border p-8 shadow-sm">
        <header class="flex flex-col gap-3">
          <p class="text-text-secondary text-sm font-medium uppercase tracking-[0.24em]">OpenDesk Viewer</p>
          <h1 class="text-4xl font-semibold">Remote session shell ready.</h1>
          <p class="text-text-secondary max-w-2xl text-base leading-7">
            The viewer workspace is configured for development. Session logic, signaling integration, and remote desktop rendering
            will be added next.
          </p>
        </header>

        <dl class="grid gap-4 md:grid-cols-2">
          <div class="bg-surface rounded-2xl p-4">
            <dt class="text-text-secondary text-sm">Protocol version</dt>
            <dd class="mt-1 text-lg font-medium">${PROTOCOL_VERSION}</dd>
          </div>

          <div class="bg-surface rounded-2xl p-4">
            <dt class="text-text-secondary text-sm">Frontend stack</dt>
            <dd class="mt-1 text-lg font-medium">Vanilla HTML + TypeScript + Vite</dd>
          </div>
        </dl>
      </section>
    </main>
  `;
}
