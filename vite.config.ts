import { defineConfig } from "vite";
export default defineConfig({
  build: {
    outDir: "dist",
    cssCodeSplit: false,
    rollupOptions: {
      input: "app/browser.tsx",
      output: {
        entryFileNames: "assets/site.js",
        assetFileNames: (asset) =>
          asset.names.some((n) => n.endsWith(".css"))
            ? "assets/site.css"
            : "assets/[name]-[hash][extname]",
      },
    },
  },
});
