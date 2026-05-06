# vgu

Full-stack ERP project scaffold using Node.js, Express, and MongoDB.

## Structure

- server
- client

## Server setup

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

The test route is available at http://localhost:4000/api/test.

## Client setup

```bash
cd client
python -m http.server 5173
```

Open http://localhost:5173 after the server is running.