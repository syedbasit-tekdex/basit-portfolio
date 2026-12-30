# Syed Basit Ali, portfolio

Next.js 16, React 19, TypeScript, Tailwind 4, three.js, raw WebGL2 and matter-js. It builds to a fully static site.

    npm install
    npm run dev      # http://localhost:3000
    npm run build    # static site in ./out

## Deploy

**Vercel:** import this repository and press Deploy. No settings or environment variables are needed.

**Any static host:** upload the contents of `out`. If the site lives in a subfolder, build with `ASSET_PREFIX=. npm run build`.

## Where things are

- `content/me.ts`: all text, projects, stack, contacts and the song
- `components/Site.tsx`: the sections. `Menu.tsx`: the slash menu. `Footer.tsx`: the blades and contact details
- `lib/stage.ts`, `lib/scene.glsl.ts`: the opening scene. `lib/fluid.ts`: the liquid that reveals the agent
- `lib/objects.ts`: project objects, the agent and the anime world. `lib/skin.ts`: the agent's materials. `lib/lens.ts`: depth of field, bloom and haze
- `lib/toybox.ts`: the 3D name and heads in the footer
- `lib/sound.ts`: plays the song
- `lib/anime.glsl.ts`, `lib/warp.glsl.ts`: the ink look and the light-speed tunnel
- `public/model`: the agent's plates and baked detail maps, made by `tools/mecha` (`python3 grain.py`, then `python3 mecha.py`; needs numpy, scipy, trimesh, embreex and Pillow). The page loads `mecha.json`, which is `mecha.bin` as base64 inside a JSON string
