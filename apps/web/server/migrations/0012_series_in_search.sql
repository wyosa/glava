-- The search finds a book by its series too. FTS5 folds the case by itself, but not «ё».
UPDATE books_fts SET words = words || ' ' || (
   SELECT replace(replace(series.name, 'ё', 'е'), 'Ё', 'е')
   FROM books JOIN series ON series.id = books.series_id
   WHERE books.id = books_fts.book_id
)
WHERE book_id IN (SELECT id FROM books WHERE series_id IS NOT NULL);
