# Example: Tailwind CSS Project

This example shows svgweaver running inside a Tailwind-based project. The tool picks up `tailwind.config.js` and the CSS custom properties from `styles/globals.css`, so the generated SVG automatically matches your brand palette.

## Project structure

```
tailwind-project/
├── tailwind.config.js      ← svgweaver reads this for color palette
├── styles/
│   └── globals.css         ← CSS variables picked up automatically
├── .svgweaverignore
└── README.md
```

## Usage

```bash
cd examples/tailwind-project
svgweaver "a minimal logo mark using my primary brand colors"
```

svgweaver will scan the directory, find `tailwind.config.js` and `globals.css`, extract your color tokens, and pass them as context to Ollama.

## Sample output

After running the command above you'll find `output.svg` in the project root — a clean SVG logo using the exact hex values from your Tailwind config.
