# Craft CLI

Craft CLI sets up and maintains Craft CMS projects with DDEV. It guides you through site configuration, PHP and database selection, and plugin installation. Once the site is running, you can use the same tools to diagnose sync problems, build assets and manage updates.

## Getting started

Run commands from the root of a project created with [Craft Starter](https://github.com/LindemannRock/craft-starter). The project Makefile loads the CLI version pinned in `package.json`.

- **New site** — Run `make create` in a fresh export before editing files or installing dependencies.
- **Existing site** — Restore your local `.env` and development database, then run `make install`. See the [setup guide](cli/README.md#starting-work) if you need to recreate local settings.

## Daily commands

| Command | What it does |
| --- | --- |
| `make start` | Start DDEV and the Vite development server |
| `make build` | Build production assets |
| `make doctor` | Check Craft, PHP, database connectivity and dependencies |
| `make doctor-sync` | Check DDEV file syncing and Mutagen |
| `make registry` | Customize the plugins offered in this project |
| `make help` | List available commands |

## Project customization

Keep plugin overrides in `craft-starter.config.json`, custom plugin templates in `.craft-starter/plugins/` and project commands in the Makefile. These files stay in your project when you update the CLI.

If your project has a copied `cli/` directory, follow the [migration guide](cli/README.md#migrating-a-copied-cli) before updating.

[Project guide](cli/README.md) · [Contributing](CONTRIBUTING.md) · [License](LICENSE.md)
