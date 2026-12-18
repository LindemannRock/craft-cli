# Craft CMS Starter

Create a Craft CMS site with DDEV, Vite, Tailwind CSS and TypeScript.

## Getting started

Start Docker and run the setup wizard in this directory before editing files or installing dependencies.

```sh
make create
```

Choose Craft 5 for a new site. The wizard guides you through your local environment, database and plugins. Review your choices before installation begins.

## Requirements

- Docker and DDEV 1.25 or later
- Node.js 22.13 or later in the 22.x series, or Node.js 24+
- npm 10+ and GNU Make

On Windows, use WSL2.

## After setup

Run `make start` to start the development server and `make launch` in another terminal to open your site. Use `make help` to see all commands.

If installation stopped after the wizard saved your settings, fix the reported error and run `make install` to resume.
