# kellylboles.com

Source for Kelly L. Boles's personal/academic website, built with [Astro](https://astro.build). Recreates the site's previous WordPress design (colors, fonts, layout) as a static site.

## Project structure

```text
/
├── public/
│   ├── files/         # CV, conference slides/posters (PDFs)
│   └── images/        # photos, logo, hero graphic, favicon
├── src/
│   ├── components/     # Nav, Footer, PageBanner
│   ├── layouts/         # BaseLayout (shared head/nav/footer)
│   ├── pages/           # one file per route (/, /about, /contact, ...)
│   └── styles/          # global.css (brand colors, fonts, shared styles)
└── astro.config.mjs
```

## Commands

Run from the project root:

| Command             | Action                                      |
| :------------------- | :------------------------------------------- |
| `npm install`         | Install dependencies                         |
| `npm run dev`         | Start local dev server at `localhost:4321`   |
| `npm run build`       | Build production site to `./dist/`           |
| `npm run preview`     | Preview the build locally before deploying   |
| `npx astro check`     | Type-check the project                       |

## Deployment

Pushes to `main` automatically build and deploy to GitHub Pages via `.github/workflows/deploy.yml`. The site is configured for the `kellylboles.com` custom domain (see `public/CNAME` and `site` in `astro.config.mjs`).

## Adding the CV

The nav's CV link points to `/files/Boles_Kelly_CV.pdf`, which isn't checked into this repo yet — drop the PDF into `public/files/` with that exact filename and it'll go live on the next deploy.
