import type { CapacitorConfig } from "@capacitor/cli"

const config: CapacitorConfig = {
  // Unchanged on purpose: a new ID would install as a separate app and lose saved data
  appId: "net.arnavrana.sidequests",
  appName: "Nightfall",
  webDir: "public",
  server: {
    url:
      process.env.NIGHTFALL_APP_URL ||
      process.env.SIDEQUESTS_APP_URL ||
      "https://sidequests-arnavarana789-9179s-projects.vercel.app",
    cleartext: false,
  },
  android: { backgroundColor: "#09090B" },
  ios: { backgroundColor: "#09090B", contentInset: "never" },
}

export default config
