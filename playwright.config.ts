import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3411";
export default defineConfig({
  testDir: "./tests",
  workers: 2,
  use: { baseURL, trace: "retain-on-failure" },
  webServer: {
    command: "npm start -- --hostname 127.0.0.1 --port 3411",
    url: baseURL,
    reuseExistingServer: false,
  },
});
