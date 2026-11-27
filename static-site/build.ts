/** Builds the free GitHub Pages edition into .pages-build/out. */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { validateCatalog, type Catalog } from "./lib/content";
import { toPublic } from "./lib/public";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, ".pages-build");
const content = path.resolve(root, process.env.CONTENT_DIR || "content");
const base = (process.env.PAGES_BASE_PATH ?? "/coolt-music-app").replace(/\/+$/, "");
const repo = process.env.GITHUB_REPOSITORY || "ivanfedorovproject91-source/coolt-music-app";

const catalog = JSON.parse(readFileSync(path.join(content, "catalog.json"), "utf8")) as Catalog;
const errors = validateCatalog(catalog);
if (errors.length) { console.error(`catalog.json:\n- ${errors.join("\n- ")}`); process.exit(1); }
const data = toPublic(catalog, base);

rmSync(out, { recursive: true, force: true });
const copy = (from: string, to: string) => cpSync(path.join(root, from), path.join(out, to), { recursive: true });
copy("static-site/app", "app");
copy("static-site/lib", "static/lib");
copy("static-site/components", "static/components");
copy("src/lib", "lib");
copy("src/components", "components");
rmSync(path.join(out, "components/NotifyPanel.tsx")); // needs the server edition
for (const f of ["components/admin/AdminSidebar.tsx", "components/admin/ActionButton.tsx", "components/admin/api.ts", "components/admin/ArtistEditor.tsx", "components/admin/GenreManager.tsx", "components/admin/IntegrationPanel.tsx", "components/admin/LoginForm.tsx", "components/admin/ReleaseEditor.tsx", "components/admin/SettingsForm.tsx", "components/admin/UploadComponent.tsx"]) rmSync(path.join(out, f));
for (const f of ["globals.css", "icon.png", "apple-icon.png"]) copy(`src/app/${f}`, `app/${f}`);
copy("public/brand", "public/brand");
// Only files that belong to something public are published.
for (const file of data.media) {
  const source = path.join(content, "media", file);
  if (!existsSync(source)) { console.warn(`Missing media file: ${file}`); continue; }
  mkdirSync(path.dirname(path.join(out, "public/media", file)), { recursive: true });
  cpSync(source, path.join(out, "public/media", file));
}
writeFileSync(path.join(out, "public/.nojekyll"), "");
writeFileSync(path.join(out, "data.json"), JSON.stringify(data));
writeFileSync(path.join(out, "next.config.mjs"), `export default ${JSON.stringify({
  output: "export", basePath: base, images: { unoptimized: true }, turbopack: { root },
  env: { NEXT_PUBLIC_BASE_PATH: base, NEXT_PUBLIC_REPO: repo },
})};\n`);
writeFileSync(path.join(out, "postcss.config.mjs"), 'export default { plugins: { "@tailwindcss/postcss": {} } };\n');
writeFileSync(path.join(out, "package.json"), '{ "private": true, "type": "module" }\n');
writeFileSync(path.join(out, "tsconfig.json"), JSON.stringify({
  compilerOptions: { target: "ES2022", lib: ["dom", "dom.iterable", "es2022"], strict: true, noEmit: true, module: "esnext", moduleResolution: "bundler", resolveJsonModule: true, isolatedModules: true, jsx: "react-jsx", skipLibCheck: true, esModuleInterop: true, plugins: [{ name: "next" }], paths: { "@/*": ["./*"] } },
  include: ["**/*.ts", "**/*.tsx", ".next/types/**/*.ts"], exclude: ["node_modules"],
}));
execFileSync(path.join(root, "node_modules/.bin/next"), ["build"], { cwd: out, stdio: "inherit", env: { ...process.env, NODE_ENV: "production" } });
console.log(`Static site: ${data.releases.length} releases, ${data.artists.length} artists → .pages-build/out`);
