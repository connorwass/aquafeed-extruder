import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  /* relative asset paths, so the build works at the site root or under a
     subpath like /extruder without rebuilding */
  base: "./",
  test: {
    /* Sim tests run in node — nothing in src/sim imports React. The UI test
       opts into jsdom with a per-file docblock. */
    environment: "node",
    include: ["src/**/*.test.{js,jsx}"],
  },
});
