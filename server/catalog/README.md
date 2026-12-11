# Catalogue covers

Cover images for the starter catalogue in `src/services/catalog.service.js`, one file per
book named by its ISBN-13. They are committed with the code and served at `/catalog/<file>`,
so they survive redeploys (unlike `server/uploads`, which is wiped on each Render deploy).

Source: [Open Library Covers API](https://openlibrary.org/dev/docs/api/covers)
(`https://covers.openlibrary.org/b/isbn/<ISBN>-L.jpg`). Each image was checked by eye
against the book's title, author and edition before it was added.
