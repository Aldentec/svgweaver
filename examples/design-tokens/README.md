# Example: Design Tokens Project

This example shows svgweaver working with a W3C-style design token file (`tokens.json`). The token file includes colors, typography, and spacing, giving the model rich context to generate on-brand SVGs.

## Project structure

```
design-tokens/
├── tokens.json             ← W3C design token format, read by svgweaver
├── brand.css               ← Compiled CSS custom properties
├── .svgweaverignore
└── README.md
```

## Usage

```bash
cd examples/design-tokens

# Generate a logo icon
svgweaver "a geometric logo icon using our brand colors"

# Generate a decorative background pattern
svgweaver "a subtle repeating pattern for a hero section background" --output hero-bg.svg

# Preview the prompt without calling Ollama
svgweaver "an icon for a dashboard stat card" --dry-run
```
