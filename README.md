# Sixfold

A concept website for a burger restaurant, with a 3D burger that bursts open, comes apart layer by layer as you scroll, and ends up packed in a box with an iced coffee.

**[See it live](https://david-samson401.github.io/sixfold-burger/)**

![The burger, split into its six layers](public/stills/open.webp)

Sixfold is not a real restaurant. The dishes, prices and hours are made up, and the booking form is a demo that doesn't send or save anything.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

`npm run build` makes the finished site in `dist`.

## What's inside

- `src/content.js`: the text, menu, prices and opening hours
- `src/choreography.js`: where every piece is at each scroll position
- `src/Burger.jsx`, `src/surface.js`, `src/props.js`: the 3D scene, lighting and printed wordmarks
- `src/Booking.jsx`, `src/Pick.jsx`: the booking form and its dropdowns
- `model/`: the Blender scripts that build the food, cup and box
- `public/stills/`: pictures shown to visitors who turn animations off

To rebuild the 3D models with [Blender](https://www.blender.org) 4.5:

```bash
blender -b --factory-startup --python-exit-code 1 --python model/burger.py
blender -b --factory-startup --python-exit-code 1 --python model/props.py
```

Built with React, Three.js, GSAP and Vite.

Designed and built by David Samson.
