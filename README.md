# Pixel Perfect Scene

Implement exactly the screenshot and nothing else

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/9a6cad89-a806-4fec-b40b-08f60d333fdd).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).
The frontend uses React with JavaScript/JSX and Vite.

```sh
git clone <this-repository-url>
cd <repository-name>
cd frontend
npm i
npm run dev
```

## Deployment

The recommended deployment uses Amplify for the frontend, Render for FastAPI,
and Neon for PostgreSQL. See [docs/deployment-amplify.md](docs/deployment-amplify.md)
for setup instructions and the Render Blueprint.

## Backend

FastAPI and PostgreSQL for authentication, orders, payments, inventory and
clients are documented in [backend/README.md](backend/README.md).
