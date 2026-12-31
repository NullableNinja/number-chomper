# Number Chomper (Folded Figures)

A proof-of-concept mobile math arcade game with original Paper-Fu sticker art. Swipe around a grid, eat numbers matching each drill, and evade moving paper pests.

## Play online

[Play Number Chomper on GitHub Pages](https://nullableninja.github.io/number-chomper/).

## Development

No build or dependencies are required. Serve the `dist` directory using any static HTTP server:

```sh
python3 -m http.server 8080 --directory dist
```

Then open http://localhost:8080. On a desktop use arrow keys or WASD, and Space to chomp. On mobile swipe to move, then tap Chomp.

## Tests

```sh
node tests/game.test.mjs
```

## Project layout

- `dist/index.html`: game shell
- `dist/style.css`: responsive Paper-Fu interface and animations
- `dist/app.mjs`: interactive UI, swipe/keyboard input, audio feedback, local saved progress
- `dist/engine.mjs`: rules, board generation, drills, scoring, enemies
- `dist/figures.png`: original transparent sprite sheet
- `tests/game.test.mjs`: gameplay engine tests

This is a playable prototype, not a final release. Automated gameplay tests cover the core rules; physical phone playtesting remains in progress. The game does not include music, requires no account or backend, and stores progress locally.
