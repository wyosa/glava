-- The words of a book: its title and authors, already without «ё» (plain of shared/books.ts), which FTS5 does not fold.
CREATE VIRTUAL TABLE books_fts USING fts5(book_id UNINDEXED, words, tokenize = 'unicode61');
