const Book = require('./book');

class Catalogue {
  constructor() {
    this.catalogue = [];
  }

  addBook(book) {
    if (book instanceof Book) {
      this.catalogue.push(book);
    } else {
      throw new Error('addBook expects a Book instance');
    }
  }

  getBook(index) {
    return this.catalogue[index];
  }

  getCatalogueSize() {
    return this.catalogue.length;
  }

  getBookByTitle(title) {
    const t = (title || '').trim();
    for (let i = 0; i < this.getCatalogueSize(); i++) {
      const book = this.getBook(i);
      if (book.getTitle().toLowerCase() === t.toLowerCase()) {
        return book;
      }
    }
    return null;
  }

  allBooksAvailable() {
    for (let i = 0; i < this.getCatalogueSize(); i++) {
      const book = this.getBook(i);
      if (book.getStatus().toLowerCase() !== 'available') {
        return false;
      }
    }
    return true;
  }

  allBorrowersReset(borrowedRecords) {
    for (const borrower in borrowedRecords) {
      const list = borrowedRecords[borrower];
      if (list && list.length > 0) {
        return false;
      }
    }
    return true;
  }
}

module.exports = Catalogue;
