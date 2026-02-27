import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("library.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS books (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT,
    description TEXT,
    thumbnail TEXT,
    status TEXT DEFAULT 'want_to_read',
    rating INTEGER DEFAULT 0,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/books", (req, res) => {
    try {
      const books = db.prepare("SELECT * FROM books ORDER BY added_at DESC").all();
      res.json(books);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch books" });
    }
  });

  app.post("/api/books", (req, res) => {
    const { id, title, author, description, thumbnail, status } = req.body;
    try {
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO books (id, title, author, description, thumbnail, status)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      stmt.run(id, title, author, description, thumbnail, status || 'want_to_read');
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to save book" });
    }
  });

  app.patch("/api/books/:id", (req, res) => {
    const { id } = req.params;
    const { status, rating } = req.body;
    try {
      if (status !== undefined && rating !== undefined) {
        db.prepare("UPDATE books SET status = ?, rating = ? WHERE id = ?").run(status, rating, id);
      } else if (status !== undefined) {
        db.prepare("UPDATE books SET status = ? WHERE id = ?").run(status, id);
      } else if (rating !== undefined) {
        db.prepare("UPDATE books SET rating = ? WHERE id = ?").run(rating, id);
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to update book" });
    }
  });

  app.delete("/api/books/:id", (req, res) => {
    const { id } = req.params;
    try {
      db.prepare("DELETE FROM books WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete book" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
