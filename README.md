# YIVIC Frontend Boilerplate

A modern, modular, mobile-first frontend boilerplate built with semantic HTML5, BEM SCSS architecture, CSS custom properties, and lightweight vanilla JavaScript.

## Features

- **Mobile-First & Responsive:** Fluid layout system with dedicated grid showcase (`grid-demo.html`).
- **Modular SCSS Architecture:** Organized with BEM methodology and CSS custom properties for clean theming and maintainability.
- **Accessible Interactive UI:** Lightweight vanilla JavaScript components (such as multi-level responsive navigation) with keyboard (`Escape`) and ARIA state support.
- **Zero Heavy Runtime Dependencies:** Fast loading and easy integration into static sites, custom themes, or CMS templates.

## Project Structure

```text
yivic-frontend-boilerplate/
├── index.html          # Main entry template
├── grid-demo.html      # Responsive grid system showcase
├── package.json        # Build scripts and dev dependencies
├── public-assets/
│   ├── src/            # Source SCSS, JavaScript, and raw assets
│   └── dist/           # Compiled CSS and production assets
└── LICENSE             # MIT License
```

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (LTS recommended) and `npm`

### Installation & Development

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/baotracofficial/yivic-frontend-boilerplate.git](https://github.com/baotracofficial/yivic-frontend-boilerplate.git)
   cd yivic-frontend-boilerplate
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run development / watch build:**
   ```bash
   npm run watch
   ```
   *(Check `package.json` for additional build or compile scripts.)*

4. **Preview in browser:**
   Open `index.html` or `grid-demo.html` via a local dev server (e.g., VS Code Live Server) to inspect changes.

## Git Workflow

- `main`: Stable, release-ready codebase.
- `develop`: Active integration branch for completed features and chores.
- `feat/*` / `chore/*`: Short-lived working branches merged into `develop` via Pull Requests.

## License

This project is licensed under the [MIT License](LICENSE) — Copyright (c) 2026 YIVIC (Trac Bao, Nguyen).